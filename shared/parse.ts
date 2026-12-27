import { matchItem } from './catalog';
import type { Basis, Deal, Quantity, Shipping, UnknownReason } from './types';

export const COUNT_UNIT = '개입|개|입|팩|봉지|봉|병|캔|포|박스|세트|통|구|알|페트|판|마리|장|줄|묶음|컵|스틱|티백|모|망|단|송이|t';
const MEASURE = new RegExp(
  `(총\\s*)?(\\d+(?:[.,]\\d+)?)\\s*(kg|㎏|킬로|g|그램|ml|㎖|리터|l|ℓ)(?![a-z])((?:\\s*,?\\s*(?:[x×*]\\s*)?\\(?\\d+\\s*(?:${COUNT_UNIT})\\)?|\\s*[x×*]\\s*\\d+)*)`,
  'gi',
);
const COUNT = new RegExp(`(\\d+)\\s*(${COUNT_UNIT})(?![a-z])`, 'gi');

export function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
}

const toNumber = (text: string) => Number(text.replace(/,/g, ''));

function multiplier(text: string): number {
  return [...text.matchAll(/\d+/g)].reduce((total, [n]) => total * Number(n), 1);
}

export function measureToQuantity(value: string, unit: string): Quantity {
  // "1,5kg"처럼 쉼표를 소수점으로 쓴 경우와 "1,000g"을 구분한다
  const amount = Number(/,\d{3}$/.test(value) ? value.replace(',', '') : value.replace(',', '.'));
  switch (unit.toLowerCase()) {
    case 'kg': case '㎏': case '킬로': return { basis: 'g', amount: amount * 1000 };
    case 'g': case '그램': return { basis: 'g', amount };
    case 'ml': case '㎖': return { basis: 'ml', amount };
    default: return { basis: 'ml', amount: amount * 1000 };
  }
}

/** 수량이 아닌 숫자를 지운 제목. 한우·한돈 등급(1+, 1++)과 함량, 도수를 뺀다. 계란 한 판은 30구다 */
export function quantitySource(text: string): string {
  const eggs = /계란|달걀|[특대왕]란|유정란/.test(text) && !/\d\s*구/.test(text) ? text.replace(/(\d+)\s*판/g, '30구 $1판') : text;
  return eggs.replace(/1\+{1,2}(?=\s*[가-힣])/g, ' ').replace(/(단백질|당류|카페인|나트륨|지방)\s*\d+(?:\.\d+)?\s*m?g/g, ' ').replace(/\d+(?:\.\d+)?\s*(?:%|퍼센트|도|호)/g, ' ');
}

export interface QuantityResult {
  quantity: Quantity | null;
  reason: UnknownReason | null;
}

