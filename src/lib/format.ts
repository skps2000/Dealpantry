import type { Basis, Quantity, Shipping } from '../../shared/types';

export const DAY = 24 * 60 * 60 * 1000;

export const won = (value: number) => `${Math.round(value).toLocaleString('ko-KR')}원`;
const trim = (value: number, digits = 1) => Number(value.toFixed(digits)).toLocaleString('ko-KR');

export const UNIT_LABEL: Record<Basis, string> = { g: '100g당', ml: '1L당', ea: '1개당' };

export function amountText({ basis, amount }: Quantity): string {
  if (basis === 'ea') return `${trim(amount)}개`;
  const [small, large] = basis === 'g' ? ['g', 'kg'] : ['ml', 'L'];
  return amount >= 1000 ? `${trim(amount / 1000, 2)}${large}` : `${trim(amount, 0)}${small}`;
}

export function agoText(at: number, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  if (minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}시간 전`;
  return `${Math.floor(minutes / (24 * 60))}일 전`;
}

export function startOfDay(at: number): number {
  const date = new Date(at);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** 자정을 기준으로 센 날짜 차이. 서머타임에도 어긋나지 않게 반올림한다 */
export const daysUntil = (at: number, now = Date.now()) => Math.round((startOfDay(at) - startOfDay(now)) / DAY);

export function expiryText(expiresAt: number): string {
  const days = daysUntil(expiresAt);
  if (days < 0) return `${-days}일 지남`;
  return days === 0 ? '오늘까지' : `${days}일 남음`;
}

export const dateText = (at: number) => {
  const date = new Date(at);
  const year = date.getFullYear() === new Date().getFullYear() ? '' : `${date.getFullYear()}년 `;
  return `${year}${date.getMonth() + 1}월 ${date.getDate()}일`;
};

export function shippingText({ kind, fee, label }: Shipping): string {
  if (kind === 'free') return '무료배송';
  if (kind === 'fee') return `배송비 ${won(fee)}`;
  if (kind === 'conditional') return `조건부 무료 (${label})`;
  return '배송비 별도 확인';
}
