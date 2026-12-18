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
}

interface Feed {
  source: DealSource;
  url: string;
  /** 쓸 글이면 저장할 id와 주소, 아니면 null */
  link: (link: string) => { id: string; url: string } | null;
}

/**
 * robots.txt가 허용하고 봇을 막지 않는 공개 RSS만 쓴다 (2026-12-18 확인).
 * 펨코는 robots.txt가 일반 봇을 막고, 알구몬은 봇 접속을 차단해서 쓰지 않는다.
 * 어미새 /rss는 열려 있지만 Cloudflare Worker에서 보낸 요청에 403을 준다. 우회하지 않고 쓰지 않는다.
 * 어미새가 허용하면 아래 항목을 FEEDS에 다시 넣는다.
 */
const FEEDS: Feed[] = [
  {
    source: 'ppomppu',
    url: 'https://www.ppomppu.co.kr/rss.php?id=ppomppu',
    link: (link) => {
      const no = link.match(/[?&]no=(\d+)/)?.[1];
      return no ? { id: `ppomppu_${no}`, url: `https://www.ppomppu.co.kr/zboard/view.php?id=ppomppu&no=${no}` } : null;
    },
  },
];

/** 어미새가 Worker 요청을 허용하면 FEEDS에 넣는다 */
export const EOMISAE_FEED: Feed = {
  // 사이트 전체 RSS에서 핫딜 게시판(기타정보, /rt/) 글만 쓴다. 결제인증 리뷰는 같은 딜을 다시 올린 글이다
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
  if (!Array.isArray(items)) throw new Error(`${feed.source} RSS 형식이 바뀌었습니다: item이 없습니다`);
  return items.flatMap((item: Record<string, unknown>) => {
    const link = feed.link(String(item.link ?? '').trim());
    const postedAt = Date.parse(String(item.pubDate ?? ''));
    if (!link || !item.title || Number.isNaN(postedAt)) return [];
    // 뽐뿌의 [댓글|조회|추천|반대]. 어미새 RSS에는 없다
    const [comments = 0, views = 0] = String(item.hits ?? '').match(/\d+/g)?.map(Number) ?? [];
    return [{ ...link, source: feed.source, title: String(item.title), postedAt: Math.min(postedAt, Date.now()), views, comments }];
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
    throw new Error(`${feed.source} RSS 응답 오류: HTTP ${response.status} ${body}`);
  }
  return readFeed(await response.text(), feed);
}

function upsertDeal(db: D1Database, item: FeedItem, p: ParsedTitle) {
  const c = comparisonOf(p);
  const origin = isFresh(p.itemKey) ? parseOrigin(p.product) : null;
  return db
    .prepare(
      `INSERT INTO deals (id, source, url, mall, product, item_key, item_name, category, price, shipping_kind, shipping_fee,
         shipping_label, basis, amount, unit_price, unknown_reason, posted_at, views, comments,
         origin, compare_kind, compare_key, compare_label, compare_basis, compare_price, compare_size)
       VALUES (?1, ?26, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22, ?23, ?24, ?25)
       ON CONFLICT (id) DO UPDATE SET mall = ?3, product = ?4, item_key = ?5, item_name = ?6, category = ?7, price = ?8,
         shipping_kind = ?9, shipping_fee = ?10, shipping_label = ?11, basis = ?12, amount = ?13, unit_price = ?14,
         unknown_reason = ?15, views = ?17, comments = ?18, origin = ?19, compare_kind = ?20, compare_key = ?21,
         compare_label = ?22, compare_basis = ?23, compare_price = ?24, compare_size = ?25`,
    )
    .bind(
      item.id, item.url, p.mall, p.product, p.itemKey, p.itemName, p.category, p.price, p.shipping.kind, p.shipping.fee,
      p.shipping.label, p.quantity?.basis ?? null, p.quantity?.amount ?? null, p.unitPrice, p.unknownReason, item.postedAt,
      item.views, item.comments, origin, c?.kind ?? null, c?.key ?? null, c?.label ?? null, c?.basis ?? null, c?.price ?? null,
      c?.size ?? null, item.source,
    );
}

function quantile(sorted: number[], q: number): number {
  const at = (sorted.length - 1) * q;
  const low = Math.floor(at);
  return sorted[low] + ((sorted[low + 1] ?? sorted[low]) - sorted[low]) * (at - low);
}

/** 비교 기준마다 지난 180일 가격의 최저, 하위 25%, 중앙값을 다시 계산한다 */
/**
 * 비교 기준마다 지난 180일 가격의 최저, 하위 25%, 중앙값을 다시 계산한다.
 * D1 무료 한도(요청당 쿼리 50개)를 지키려고 읽기와 쓰기를 한 번씩만 한다.
 */
async function refreshHistory(db: D1Database, keys: string[]) {
  if (keys.length === 0) return;
  const { results } = await db
    .prepare(
      `SELECT compare_key AS key, compare_price AS price FROM deals
       WHERE compare_key IN (SELECT value FROM json_each(?)) AND posted_at > ? ORDER BY compare_key, compare_price`,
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

export async function collect(db: D1Database): Promise<{ seen: number; food: number }> {
  // 한 곳이 실패해도 나머지는 모은다
  const settled = await Promise.allSettled(FEEDS.map(fetchFeed));
  const items = settled.flatMap((result, i) => {
    if (result.status === 'fulfilled') return result.value;
    console.error('RSS 수집 실패', FEEDS[i].source, result.reason);
    return [];
  });
  if (settled.every((result) => result.status === 'rejected')) throw new Error('모든 RSS 수집에 실패했습니다');
  const foods = items.flatMap((item) => {
    const parsed = parseTitle(item.title);
    return parsed ? [{ item, parsed }] : [];
  });

  // 파서가 나아져 식품이 아닌 것으로 바뀐 글은 지운다
  const foodIds = new Set(foods.map(({ item }) => item.id));
  const rejected = items.filter((item) => !foodIds.has(item.id)).map((item) => item.id);

  await db.batch([
    db.prepare('DELETE FROM deals WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(rejected)),
    ...foods.map(({ item, parsed }) => upsertDeal(db, item, parsed)),
    db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('collected_at', ?)").bind(String(Date.now())),
  ]);

  const keys = new Set(foods.flatMap(({ parsed }) => comparisonOf(parsed)?.key ?? []));
  await refreshHistory(db, [...keys]);
  return { seen: items.length, food: foods.length };
}