/** 확신할 수 없는 표기는 추정하지 않고 이유와 함께 null을 돌려준다 */
export function parseQuantity(text: string): QuantityResult {
  const none = (reason: UnknownReason): QuantityResult => ({ quantity: null, reason });
  const source = quantitySource(text);

  if (/증정|사은품|\+\s*[가-힣a-z ]*\d+(?:\.\d+)?\s*(?:kg|g|ml|l)\b/i.test(source)) return none('bundle');
  if (/\d\s*(?:kg|g|ml|l)\s*[/,~]\s*\d+(?:\.\d+)?\s*(?:kg|g|ml|l)/i.test(source) || /\d\s*~\s*\d+\s*(?:kg|g|ml|l|구|개)/i.test(source)) return none('options');

  // "5+5팩+1팩 추가"는 행사인지 구성인지 알 수 없다
  if (new RegExp(`\\d\\s*(?:${COUNT_UNIT})?\\s*\\+\\s*\\d+\\s*(?:${COUNT_UNIT})?\\s*\\+\\s*\\d`).test(source)) return none('bundle');

  // 1+1, 2+1 행사. "1+등급"은 숫자가 이어지지 않아 걸리지 않는다
  const promo = source.match(/(?<![\d.])([1-9])\s*\+\s*([1-9])(?!\s*(?:등급|\d|kg|g|ml|l))/i);
  const promoScale = promo ? (Number(promo[1]) + Number(promo[2])) / Number(promo[1]) : 1;

  const measures = [...source.matchAll(MEASURE)];
  if (measures.length > 0) {
    const total = measures.find((m) => m[1]);
    if (total) {
      const q = measureToQuantity(total[2], total[3]);
      return { quantity: { ...q, amount: q.amount * promoScale }, reason: null };
    }
    if (measures.length > 1) return none('bundle');
    const [m] = measures;
    const rest = source.slice(0, m.index) + ' ' + source.slice(m.index + m[0].length);
    // "210g 총 60개"는 한 개 용량에 총 개수를 곱한다
    const whole = rest.match(new RegExp(`총\\s*(\\d+)\\s*(?:${COUNT_UNIT})`));
    const others = [...(whole ? rest.replace(whole[0], ' ') : rest).matchAll(COUNT)];
    // "10팩 150g"처럼 개수가 떨어져 있거나 "36개+24개 총 60개"처럼 개수가 여럿이면 어떻게 곱할지 알 수 없다
    if (others.length > 0 && (!m[4] || /\+\s*\d/.test(rest) || whole)) return none('options');
    if (whole && m[4] && multiplier(m[4]) !== Number(whole[1])) return none('options');
    if (whole && !m[4]) {
      const q = measureToQuantity(m[2], m[3]);
      return { quantity: { basis: q.basis, amount: q.amount * Number(whole[1]) * promoScale }, reason: null };
    }
    // "20개 20입"은 같은 개수를 두 번 적은 것인지 곱해야 하는지 알 수 없다
    const factors = (m[4] ?? '').match(/\d+/g) ?? [];
    if (new Set(factors).size < factors.length) return none('options');
    const q = measureToQuantity(m[2], m[3]);
    const amount = q.amount * multiplier(m[4] ?? '') * promoScale;
    return amount > 0 ? { quantity: { basis: q.basis, amount }, reason: null } : none('no-quantity');
  }

  const counts = [...source.matchAll(COUNT)];
  // "[3+1] (총 56포)"의 총 개수에는 행사분이 이미 들어 있다
  const whole = source.match(new RegExp(`총\\s*(\\d+)\\s*(?:${COUNT_UNIT})`));
  if (whole && Number(whole[1]) > 0) return { quantity: { basis: 'ea', amount: Number(whole[1]) }, reason: null };
  if (counts.length === 0) return none('no-quantity');
  if (counts.length > 2 || new Set(counts.map((m) => m[1])).size < counts.length || /택\s*\d/.test(source)) return none('options');
  // "짬뽕x10개 라면x8개"는 서로 다른 상품이고, "3종 각 1팩"은 전체 개수를 알 수 없다
  if (counts.length === 2 && /[가-힣]{2}/.test(source.slice(counts[0].index + counts[0][0].length, counts[1].index))) return none('bundle');
  if (/각\s*\d/.test(source)) return none('options');
  const amount = counts.reduce((n, m) => n * Number(m[1]), 1) * promoScale;
  return amount > 0 ? { quantity: { basis: 'ea', amount }, reason: null } : none('no-quantity');
}

export function parseShipping(text: string): Shipping {
  const label = text.replace(/\s+/g, ' ').trim();
  const free = /무료|무배|free/i.test(label);
  if (free && /멤|와우|로켓|클럽|우주|유니버스|회원|이상|만|\d/.test(label)) return { kind: 'conditional', fee: 0, label };
  if (free) return { kind: 'free', fee: 0, label };
  const fee = label.match(/(\d{1,3}(?:,\d{3})+|\d{4,5})/);
  if (fee) return { kind: 'fee', fee: toNumber(fee[1]), label };
  return { kind: 'unknown', fee: 0, label };
}

interface PriceBlock {
  price: number | null;
  isRange: boolean;
  shipping: Shipping;
  /** 제목에서 가격 부분을 뺀 나머지 */
  rest: string;
}

