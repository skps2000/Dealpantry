import { isFresh, MIXED_ORIGIN } from '../../../shared/compare';
import type { Basis, Category, Comparison, RankedDeal } from '../../../shared/types';
import { won } from '../../lib/format';

export const CATEGORY_EMOJI: Record<Category, string> = { meat: '🥩', seafood: '🦐', fruit: '🍎', vegetable: '🥬', grain: '🌾', meal: '🍱', drink: '🥤', snack: '🍪' };

const COMPARE_UNIT: Record<Basis, string> = { g: '100g당', ml: '1L당', ea: '1개당' };

/** 공산품은 "개당 598원 · 120g", 신선식품은 "100g당 1,580원" */
export function compareText(c: Comparison) {
  return c.kind === 'piece' ? `개당 ${won(c.price)}${c.size ? ` · ${c.size}` : ''}` : `${COMPARE_UNIT[c.basis]} ${won(c.price)}`;
}

export type History =
  | { kind: 'none'; text: string }
  | { kind: 'best'; text: string; sub: string }
  | { kind: 'above'; text: string; more: string; sub: string };

/** 같은 상품(공산품) 또는 같은 원산지·품목·부위(신선식품)의 지난 최저가와 지금 가격. 비교할 수 없으면 이유를 그대로 알린다 */
export function historyOf(deal: Pick<RankedDeal, 'comparison' | 'history' | 'price' | 'itemKey' | 'origin'>): History {
  const { comparison: c, history: h } = deal;
  if (!c) {
    const text = deal.price === null
      ? '가격을 몰라 비교 불가'
      : isFresh(deal.itemKey)
        ? deal.origin === MIXED_ORIGIN ? '원산지가 여러 곳이라 비교 불가' : '용량을 몰라 비교 불가'
        : '구성이 섞이거나 개수를 몰라 비교 불가';
    return { kind: 'none', text };
  }
  const scope = c.kind === 'piece' ? '같은 상품' : c.label;
  if (!h || h.count < 2) return { kind: 'none', text: `${scope} 가격 기록 모으는 중` };
  if (c.price <= h.low) return { kind: 'best', text: '역대 최저가', sub: `${scope} 기록 ${h.count}건 중` };
  const more = Math.round((c.price / h.low - 1) * 100);
  const low = c.kind === 'piece' ? `개당 ${won(h.low)}` : `${COMPARE_UNIT[c.basis]} ${won(h.low)}`;
  return { kind: 'above', text: `${scope} 역대 최저 ${low}`, more: more > 0 ? `+${more}%` : '최저가 수준', sub: `기록 ${h.count}건` };
}
