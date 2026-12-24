import { XMLParser } from 'fast-xml-parser';

import { comparisonOf, isFresh, parseOrigin } from '../../shared/compare';
import { parseTitle, type ParsedTitle } from '../../shared/parse';
import type { DealSource } from '../../shared/types';

const HISTORY_MS = 180 * 24 * 60 * 60 * 1000;

interface FeedItem {
  id: string;
  source: DealSource;
  title: string;
  url: string;
  postedAt: number;
  views: number;
  comments: number;
  pricedOnly: boolean;
}

interface Feed {
  name: string;
  source: DealSource;
  url: string;
  /** 쓸 글이면 저장할 id와 주소, 아니면 null */
  link: (link: string) => { id: string; url: string } | null;
  /** 게시판마다 다른 제목 형식을 "[판매처] 상품 (가격/배송)"으로 맞춘다 */
  title?: (title: string) => string;
  /** 이 분류의 글만 쓴다 */
  category?: string;
  /** 광고와 쿠폰 안내가 섞인 게시판은 가격이 적힌 글만 쓴다 */
  pricedOnly?: boolean;
}

/** 뽐뿌는 게시판마다 글 번호가 따로라 id에 게시판을 넣는다 */
const ppomppu = (board: string, name: string, rest: Partial<Feed> = {}): Feed => ({
  name,
  source: 'ppomppu',
  url: `https://www.ppomppu.co.kr/rss.php?id=${board}`,
  link: (link) => {
    const no = link.match(/[?&]no=(\d+)/)?.[1];
    return no ? { id: `${board}_${no}`, url: `https://www.ppomppu.co.kr/zboard/view.php?id=${board}&no=${no}` } : null;
  },
  ...rest,
});

/**
 * robots.txt가 허용하고 봇을 막지 않는 공개 RSS만 쓴다 (2026-12-24 확인).
 * - 펨코: robots.txt가 지정한 봇 외에는 전체를 막는다 (User-agent: * / Disallow: /)
 * - 알구몬: robots.txt는 열려 있지만 봇 접속에 "접근 차단됨" 403을 준다. 문의처는 team@algumon.com
 * - 퀘이사존, 아카라이브, zod: 봇 접속에 403. 딜바다: RSS를 막아 두었다
 * - 어미새: Cloudflare Worker에서 보낸 요청에 403을 준다
 * 봇 이름을 속이거나 다른 곳을 거쳐 우회하지 않는다. 허용을 받으면 여기에 넣는다.
 */
const FEEDS: Feed[] = [
  ppomppu('ppomppu', '뽐뿌게시판'),
  ppomppu('pmarket', '쇼핑뽐뿌', { pricedOnly: true }),
  ppomppu('ppomppu8', '알리뽐뿌', {
    // 앞 괄호가 판매처가 아니라 [코인], [원두 11종] 같은 말머리다
    title: (title) => `[알리익스프레스] ${title.replace(/^\s*\[\s*(?:코인|특가)[^\]]*\]/, '').replace(/^\s*\[([^\]]*)\]/, '$1 ')}`,
  }),
  {
    name: '루리웹 유저 핫딜',
    source: 'ruliweb',
    url: 'https://bbs.ruliweb.com/market/board/1020/rss',
    link: (link) => {
      const no = link.match(/\/market\/board\/1020\/read\/(\d+)/)?.[1];
      return no ? { id: `ruliweb_${no}`, url: `https://bbs.ruliweb.com/market/board/1020/read/${no}` } : null;
    },
    category: '음식',
    pricedOnly: true,
  },
];