function parsePrice(text: string): PriceBlock {
  const unknown: Shipping = { kind: 'unknown', fee: 0, label: '' };
  const blocks = [...text.matchAll(/\(([^()]*)\)/g)].filter((m) => /\d{1,3}(?:,\d{3})+|\d{3,}\s*원|\d+\s*만\s*원?/.test(m[1]) && !/[$€¥]|달러|jpy|usd|엔/i.test(m[1]));
  // "곱도리탕 2팩(14,732원), 마라탕 2팩(14,453원)"처럼 상품마다 가격이 따로 있으면 어느 것이 이 상품 값인지 알 수 없다
  const priced = blocks.filter((m) => /^\s*(?:\d{1,3}(?:,\d{3})+|\d{4,})\s*원?\s*(?:\/.*)?$/.test(m[1]));
  if (priced.length > 1) return { price: null, isRange: false, shipping: unknown, rest: text };
  const block = blocks.at(-1);
  const source = block ? block[1] : text;
  const price = source.match(/(\d{1,3}(?:,\d{3})+|\d{3,})\s*원?\s*(~|부터)?/);
  // 괄호가 없으면 "9,900원"처럼 원이 붙은 값만 가격으로 본다
  const bare = block ? price : text.match(/(\d{1,3}(?:,\d{3})+|\d{3,})\s*원\s*(~|부터)?/);
  if (!bare || bare.index === undefined) return { price: null, isRange: false, shipping: unknown, rest: text };
  const after = source.slice(bare.index + bare[0].length).replace(/^[\s/,]+/, '');
  // 괄호 없이 "1팩 990원, 세트 19900원"처럼 가격이 여럿이면 어느 것이 이 상품 값인지 알 수 없다
  const several = !block && /(\d{1,3}(?:,\d{3})+|\d{3,})\s*원/.test(after);
  // 괄호 없는 제목에서는 배송을 말할 때만 뒤의 숫자를 배송비로 본다
  const shipping = after && (block || /무료|무배|배송|택배/.test(after)) ? parseShipping(after) : unknown;
  return {
    price: toNumber(bare[1]),
    isRange: Boolean(bare[2]) || /~\s*\d/.test(after) || several,
    shipping,
    rest: block ? text.slice(0, block.index) + text.slice((block.index ?? 0) + block[0].length) : text.slice(0, bare.index),
  };
}

const UNIT_SCALE: Record<Basis, number> = { g: 100, ml: 1000, ea: 1 };

export function computeUnitPrice(total: number, quantity: Quantity): number {
  return (total / quantity.amount) * UNIT_SCALE[quantity.basis];
}

export type ParsedTitle = Pick<
  Deal,
  'mall' | 'product' | 'itemKey' | 'itemName' | 'category' | 'price' | 'shipping' | 'quantity' | 'unitPrice' | 'unknownReason'
>;

/** "1.1만원"은 11,000원으로, "22900(개당715)"처럼 개당 가격 앞에 놓인 값은 22900원으로 읽는다. "1.1만원대"나 할인액은 그대로 둔다 */
function plainPrice(title: string): string {
  return title
    .replace(/(?<![\d.])(\d+\.\d)만\s?원(?!\s*(?:대|이상|할인|쿠폰|적립|부터|~))/g, (_, n: string) => `${Math.round(Number(n) * 10_000).toLocaleString('en-US')}원`)
    .replace(/(?<![\d,.])(\d{1,3}(?:,\d{3})+|\d{4,6})(?=\s*\(\s*개당\s*\d)/g, '$1원');
}

/** 식품이 아니거나 무엇인지 알 수 없으면 null */
export function parseTitle(rawTitle: string): ParsedTitle | null {
  const title = plainPrice(decodeEntities(rawTitle).replace(/\s+/g, ' ').trim());
  const mall = title.match(/^\[([^\]]+)\]/);
  const body = mall ? title.slice(mall[0].length).trim() : title;
  const { price, isRange, shipping, rest } = parsePrice(body);
  const product = rest.replace(/\s+/g, ' ').replace(/[\s/]+$/, '').trim();
  const item = matchItem(product);
  if (!item) return null;

  const parsed = parseQuantity(product);
  let reason: UnknownReason | null = parsed.reason;
  if (price === null || price <= 0) reason = 'no-price';
  else if (isRange) reason = 'price-range';
  const usable = reason === null && parsed.quantity !== null && price !== null;

  return {
    mall: mall ? mall[1].trim() : '기타',
    product,
    itemKey: item.key,
    itemName: item.name,
    category: item.category,
    price,
    shipping,
    quantity: parsed.quantity,
    unitPrice: usable ? computeUnitPrice(price! + shipping.fee, parsed.quantity!) : null,
    unknownReason: reason,
  };
}
