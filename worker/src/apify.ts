import type { DealSource } from '../../shared/types';
import type { FeedItem } from './collect';

/**
 * 직접 만든 Apify actor(skcho/korea-hotdeal-collector)의 결과를 읽는다. 실행과 예약은 Apify에서 한다.
 * 가장 최근에 성공한 실행만 보므로 actor가 막히거나 실패해도 이미 모은 딜은 그대로다.
 */
const DATASET = 'https://api.apify.com/v2/acts/skcho~korea-hotdeal-collector/runs/last/dataset/items?status=SUCCEEDED&clean=true&limit=200&fields=source,postId,title,titleTruncated,store,price,priceText,shipping,postedAt,postedDate,viewCount,commentCount,scrapedAt';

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
  scrapedAt: string;
}

/** 뽐뿌는 RSS로 직접 모으고 어미새 /os는 패션이라 뺀다. actor에 출처가 늘면 여기에 넣는다 */
const SOURCES: Record<string, { source: DealSource; url: (id: string) => string }> = {
  eomisae_rt: { source: 'eomisae', url: (id) => `https://eomisae.co.kr/rt/${id}` },
  fmkorea: { source: 'fmkorea', url: (id) => `https://www.fmkorea.com/${id}` },
};

/** 판매처와 가격이 제목이 아니라 따로 적힌 글을 "[판매처] 상품 (가격/배송)"으로 맞춘다 */
function fullTitle({ title, store, price, priceText, shipping }: ActorDeal): string {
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
      views: deal.viewCount ?? 0, comments: deal.commentCount ?? 0, readAt, pricedOnly: false, truncated: deal.titleTruncated ?? false,
    }];
  });
}

export async function fetchActorDeals(token: string): Promise<FeedItem[]> {
  const response = await fetch(DATASET, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) });
  // 성공한 실행이 아직 없으면 404다
  if (!response.ok) throw new Error(`Apify 응답 오류: HTTP ${response.status} ${(await response.text().catch(() => '')).slice(0, 160)}`);
  const body: unknown = await response.json();
  if (!Array.isArray(body)) throw new Error('Apify 응답 형식이 바뀌었습니다: 목록이 아닙니다');
  return readActorDeals(body);
}