/** 어미새가 Worker 요청을 허용하면 FEEDS에 넣는다 */
export const EOMISAE_FEED: Feed = {
  // 사이트 전체 RSS에서 핫딜 게시판(기타정보, /rt/) 글만 쓴다. 결제인증 리뷰는 같은 딜을 다시 올린 글이다
  name: '어미새',
  source: 'eomisae',
  url: 'https://eomisae.co.kr/rss',
  link: (link) => {
    const no = link.match(/^https:\/\/eomisae\.co\.kr\/rt\/(\d+)$/)?.[1];
    return no ? { id: `eomisae_${no}`, url: `https://eomisae.co.kr/rt/${no}` } : null;
  },
};

function readFeed(xml: string, feed: Feed): FeedItem[] {
  const root = new XMLParser({ parseTagValue: false, isArray: (name) => name === 'item' }).parse(xml);
  const items: unknown = root?.rss?.channel?.item;
  if (!Array.isArray(items)) throw new Error(`${feed.name} RSS 형식이 바뀌었습니다: item이 없습니다`);
  return items.flatMap((item: Record<string, unknown>) => {
    const link = feed.link(String(item.link ?? '').trim());
    const postedAt = Date.parse(String(item.pubDate ?? ''));
    if (!link || !item.title || Number.isNaN(postedAt)) return [];
    if (feed.category && String(item.category ?? '').trim() !== feed.category) return [];
    const title = String(item.title);
    // 뽐뿌의 [댓글|조회|추천|반대]. 다른 RSS에는 없다
    const [comments = 0, views = 0] = String(item.hits ?? '').match(/\d+/g)?.map(Number) ?? [];
    return [{ ...link, source: feed.source, title: feed.title?.(title) ?? title, postedAt: Math.min(postedAt, Date.now()), views, comments, pricedOnly: feed.pricedOnly ?? false }];
  });
}

