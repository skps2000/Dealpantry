export type Category = 'meat' | 'seafood' | 'fruit' | 'vegetable' | 'grain' | 'meal' | 'drink' | 'snack';
export type Storage = 'fridge' | 'freezer' | 'room';

/** g, ml, 개 중 하나로 정규화한 수량의 기준 */
export type Basis = 'g' | 'ml' | 'ea';

export interface Quantity {
  basis: Basis;
  amount: number;
}

/**
 * free: 조건 없는 무료배송, fee: 금액이 확인된 배송비,
 * conditional: 멤버십·금액 조건부 무료, unknown: 배송비를 알 수 없음
 */
export type ShippingKind = 'free' | 'fee' | 'conditional' | 'unknown';

export interface Shipping {
  kind: ShippingKind;
  fee: number;
  /** 원문 표기 (예: "네멤무배") */
  label: string;
}

/** 단위가격을 계산하지 않은 이유 */
export type UnknownReason = 'price-range' | 'bundle' | 'options' | 'no-quantity' | 'no-price';

/** 핫딜을 가져온 커뮤니티 */
export type DealSource = 'ppomppu' | 'eomisae' | 'fmkorea';
export const SOURCE_LABEL: Record<DealSource, string> = { ppomppu: '뽐뿌', eomisae: '어미새', fmkorea: '펨코' };
/** 화면에 적는 수집 출처. worker/src/collect.ts의 FEEDS, apify.ts의 SOURCES와 맞춘다 */
export const SOURCE_NOTE = '뽐뿌(뽐뿌게시판·쇼핑뽐뿌·알리뽐뿌)와 어미새';

export interface Deal {
  id: string;
  source: DealSource;
  url: string;
  mall: string;
  product: string;
  itemKey: string;
  itemName: string;
  category: Category;
  price: number | null;
  shipping: Shipping;
  quantity: Quantity | null;
  /** 100g / 1L / 1개당 원 */
  unitPrice: number | null;
  unknownReason: UnknownReason | null;
  postedAt: number;
  views: number;
  comments: number;
}

/**
 * 지난 가격과 맞대는 기준.
 * origin: 신선식품. 품목과 원산지가 같으면 100g(1L, 1개)당 가격으로 비교한다
 * piece: 공산품. 상품명과 한 개 용량이 같으면 1개 가격으로 비교한다
 */
export interface Comparison {
  kind: 'origin' | 'piece';
  key: string;
  /** "국내산 삼겹살", "농심 신라면 120g" */
  label: string;
  basis: Basis;
  /** 배송비를 포함한 비교 가격 */
  price: number;
  /** 공산품 한 개의 용량 */
  size: string | null;
}

/** 같은 비교 기준으로 모은 지난 180일 가격 */
export interface PriceHistory {
  count: number;
  low: number;
  p25: number;
  median: number;
  high: number | null;
  /** [한국 날짜 번호, 그날 최저가]. 오래된 날부터 최근 30일치 기록까지 */
  trend: [day: number, price: number][] | null;
}

/** 가장 최근에 읽은 조회·댓글 수와 그 전 약 1시간 안의 기록을 비교한 값 */
export interface Momentum {
  minutes: number;
  views: number;
  comments: number;
}

export interface RankedDeal extends Deal {
  /** 신선식품의 원산지. 제목에 없으면 null */
  origin: string | null;
  comparison: Comparison | null;
  history: PriceHistory | null;
  /** 최근 기록이 없거나 한 번만 읽었으면 null */
  momentum: Momentum | null;
  /** 커뮤니티 추천 수. 아직 읽지 못했으면 null */
  votes: number | null;
  /** 어미새 "샀어요" 수 */
  purchases: number | null;
  /** 판매처 상품 주소. 모르면 null이고 커뮤니티 글(url)로 간다 */
  buyUrl: string | null;
  score: number;
}

/** 우리가 직접 고르고 관리하는 상품. D1 products 테이블의 한 행이다 */
export interface Product {
  id: number;
  title: string;
  mall: string;
  /** 구매 페이지 */
  url: string;
  price: number | null;
  /** 화면에 그대로 보이는 배송 문구 (예: "무료배송") */
  shipping: string | null;
  imageUrl: string | null;
}

export interface DealsResponse {
  products: Product[];
  deals: RankedDeal[];
  /** 수집기가 마지막으로 성공한 시각. 한 번도 없으면 null */
  collectedAt: number | null;
}

/** GET /v1/deals/latest. 목록을 다시 받을지 가볍게 확인한다 */
export type LatestResponse = Pick<DealsResponse, 'collectedAt'>;

export interface PantryItem {
  name: string;
  itemKey: string | null;
  category: Category;
  storage: Storage;
  basis: Basis;
  amount: number;
  initialAmount: number;
  purchasedAt: number;
  expiresAt: number | null;
  price: number | null;
  dealId: string | null;
}

export type PantryEventType = 'purchase' | 'consume' | 'discard';

export interface PantryEvent {
  type: PantryEventType;
  pantryId: string;
  itemKey: string | null;
  name: string;
  basis: Basis;
  amount: number;
  /** 구매 금액 또는 소비·폐기한 양에 해당하는 금액. 구매가를 모르면 null */
  value: number | null;
  at: number;
}

export type SyncRecord =
  | { id: string; kind: 'pantry'; data: PantryItem; updatedAt: number; deleted: boolean }
  | { id: string; kind: 'event'; data: PantryEvent; updatedAt: number; deleted: boolean };

export interface SyncRequest {
  since: number;
  changes: SyncRecord[];
}

export interface SyncResponse {
  cursor: number;
  hasMore: boolean;
  records: SyncRecord[];
}

export const SYNC_LIMIT = 200;
/** 이 시간이 지난 딜은 끝났을 가능성이 커서 랭킹에서 내린다 (RSS로는 품절을 알 수 없다) */
export const DEAL_TTL_MS = 48 * 60 * 60 * 1000;
/** 표본이 이보다 적으면 가격 판단을 하지 않는다 */
export const MIN_STATS_COUNT = 8;
