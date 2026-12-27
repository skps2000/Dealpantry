import { comparisonOf, isFresh, parseOrigin } from '../../shared/compare';
import { decodeEntities, parseTitle, type ParsedTitle } from '../../shared/parse';
import type { DealSource } from '../../shared/types';
import { fetchActorDeals, type DealExtra } from './apify';

const HISTORY_MS = 180 * 24 * 60 * 60 * 1000;
const STATS_MS = 7 * 24 * 60 * 60 * 1000;
const TREND_DAYS = 30;

export interface FeedItem {
  id: string;
  source: DealSource;
  title: string;
  url: string;
  postedAt: number;
  views: number;
  comments: number;
  votes: number | null;
  /** 조회·댓글 수를 실제로 읽은 시각 */
  readAt: number;
  pricedOnly: boolean;
  /** 목록에서 제목이 잘린 글. 뒤에 적힌 수량을 모르므로 가격을 비교하지 않는다 */
  truncated?: boolean;
}

interface Feed {
  /** meta에 읽은 글을 적어 둘 때 쓰는 이름 */
  key: string;
  name: string;
  source: DealSource;
  url: string;
  /** 쓸 글이면 저장할 id와 주소, 아니면 null */
  link: (link: string) => { id: string; url: string } | null;
  /** 게시판마다 다른 제목 형식을 "[판매처] 상품 (가격/배송)"으로 맞춘다 */
  title?: (title: string) => string;
  /** 광고와 쿠폰 안내가 섞인 게시판은 가격이 적힌 글만 쓴다 */
  pricedOnly?: boolean;
}

