import type { Momentum, RankedDeal } from './types';

/** 이보다 적은 날의 기록으로는 추이를 그리지 않는다 */
export const MIN_TREND_DAYS = 3;
/** 이 시간 안에 올라온 글에 NEW를 붙인다 */
export const NEW_MS = 60 * 60 * 1000;
/** 이보다 적게 늘었으면 반응을 표시하지 않는다 */
const MIN_VIEWS = 30;

export interface PricePosition {
  low: number;
  high: number;
  /** 최저가를 0, 최고가를 1로 본 위치 */
  now: number;
  median: number;
}

/** 지난 최저가와 최고가 사이에서 지금 가격의 위치. 기록이 한 건이거나 가격이 모두 같으면 null */
export function pricePosition({ comparison: c, history: h }: Pick<RankedDeal, 'comparison' | 'history'>): PricePosition | null {
  // 예전 버전이 저장해 둔 목록에는 high가 없다
  if (!c || !h || h.count < 2 || !h.high || h.high <= h.low) return null;
  const place = (price: number) => Math.min(1, Math.max(0, (price - h.low) / (h.high! - h.low)));
  return { low: h.low, high: h.high, now: place(c.price), median: place(h.median) };
}

/** 날짜 간격을 살린 꺾은선 좌표. 왼쪽이 옛날, 위가 비싼 쪽이다 */
export function trendPoints({ history }: Pick<RankedDeal, 'history'>, width: number, height: number): { x: number; y: number }[] | null {
  const trend = history?.trend;
  if (!trend || trend.length < MIN_TREND_DAYS) return null;
  const prices = trend.map(([, price]) => price);
  const low = Math.min(...prices);
  const range = Math.max(...prices) - low;
  const first = trend[0][0];
  const days = trend[trend.length - 1][0] - first;
  return trend.map(([day, price]) => ({ x: ((day - first) / days) * width, y: range === 0 ? height / 2 : (1 - (price - low) / range) * height }));
}

/** "30분간 조회 +240". 실제로 잰 시간과 늘어난 수만 적고 1시간으로 환산하지 않는다 */
export function momentumText(m: Momentum | null | undefined): string | null {
  if (!m || m.views < MIN_VIEWS) return null;
  return `${m.minutes}분간 조회 +${m.views.toLocaleString('ko-KR')}${m.comments > 0 ? ` · 댓글 +${m.comments}` : ''}`;
}
