import { findItem, matchItem } from '../../../shared/catalog';
import { parseQuantity } from '../../../shared/parse';
import type { Product, RankedDeal } from '../../../shared/types';
import { defaultExpiry, type PantryView } from './forecast';
import { build, emptyDraft, type Draft } from './rule-add';

/** 추가 화면으로 넘길 초안. 주소에 담기에는 커서 메모리로 전달한다 */
let current: Draft | null = null;

export const setDraft = (draft: Draft) => {
  current = draft;
};
export const readDraft = (): Draft => current ?? emptyDraft();

export function draftFromDeal(deal: RankedDeal): Draft {
  const now = Date.now();
  const storage = findItem(deal.itemKey)?.storage ?? 'fridge';
  const quantity = deal.quantity ?? { basis: 'ea' as const, amount: 1 };
  return {
    source: 'rule',
    item: {
      name: deal.itemName, itemKey: deal.itemKey, category: deal.category, storage, basis: quantity.basis,
      amount: quantity.amount, initialAmount: quantity.amount, purchasedAt: now, expiresAt: defaultExpiry(deal.itemKey, storage, now),
      price: deal.price !== null ? deal.price + deal.shipping.fee : null, dealId: deal.id,
    },
  };
}

export function draftFromProduct({ title, price }: Product): Draft {
  const item = matchItem(title, { allowNonFood: true });
  const quantity = parseQuantity(title).quantity ?? { basis: 'ea' as const, amount: 1 };
  return { source: 'rule', item: build({ name: (item?.name ?? title).slice(0, 80), itemKey: item?.key ?? null, ...quantity, daysAgo: 0, price }) };
}

/** 다 먹은 품목을 같은 양으로 다시 산 경우 */
export function draftFromItem({ id: _id, urgency: _urgency, daysLeft: _daysLeft, ...data }: PantryView): Draft {
  const now = Date.now();
  return {
    source: 'rule',
    item: { ...data, amount: data.initialAmount, purchasedAt: now, expiresAt: defaultExpiry(data.itemKey, data.storage, now), dealId: null },
  };
}
