import type { PantryEventType, PantryItem } from '../../../shared/types';
import { commit, newId, type Pantry } from '../../lib/store';

const toData = ({ id: _id, ...data }: Pantry): PantryItem => data;

function event(item: Pantry, type: PantryEventType, amount: number, at = Date.now()) {
  const value = item.price !== null && item.initialAmount > 0 ? (item.price * amount) / item.initialAmount : null;
  const { itemKey, name, basis } = item;
  return { id: newId(), kind: 'event' as const, data: { type, pantryId: item.id, itemKey, name, basis, amount, value, at } };
}

export function addItem(data: PantryItem) {
  const item: Pantry = { ...data, id: newId() };
  return commit([{ id: item.id, kind: 'pantry', data }, event(item, 'purchase', data.initialAmount, data.purchasedAt)]);
}

function take(item: Pantry, type: 'consume' | 'discard', amount: number) {
  const used = Math.min(item.amount, amount);
  const left = item.amount - used;
  return commit([
    // 나눗셈 오차로 0.0001개가 남는 일을 막는다
    { id: item.id, kind: 'pantry', data: { ...toData(item), amount: left < 0.01 ? 0 : left } },
    event(item, type, used),
  ]);
}

export const consume = (item: Pantry, amount: number) => take(item, 'consume', amount);
export const discard = (item: Pantry) => take(item, 'discard', item.amount);

/** 잘못 넣은 품목을 기록 없이 지운다 */
export const removeItem = (item: Pantry) => commit([{ id: item.id, kind: 'pantry', data: toData(item), deleted: true }]);
export const updateItem = (item: Pantry, patch: Partial<PantryItem>) =>
  commit([{ id: item.id, kind: 'pantry', data: { ...toData(item), ...patch } }]);
