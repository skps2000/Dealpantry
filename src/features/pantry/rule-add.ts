import { findItem, matchItem } from '../../../shared/catalog';
import { parseQuantity } from '../../../shared/parse';
import type { Basis, Category, PantryItem, Storage } from '../../../shared/types';
import { DAY, startOfDay } from '../../lib/format';
import { defaultExpiry } from './forecast';

export interface Draft {
  item: PantryItem;
  source: 'rule' | 'manual';
}

export function build(fields: {
  name: string; itemKey: string | null; category?: Category; storage?: Storage | null;
  basis: Basis; amount: number; daysAgo: number; price: number | null;
}): PantryItem {
  const catalog = findItem(fields.itemKey);
  const storage = fields.storage ?? catalog?.storage ?? 'fridge';
  const purchasedAt = fields.daysAgo === 0 ? Date.now() : startOfDay(Date.now()) - fields.daysAgo * DAY;
  return {
    name: fields.name, itemKey: fields.itemKey, category: catalog?.category ?? fields.category ?? 'meal', storage,
    basis: fields.basis, amount: fields.amount, initialAmount: fields.amount, purchasedAt,
    expiresAt: defaultExpiry(fields.itemKey, storage, purchasedAt), price: fields.price, dealId: null,
  };
}

export const emptyDraft = (name = ''): Draft => {
  const item = matchItem(name, { allowNonFood: true });
  return { source: 'manual', item: build({ name: name.slice(0, 80), itemKey: item?.key ?? null, basis: 'ea', amount: 1, daysAgo: 0, price: null }) };
};

const DAY_WORDS: [RegExp, number][] = [[/그저께|그제|엊그제/, 2], [/어제/, 1], [/오늘|방금/, 0]];

const COUNTERS = '개|판|봉지|봉|병|팩|캔|통|단|모|망|마리|박스|포대|포|송이|묶음|줄|장';
const NUMBER_WORDS: Record<string, number> = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
const NUMBER_WORD = new RegExp(`(?<![가-힣])(${Object.keys(NUMBER_WORDS).join('|')})\\s*(${COUNTERS})(?![가-힣])`, 'g');
/** "9천원", "1만2천원", "2만 5천원", "5만원", "15,800원" */
const MONEY = /(?:(\d+(?:\.\d+)?)\s*만)?\s*(?:(\d+)\s*천)?\s*(\d{1,3}(?:,\d{3})+|\d+)?\s*원/;

function parseMoney(text: string): { price: number | null; rest: string } {
  const m = text.match(MONEY);
  if (!m || (!m[1] && !m[2] && !m[3])) return { price: null, rest: text };
  const price = Math.round(Number(m[1] ?? 0) * 10_000) + Number(m[2] ?? 0) * 1000 + Number((m[3] ?? '0').replace(/,/g, ''));
  return { price: price > 0 ? price : null, rest: text.replace(m[0], ' ') };
}

function parseByRule(text: string): Draft | null {
  const { price, rest } = parseMoney(text);
  const ago = text.match(/(\d+)\s*일\s*전/);
  const clean = rest
    .replace(/\d+\s*일\s*전/g, ' ')
    .replace(NUMBER_WORD, (_, word: string, unit: string) => `${NUMBER_WORDS[word]}${unit}`);
  const item = matchItem(clean, { allowNonFood: true });
  const { quantity } = parseQuantity(clean);
  if (!item || !quantity) return null;
  const name = item.keywords.filter((k) => clean.includes(k)).sort((a, b) => b.length - a.length)[0] ?? item.name;
  return {
    source: 'rule',
    item: build({
      name, itemKey: item.key, basis: quantity.basis, amount: quantity.amount,
      storage: /냉동/.test(text) ? 'freezer' : /냉장/.test(text) ? 'fridge' : /실온|상온/.test(text) ? 'room' : null,
      daysAgo: ago ? Math.min(365, Number(ago[1])) : (DAY_WORDS.find(([word]) => word.test(text))?.[1] ?? 0),
      price,
    }),
  };
}

/** 항상 확인 화면에 채울 값을 돌려준다. 이해하지 못하면 이름만 채운다 */
export function readSentence(text: string): Draft {
  const draft = parseByRule(text);
  if (draft) return draft;
  const name = text.replace(/어제|오늘|그저께|그제|샀어요?|샀음|구매|구입/g, ' ').replace(/\s+/g, ' ').trim();
  return emptyDraft(name || text.trim());
}