/** 뽐뿌는 게시판마다 글 번호가 따로라 id에 게시판을 넣는다 */
const ppomppu = (board: string, name: string, rest: Partial<Feed> = {}): Feed => ({
  key: board,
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
 * - 루리웹: 다른 곳에서는 바로 열리지만 Cloudflare Worker에서 보낸 요청에는 응답하지 않는다 (15초 시간 초과)
 * 봇 이름을 속이거나 다른 곳을 거쳐 우회하지 않는다. 허용을 받으면 여기에 넣는다.
 */
const FEEDS: Feed[] = [
  ppomppu('ppomppu', '뽐뿌게시판'),
  ppomppu('pmarket', '쇼핑뽐뿌', { pricedOnly: true }),
  ppomppu('ppomppu8', '알리뽐뿌', {
    // 앞 괄호가 판매처가 아니라 [코인], [원두 11종] 같은 말머리다
    title: (title) => `[알리익스프레스] ${title.replace(/^\s*\[\s*(?:코인|특가)[^\]]*\]/, '').replace(/^\s*\[([^\]]*)\]/, '$1 ')}`,
  }),
];

/** 어미새가 Worker 요청을 허용하면 FEEDS에 넣는다 */
export const EOMISAE_FEED: Feed = {
  // 사이트 전체 RSS에서 핫딜 게시판(기타정보, /rt/) 글만 쓴다. 결제인증 리뷰는 같은 딜을 다시 올린 글이다
  key: 'eomisae',
  name: '어미새',
  source: 'eomisae',
  url: 'https://eomisae.co.kr/rss',
  link: (link) => {
    const no = link.match(/^https:\/\/eomisae\.co\.kr\/rt\/(\d+)$/)?.[1];
    return no ? { id: `eomisae_${no}`, url: `https://eomisae.co.kr/rt/${no}` } : null;
  },
};

/** <name>값</name>에서 값을 꺼낸다. XML 라이브러리는 실행할 때마다 CPU 한도(10ms)의 상당 부분을 쓴다 */
function tag(xml: string, name: string): string {
  const start = xml.indexOf(`<${name}>`);
  const end = xml.indexOf(`</${name}>`, start);
  if (start < 0 || end < 0) return '';
  const value = xml.slice(start + name.length + 2, end).trim();
  return value.startsWith('<![CDATA[') ? value.slice(9, -3).trim() : decodeEntities(value);
}

function readFeed(xml: string, feed: Feed): FeedItem[] {
  const items = xml.split('<item>').slice(1);
  if (items.length === 0) throw new Error(`${feed.name} RSS 형식이 바뀌었습니다: item이 없습니다`);
  const read = items.flatMap((item) => {
    const link = feed.link(tag(item, 'link'));
    const postedAt = Date.parse(tag(item, 'pubDate'));
    const title = tag(item, 'title');
    if (!link || !title || Number.isNaN(postedAt)) return [];
    // 뽐뿌의 [댓글|조회|추천|반대]. 어미새 RSS에는 없다
    const [comments = 0, views = 0, votes = null] = tag(item, 'hits').match(/\d+/g)?.map(Number) ?? [];
    return [{ ...link, source: feed.source, title: feed.title?.(title) ?? title, postedAt: Math.min(postedAt, Date.now()), views, comments, votes, readAt: Date.now(), pricedOnly: feed.pricedOnly ?? false }];
  });
  if (read.length === 0) throw new Error(`${feed.name} RSS 형식이 바뀌었습니다: 읽을 수 있는 글이 없습니다`);
  return read;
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
  'shipping_label', 'basis', 'amount', 'unit_price', 'unknown_reason', 'posted_at', 'views', 'comments', 'votes',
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
    posted_at: item.postedAt, views: item.views, comments: item.comments, votes: item.votes,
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
 * 비교 기준마다 지난 180일 가격의 최저, 하위 25%, 중앙값, 최고와 날짜별 최저가를 다시 계산한다.
 * 같은 딜이 여러 게시판에 올라오므로 같은 날 같은 가격은 한 건으로 센다.
 * D1 무료 한도(요청당 쿼리 50개)를 지키려고 읽기와 쓰기를 한 번씩만 한다.
 */
async function refreshHistory(db: D1Database, keys: string[]) {
  if (keys.length === 0) return;
  const { results } = await db
    .prepare(
      `SELECT compare_key AS key, compare_price AS price, (posted_at + 32400000) / 86400000 AS day FROM deals
       WHERE compare_key IN (SELECT value FROM json_each(?)) AND posted_at > ?
       GROUP BY compare_key, compare_price, day ORDER BY compare_key, compare_price`,
    )
    .bind(JSON.stringify(keys), Date.now() - HISTORY_MS)
    .all<{ key: string; price: number; day: number }>();
  const groups = new Map<string, { prices: number[]; days: Map<number, number> }>();
  for (const { key, price, day } of results) {
    const group = groups.get(key) ?? { prices: [] as number[], days: new Map<number, number>() };
    group.prices.push(price);
    // 가격이 낮은 순으로 오므로 처음 본 값이 그날 최저가다
    if (!group.days.has(day)) group.days.set(day, Math.round(price * 10) / 10);
    groups.set(key, group);
  }
  const rows = [...groups].map(([key, { prices: v, days }]) => [
    key, v.length, v[0], quantile(v, 0.25), quantile(v, 0.5), v[v.length - 1],
    JSON.stringify([...days].sort((a, b) => a[0] - b[0]).slice(-TREND_DAYS)),
  ]);
  if (rows.length === 0) return;
  await db
    .prepare(
      `INSERT OR REPLACE INTO price_history (compare_key, count, low, p25, median, high, trend)
       SELECT value->>0, value->>1, value->>2, value->>3, value->>4, value->>5, value->>6 FROM json_each(?)`,
    )
    .bind(JSON.stringify(rows))
    .run();
}

/** 지난번에 읽은 글. 배포하면 파서가 바뀌었을 수 있어 version이 다르면 처음부터 다시 읽는다 */
interface Seen {
  version: string;
  titles: Record<string, string>;
}

const FEED_MS = 5 * 60 * 1000;

/** 제목이 그대로인 글은 다시 해석하지 않고 조회수와 댓글 수만 고친다. 무료 CPU 한도(실행당 10ms) 때문이다 */
async function save(db: D1Database, key: string, items: FeedItem[], version: string) {
  const seenKey = `seen:${key}`;
  const stored = await db.prepare('SELECT value FROM meta WHERE key = ?').bind(seenKey).first<string>('value');
  const seen: Seen | null = stored ? JSON.parse(stored) : null;
  const known = seen?.version === version ? seen.titles : {};
  const fresh = items.filter((item) => known[item.id] !== item.title);

  const rows = fresh.flatMap((item) => {
    const parsed = parseTitle(item.title);
    if (!parsed || (item.pricedOnly && parsed.price === null)) return [];
    return [toRow({ item, parsed: item.truncated ? { ...parsed, quantity: null, unitPrice: null, unknownReason: parsed.unknownReason ?? 'no-quantity' } : parsed })];
  });
  // 제목이나 파서가 바뀌어 식품이 아니게 된 글은 지운다
  const foodIds = new Set(rows.map((row) => row.id));
  const rejected = fresh.filter((item) => !foodIds.has(item.id)).map((item) => item.id);

  await db.batch([
    db
      .prepare(
        `UPDATE deals SET views = n.value->>1, comments = n.value->>2, votes = COALESCE(n.value->>3, votes) FROM json_each(?) AS n
         WHERE deals.id = n.value->>0`,
      )
      .bind(JSON.stringify(items.map((item) => [item.id, item.views, item.comments, item.votes]))),
    ...(rejected.length > 0 ? [db.prepare('DELETE FROM deals WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(rejected))] : []),
    ...(rows.length > 0 ? [upsertDeals(db, rows)] : []),
    // actor 결과는 같은 것을 여러 번 읽으므로 읽은 시각이 같으면 넘어간다
    db
      .prepare(
        `INSERT OR IGNORE INTO deal_stats (deal_id, at, views, comments)
         SELECT d.id, n.value->>1, n.value->>2, n.value->>3 FROM json_each(?) AS n JOIN deals d ON d.id = n.value->>0`,
      )
      .bind(JSON.stringify(items.map((item) => [item.id, item.readAt, item.views, item.comments]))),
    db.prepare('DELETE FROM deal_stats WHERE at < ?').bind(Date.now() - STATS_MS),
  ]);
  await refreshHistory(db, [...new Set(rows.flatMap((row) => (row.compare_key === null ? [] : [String(row.compare_key)])))]);

  // 가격 기록까지 끝난 뒤에 적는다. 중간에 실패하면 다음 차례에 다시 읽는다
  const next: Seen = { version, titles: Object.fromEntries(items.map((item) => [item.id, item.title])) };
  await db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').bind(seenKey, JSON.stringify(next)).run();
  return { seen: items.length, fresh: fresh.length, food: rows.length };
}

const markCollected = (db: D1Database) =>
  db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('collected_at', ?)").bind(String(Date.now())).run();

/** 5분마다 한 게시판씩 돌아가며 모은다. 게시판마다 15분에 한 번이다 */
export async function collect(db: D1Database, time: number, version: string) {
  const feed = FEEDS[Math.floor(time / FEED_MS) % FEEDS.length];
  const result = await save(db, feed.key, await fetchFeed(feed), version);
  await markCollected(db);
  return { feed: feed.name, ...result };
}

/** 저장된 딜에만 보탠다. 이번에 읽지 못한 값(null)은 전에 알던 것을 남긴다 */
const addExtras = (db: D1Database, extras: DealExtra[]) =>
  db
    .prepare(
      `UPDATE deals SET votes = COALESCE(n.value->>1, votes), purchases = COALESCE(n.value->>2, purchases),
         buy_url = COALESCE(n.value->>3, buy_url), ended = COALESCE(n.value->>4, ended)
       FROM json_each(?) AS n WHERE deals.id = n.value->>0`,
    )
    .bind(JSON.stringify(extras.map((e) => [e.id, e.votes, e.purchases, e.buyUrl, e.ended === null ? null : Number(e.ended)])))
    .run();

/** Apify actor가 마지막으로 성공한 결과를 가져온다. 결과가 그대로면 새로 해석하는 글이 없다 */
export async function collectActor(db: D1Database, token: string, version: string) {
  const { items, extras } = await fetchActorDeals(token);
  const result = items.length > 0 ? await save(db, 'apify', items, version) : { seen: 0, fresh: 0, food: 0 };
  if (extras.length > 0) await addExtras(db, extras);
  // 예전 결과를 다시 읽은 것은 갱신이 아니다
  if (result.food > 0) await markCollected(db);
  return { feed: 'Apify', ...result };
}