async function fetchFeed(feed: Feed): Promise<FeedItem[]> {
  const response = await fetch(feed.url, {
    headers: { 'user-agent': 'DealpantryBot/1.0', accept: 'application/rss+xml, application/xml' },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    // 차단 안내인지 알 수 있게 응답 앞부분을 남긴다
    const body = (await response.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160);
    throw new Error(`${feed.name} RSS 응답 오류: HTTP ${response.status} ${body}`);
  }
  return readFeed(await response.text(), feed);
}

const COLUMNS = [
  'id', 'source', 'url', 'mall', 'product', 'item_key', 'item_name', 'category', 'price', 'shipping_kind', 'shipping_fee',
  'shipping_label', 'basis', 'amount', 'unit_price', 'unknown_reason', 'posted_at', 'views', 'comments',
  'origin', 'compare_kind', 'compare_key', 'compare_label', 'compare_basis', 'compare_price', 'compare_size',
] as const;
/** 처음 저장한 값을 그대로 두는 열 */
const FIXED = new Set<string>(['id', 'source', 'url', 'posted_at']);

function toRow({ item, parsed: p }: { item: FeedItem; parsed: ParsedTitle }) {
  const c = comparisonOf(p);
  const row: Record<(typeof COLUMNS)[number], string | number | null> = {
    id: item.id, source: item.source, url: item.url, mall: p.mall, product: p.product, item_key: p.itemKey, item_name: p.itemName,
    category: p.category, price: p.price, shipping_kind: p.shipping.kind, shipping_fee: p.shipping.fee, shipping_label: p.shipping.label,
    basis: p.quantity?.basis ?? null, amount: p.quantity?.amount ?? null, unit_price: p.unitPrice, unknown_reason: p.unknownReason,
    posted_at: item.postedAt, views: item.views, comments: item.comments,
    origin: isFresh(p.itemKey) ? parseOrigin(p.product) : null,
    compare_kind: c?.kind ?? null, compare_key: c?.key ?? null, compare_label: c?.label ?? null,
    compare_basis: c?.basis ?? null, compare_price: c?.price ?? null, compare_size: c?.size ?? null,
  };
  return row;
}

/** D1 무료 한도(요청당 쿼리 50개)를 지키려고 출처가 늘어도 한 번에 저장한다 */
const upsertDeals = (db: D1Database, rows: ReturnType<typeof toRow>[]) =>
  db
    .prepare(
      `INSERT INTO deals (${COLUMNS.join(', ')})
       SELECT ${COLUMNS.map((name) => `value->>'${name}'`).join(', ')} FROM json_each(?) WHERE true
       ON CONFLICT (id) DO UPDATE SET ${COLUMNS.filter((name) => !FIXED.has(name)).map((name) => `${name} = excluded.${name}`).join(', ')}`,
    )
    .bind(JSON.stringify(rows));

function quantile(sorted: number[], q: number): number {
  const at = (sorted.length - 1) * q;
  const low = Math.floor(at);
  return sorted[low] + ((sorted[low + 1] ?? sorted[low]) - sorted[low]) * (at - low);
}

/**
 * 비교 기준마다 지난 180일 가격의 최저, 하위 25%, 중앙값을 다시 계산한다.
 * 같은 딜이 여러 게시판에 올라오므로 같은 날 같은 가격은 한 건으로 센다.
 * D1 무료 한도(요청당 쿼리 50개)를 지키려고 읽기와 쓰기를 한 번씩만 한다.
 */
async function refreshHistory(db: D1Database, keys: string[]) {
  if (keys.length === 0) return;
  const { results } = await db
    .prepare(
      `SELECT compare_key AS key, compare_price AS price FROM deals
       WHERE compare_key IN (SELECT value FROM json_each(?)) AND posted_at > ?
       GROUP BY compare_key, compare_price, (posted_at + 32400000) / 86400000 ORDER BY compare_key, compare_price`,
    )
    .bind(JSON.stringify(keys), Date.now() - HISTORY_MS)
    .all<{ key: string; price: number }>();
  const groups = new Map<string, number[]>();
  for (const { key, price } of results) groups.set(key, [...(groups.get(key) ?? []), price]);
  const rows = [...groups].map(([key, v]) => [key, v.length, v[0], quantile(v, 0.25), quantile(v, 0.5)]);
  if (rows.length === 0) return;
  await db
    .prepare(
      `INSERT OR REPLACE INTO price_history (compare_key, count, low, p25, median)
       SELECT value->>0, value->>1, value->>2, value->>3, value->>4 FROM json_each(?)`,
    )
    .bind(JSON.stringify(rows))
    .run();
}

export async function collect(db: D1Database): Promise<{ seen: number; food: number; feeds: string }> {
  // 한 곳이 실패해도 나머지는 모은다
  const settled = await Promise.allSettled(FEEDS.map(fetchFeed));
  const items = settled.flatMap((result, i) => {
    if (result.status === 'fulfilled') return result.value;
    console.error('RSS 수집 실패', FEEDS[i].name, result.reason);
    return [];
  });
  if (settled.every((result) => result.status === 'rejected')) throw new Error('모든 RSS 수집에 실패했습니다');
  const foods = items.flatMap((item) => {
    const parsed = parseTitle(item.title);
    return parsed && !(item.pricedOnly && parsed.price === null) ? [{ item, parsed }] : [];
  });

  // 파서가 나아져 식품이 아닌 것으로 바뀐 글은 지운다
  const rows = foods.map(toRow);
  const foodIds = new Set(rows.map((row) => row.id));
  const rejected = items.filter((item) => !foodIds.has(item.id)).map((item) => item.id);

  await db.batch([
    db.prepare('DELETE FROM deals WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(rejected)),
    upsertDeals(db, rows),
    db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('collected_at', ?)").bind(String(Date.now())),
  ]);

  await refreshHistory(db, [...new Set(rows.flatMap((row) => (row.compare_key === null ? [] : [String(row.compare_key)])))]);
  const feeds = settled.map((result, i) => `${FEEDS[i].name} ${result.status === 'fulfilled' ? result.value.length : '실패'}`).join(', ');
  return { seen: items.length, food: foods.length, feeds };
}
