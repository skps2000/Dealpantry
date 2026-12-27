import type { DealSource } from '../../shared/types';
import type { FeedItem } from './collect';

/**
 * 직접 만든 Apify actor(skcho/korea-hotdeal-collector)의 결과를 읽는다. 실행과 예약은 Apify에서 한다.
 * 가장 최근에 성공한 실행만 보므로 actor가 막히거나 실패해도 이미 모은 딜은 그대로다.
 */
const DATASET = 'https://api.apify.com/v2/acts/skcho~korea-hotdeal-collector/runs/last/dataset/items?status=SUCCEEDED&clean=true&limit=200&fields=source,postId,title,titleTruncated,store,price,priceText,shipping,postedAt,postedDate,viewCount,commentCount,voteCount,ended,dealUrl,purchaseCount,scrapedAt';

/** actor가 주는 글 중 쓰는 것만 적었다. 모두 없을 수 있다고 보고 읽는다 */
interface ActorDeal {
  source: string;
  postId: string;
  title: string;
  titleTruncated: boolean | null;
  store: string | null;
  price: number | null;
  priceText: string | null;
  shipping: string | null;
  postedAt: string | null;
  postedDate: string | null;
  viewCount: number | null;
  commentCount: number | null;
  voteCount: number | null;
  /** 뽐뿌와 펨코만 알려준다 */
  ended: boolean | null;
  /** 여기부터는 includeDetails를 켜고 글을 읽었을 때만 있다 */
  dealUrl?: string | null;
  purchaseCount?: number | null;
  scrapedAt: string;
}

/** 뽐뿌 글은 RSS로 직접 모으고(actor 결과는 readExtras에서 정보만 보탠다) 어미새 /os는 패션이라 뺀다. actor에 출처가 늘면 여기에 넣는다 */
const SOURCES: Record<string, { source: DealSource; url: (id: string) => string }> = {
  eomisae_rt: { source: 'eomisae', url: (id) => `https://eomisae.co.kr/rt/${id}` },
  fmkorea: { source: 'fmkorea', url: (id) => `https://www.fmkorea.com/${id}` },
};

/** 이미 모은 딜에 보태는 정보. 상세를 읽지 못한 실행에서는 null이고, 그때는 전에 알던 값을 둔다 */
export interface DealExtra {
  id: string;
  votes: number | null;
  purchases: number | null;
  buyUrl: string | null;
  ended: boolean | null;
}

/** 앱이 바로 여는 주소라 https만 받는다. 커뮤니티 안의 주소는 판매처가 아니다 */
function buyUrl(url: string | null | undefined): string | null {
  if (!url || url.length > 1000 || !URL.canParse(url)) return null;
  const { protocol, hostname } = new URL(url);
  return protocol === 'https:' && !/(^|\.)(eomisae\.co\.kr|ppomppu\.co\.kr|fmkorea\.com)$/.test(hostname) ? url : null;
}

function readExtras(deals: ActorDeal[]): DealExtra[] {
  return deals.flatMap((deal) => {
    const board = deal.source === 'ppomppu' ? 'ppomppu' : Object.hasOwn(SOURCES, deal.source) ? SOURCES[deal.source].source : null;
    if (!board || !/^\d+$/.test(String(deal.postId))) return [];
    return [{ id: `${board}_${deal.postId}`, votes: deal.voteCount ?? null, purchases: deal.purchaseCount ?? null, buyUrl: buyUrl(deal.dealUrl), ended: deal.ended ?? null }];
  });
}

/** 어미새 목록의 "인기글" 표시와 말머리가 제목에 붙어 온다 */
const cleanTitle = (title: string) => title.replace(/^\s*인기글\s+/, '').replace(/^\s*아빠새\)\s*/, '');

/** 판매처와 가격이 제목이 아니라 따로 적힌 글을 "[판매처] 상품 (가격/배송)"으로 맞춘다 */
function fullTitle({ title: raw, store, price, priceText, shipping }: ActorDeal): string {
  const title = cleanTitle(raw);
  const head = store && !title.includes(store) ? `[${store}] ` : '';
  const tail = price && priceText && !title.includes(priceText) ? ` (${price.toLocaleString('en-US')}원/${shipping ?? ''})` : '';
  return `${head}${title}${tail}`;
}

/** 목록에 날짜만 있으면 처음 읽은 시각을 쓴다. 지난 날짜의 글이면 그날의 끝을 넘기지 않는다 */
function postedTime({ postedAt, postedDate, scrapedAt }: ActorDeal): number {
  if (postedAt) return Date.parse(postedAt);
  const read = Date.parse(scrapedAt);
  return postedDate ? Math.min(read, Date.parse(`${postedDate}T23:59:59+09:00`)) : read;
}

export function readActorDeals(deals: ActorDeal[]): FeedItem[] {
  return deals.flatMap((deal) => {
    const site = Object.hasOwn(SOURCES, deal.source) ? SOURCES[deal.source] : null;
    const postedAt = postedTime(deal);
    const readAt = Date.parse(deal.scrapedAt);
    if (!site || !/^\d+$/.test(String(deal.postId)) || !deal.title || Number.isNaN(postedAt) || Number.isNaN(readAt)) return [];
    return [{
      id: `${site.source}_${deal.postId}`, source: site.source, url: site.url(deal.postId), title: fullTitle(deal), postedAt: Math.min(postedAt, Date.now()),
      views: deal.viewCount ?? 0, comments: deal.commentCount ?? 0, votes: deal.voteCount ?? null, readAt, pricedOnly: false, truncated: deal.titleTruncated ?? false,
    }];
  });
}

export async function fetchActorDeals(token: string): Promise<{ items: FeedItem[]; extras: DealExtra[] }> {
  const response = await fetch(DATASET, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) });
  // 성공한 실행이 아직 없으면 404다
  if (!response.ok) throw new Error(`Apify 응답 오류: HTTP ${response.status} ${(await response.text().catch(() => '')).slice(0, 160)}`);
  const body: unknown = await response.json();
  if (!Array.isArray(body)) throw new Error('Apify 응답 형식이 바뀌었습니다: 목록이 아닙니다');
  return { items: readActorDeals(body), extras: readExtras(body) };
}
