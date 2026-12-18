import { findItem } from '../../../shared/catalog';
import type { Basis, Storage } from '../../../shared/types';
import { DAY, daysUntil, startOfDay } from '../../lib/format';
import type { LoggedEvent, Pantry, Snapshot } from '../../lib/store';

const WINDOW = 90 * DAY;
export const LOW_DAYS = 5;
export const EXPIRING_DAYS = 3;
const FINISHED_DAYS = 14;

export function defaultExpiry(itemKey: string | null, storage: Storage, purchasedAt: number): number | null {
  const days = findItem(itemKey)?.shelfLife[storage];
  return days ? startOfDay(purchasedAt) + days * DAY : null;
}

/** 하루 소비량. 기록이 충분하면 내 속도, 아니면 품목별 기본값 */
export function dailyUse(itemKey: string | null, basis: Basis, events: LoggedEvent[], now = Date.now()) {
  const mine = events.filter((e) => e.type === 'consume' && e.itemKey === itemKey && e.basis === basis && now - e.at < WINDOW);
  const fallback = findItem(itemKey)?.daily[basis] ?? null;
  if (itemKey && mine.length >= 3) {
    const days = (now - mine[0].at) / DAY;
    if (days >= 3) return { rate: mine.reduce((sum, e) => sum + e.amount, 0) / days, learned: true };
  }
  return fallback ? { rate: fallback, learned: false } : null;
}

export function portionOf(item: Pick<Pantry, 'itemKey' | 'basis' | 'initialAmount'>): number {
  return findItem(item.itemKey)?.portion[item.basis] ?? (item.basis === 'ea' ? 1 : Math.max(1, Math.round(item.initialAmount / 5)));
}

export type Urgency = 'expiring' | 'low' | 'enough' | 'finished';
export interface PantryView extends Pantry {
  urgency: Urgency;
  /** 지금 속도로 며칠 더 먹을 수 있는지 */
  daysLeft: number | null;
}

export function viewPantry({ pantry, events }: Snapshot, now = Date.now()): PantryView[] {
  const lastEvent = new Map(events.map((e) => [e.pantryId, e.at]));
  return pantry.flatMap((item): PantryView[] => {
    if (item.amount <= 0) {
      const finishedAt = lastEvent.get(item.id) ?? item.purchasedAt;
      return now - finishedAt < FINISHED_DAYS * DAY ? [{ ...item, urgency: 'finished', daysLeft: 0 }] : [];
    }
    const use = dailyUse(item.itemKey, item.basis, events, now);
    const daysLeft = use ? Math.max(1, Math.round(item.amount / use.rate)) : null;
    const expiring = item.expiresAt !== null && daysUntil(item.expiresAt, now) <= EXPIRING_DAYS;
    return [{ ...item, daysLeft, urgency: expiring ? 'expiring' : daysLeft !== null && daysLeft <= LOW_DAYS ? 'low' : 'enough' }];
  });
}

/** 같은 품목을 모두 합쳐도 곧 떨어지는 것만 고른다 */
export function runningLowKeys(views: PantryView[]): Set<string> {
  const groups = new Map<string, PantryView[]>();
  for (const v of views) if (v.itemKey) groups.set(v.itemKey, [...(groups.get(v.itemKey) ?? []), v]);
  return new Set(
    [...groups].filter(([, list]) => {
      const remaining = list.filter((v) => v.urgency !== 'finished');
      if (remaining.some((v) => v.daysLeft === null)) return false;
      return remaining.reduce((sum, v) => sum + (v.daysLeft ?? 0), 0) <= LOW_DAYS;
    }).map(([key]) => key),
  );
}
