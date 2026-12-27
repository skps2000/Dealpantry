import { productWords } from '../../shared/compare';
import { mallName, mallOfUrl } from '../../shared/mall';
import { DEAL_TTL_MS, MIN_STATS_COUNT, type Basis, type Category, type Comparison, type DealSource, type DealsResponse, type LatestResponse, type Momentum, type PriceHistory, type Product, type RankedDeal, type ShippingKind, type UnknownReason } from '../../shared/types';

interface DealRow {
  id: string; source: DealSource; url: string; mall: string; product: string; item_key: string; item_name: string; category: Category;
  price: number | null; shipping_kind: ShippingKind; shipping_fee: number; shipping_label: string;
  basis: Basis | null; amount: number | null; unit_price: number | null; unknown_reason: UnknownReason | null;
  posted_at: number; views: number; comments: number; votes: number | null; purchases: number | null; buy_url: string | null;
  origin: string | null; compare_kind: Comparison['kind'] | null; compare_key: string | null; compare_label: string | null;
  compare_basis: Basis | null; compare_price: number | null; compare_size: string | null;
  count: number | null; low: number; p25: number; median: number; high: number | null; trend: string | null;
}

const toComparison = (row: DealRow): Comparison | null =>
  row.compare_kind && row.compare_key && row.compare_label && row.compare_basis && row.compare_price !== null
    ? { kind: row.compare_kind, key: row.compare_key, label: row.compare_label, basis: row.compare_basis, price: row.compare_price, size: row.compare_size }
    : null;

const toHistory = (row: DealRow): PriceHistory | null =>
  row.count === null ? null : { count: row.count, low: row.low, p25: row.p25, median: row.median, high: row.high, trend: row.trend ? JSON.parse(row.trend) : null };

/** 반응이 많고, 최근이고, 과거보다 쌀수록 높다 */
function score(row: DealRow, comparison: Comparison | null, history: PriceHistory | null, now: number): number {
  const hours = Math.max(0, now - row.posted_at) / 3_600_000;
  const reaction = Math.log1p(row.views) + 2 * Math.log1p(row.comments);
  let value = 1;
  if (!comparison) value = 0.7;
  else if (history && history.count >= MIN_STATS_COUNT) value = Math.min(1.6, Math.max(0.6, history.median / comparison.price));
  return ((reaction + 4) * value) / Math.pow(hours + 4, 0.6);
}

/**
 * 같은 딜이 여러 게시판에 올라오면 먼저 올라온 글만 남긴다.
 * 판매처·품목·가격이 같고 상품명 낱말이 절반 넘게 겹칠 때만 같은 딜로 본다. rows는 최신순이다
 */
function dropReposts(rows: DealRow[]): DealRow[] {
  const board = (id: string) => id.slice(0, id.lastIndexOf('_'));
  const groups = new Map<string, { row: DealRow; words: Set<string> }[]>();
  const kept = new Set<DealRow>();
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i];
    if (row.price !== null) {
      const key = `${mallName(row.mall)}|${row.item_key}|${row.price}`;
      const group = groups.get(key) ?? [];
      const words = new Set(productWords(row.product));
      const same = group.some((other) => {
        if (board(other.row.id) === board(row.id)) return other.row.product === row.product;
        const shared = [...words].filter((word) => other.words.has(word)).length;
        return shared > 0 && shared * 2 > Math.min(words.size, other.words.size);
      });
      if (same) continue;
      groups.set(key, [...group, { row, words }]);
    }
    kept.add(row);
  }
  return rows.filter((row) => kept.has(row));
}

/** 글이 게시판 첫 화면에서 밀려나면 더 읽지 못한다. 마지막으로 읽은 지 이만큼 지나면 지금 반응이 아니라고 본다 */
const MOMENTUM_AGE_MS = 60 * 60 * 1000;
const MOMENTUM_SPAN_MS = 65 * 60 * 1000;
/** 이보다 짧은 사이에 잰 값은 쓰지 않는다 */
const MOMENTUM_MIN_MS = 10 * 60 * 1000;

export async function latest(db: D1Database): Promise<LatestResponse> {
  const value = await db.prepare("SELECT value FROM meta WHERE key = 'collected_at'").first<string>('value');
  return { collectedAt: value ? Number(value) : null };
}

export async function listDeals(db: D1Database): Promise<DealsResponse> {
  const now = Date.now();
  const [deals, meta, products, moves] = await db.batch([
    db
      .prepare(
        `SELECT d.*, h.count, h.low, h.p25, h.median, h.high, h.trend FROM deals d
         LEFT JOIN price_history h ON h.compare_key = d.compare_key
         WHERE d.posted_at > ? AND d.ended = 0 ORDER BY d.posted_at DESC LIMIT 300`,
      )
      .bind(now - DEAL_TTL_MS),
    db.prepare("SELECT value FROM meta WHERE key = 'collected_at'"),
    db.prepare(
      `SELECT id, title, mall, url, price, shipping, image_url AS imageUrl FROM products
       WHERE active = 1 ORDER BY sort, id DESC LIMIT 60`,
    ),
    db
      .prepare(
        `SELECT l.deal_id AS id, l.at - f.at AS span, l.views - f.views AS views, l.comments - f.comments AS comments
         FROM (SELECT deal_id, MAX(at) AS at, views, comments FROM deal_stats WHERE at > ?1 GROUP BY deal_id) l
         JOIN deal_stats f ON f.deal_id = l.deal_id
          AND f.at = (SELECT MIN(at) FROM deal_stats WHERE deal_id = l.deal_id AND at >= l.at - ?2)
         WHERE l.at - f.at >= ?3`,
      )
      .bind(now - MOMENTUM_AGE_MS, MOMENTUM_SPAN_MS, MOMENTUM_MIN_MS),
  ]);
  const momentum = new Map(
    (moves.results as { id: string; span: number; views: number; comments: number }[]).map((m): [string, Momentum] => [m.id, { minutes: Math.round(m.span / 60_000), views: m.views, comments: m.comments }]),
  );
  // 제목에 판매처를 적지 않은 글은 상품 주소로 알아낸다
  const rows = (deals.results as DealRow[]).map((row) => (row.mall === '기타' ? { ...row, mall: mallOfUrl(row.buy_url) ?? row.mall } : row));
  const ranked = dropReposts(rows).map((row): RankedDeal => {
    const comparison = toComparison(row);
    const history = toHistory(row);
    return {
      id: row.id, source: row.source, url: row.url, mall: row.mall, product: row.product, itemKey: row.item_key,
      itemName: row.item_name, category: row.category, price: row.price,
      shipping: { kind: row.shipping_kind, fee: row.shipping_fee, label: row.shipping_label },
      quantity: row.basis && row.amount !== null ? { basis: row.basis, amount: row.amount } : null,
      unitPrice: row.unit_price, unknownReason: row.unknown_reason, postedAt: row.posted_at, views: row.views,
      comments: row.comments, origin: row.origin, comparison, history, momentum: momentum.get(row.id) ?? null, votes: row.votes, purchases: row.purchases, buyUrl: row.buy_url, score: score(row, comparison, history, now),
    };
  });
  const collected = (meta.results[0] as { value: string } | undefined)?.value;
  return { products: products.results as unknown as Product[], deals: ranked.sort((a, b) => b.score - a.score), collectedAt: collected ? Number(collected) : null };
}
