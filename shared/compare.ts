import { COUNT_UNIT, measureToQuantity, quantitySource } from './parse';
import type { Comparison, Deal, Quantity } from './types';

/**
 * 원산지별로 무게(또는 개수)당 가격을 비교하는 신선식품.
 * 나머지 공산품은 같은 상품끼리 1개 가격으로 비교한다.
 */
const FRESH = new Set([
  'pork-belly', 'pork-neck', 'pork-etc', 'ribs', 'beef', 'chicken-breast', 'chicken', 'duck', 'egg',
  'salmon', 'shrimp', 'squid', 'mackerel', 'shellfish', 'crab',
  'tangerine', 'apple', 'pear', 'banana', 'strawberry', 'grape', 'orange', 'kiwi', 'mango', 'blueberry', 'melon', 'peach', 'persimmon', 'tomato',
  'napa', 'radish', 'onion', 'potato', 'sweet-potato', 'carrot', 'garlic', 'green-onion', 'pepper', 'leafy', 'cucumber', 'mushroom', 'corn',
  'rice', 'brown-rice',
]);
export const isFresh = (itemKey: string) => FRESH.has(itemKey);

/** 원산지가 여러 곳이면 어느 쪽 가격인지 알 수 없다 */
export const MIXED_ORIGIN = '여러 원산지';

/** 국내 산지. 이 이름이 있으면 국내산으로 본다 */
const PLACES =
  '제주|서해|동해|강원|경기|경북|경남|전북|전남|충북|충남|해남|영암|나주|청송|성주|의성|무안|창녕|횡성|평창|홍천|철원|이천|여주|김포|강화|당진|서산|태안|논산|담양|상주|문경|충주|영주|안동|거창|산청|하동|고흥|신안|진도|완도|통영|여수|남해|영덕|울진|포항|기장|속초|강릉|양양|고성|정선|영월|대관령|보성|장흥|부안|고창|김제|익산|정읍|순창|함평|영광|화순|곡성|구례|광양|밀양|청도|영천|경산|김천|예천|봉화|단양|제천|괴산|음성|진천|보은|옥천|영동|금산|공주|부여|청양|홍성|예산|보령|서천|아산|천안';
const COUNTRIES =
  '미국|호주|캐나다|칠레|노르웨이|뉴질랜드|멕시코|스페인|브라질|덴마크|네덜란드|독일|프랑스|아르헨티나|베트남|태국|중국|러시아|페루|에콰도르|필리핀|대만|일본|아일랜드|영국|이탈리아|인도네시아|남아공|우루과이|파라과이|헝가리|폴란드|오스트리아|벨기에|캄보디아|미얀마|파키스탄|터키|튀르키예|이스라엘|모로코|아이슬란드|스코틀랜드';

/** 제목에 적힌 원산지. 적혀 있지 않으면 null이며 추정하지 않는다 */
export function parseOrigin(text: string): string | null {
  const found = new Set<string>();
  if (/한우/.test(text)) found.add('한우');
  if (new RegExp(`국내산|국산|국내|한돈|${PLACES}`).test(text)) found.add('국내산');
  for (const m of text.matchAll(new RegExp(`(${COUNTRIES})(?:산)?`, 'g'))) found.add(`${m[1]}산`);
  if (found.size === 0 && /수입/.test(text)) found.add('수입산');
  // 한우는 국내산이므로 "국내산 한우"는 한우다
  if (found.has('한우') && found.size === 2 && found.has('국내산')) return '한우';
  if (found.size > 1) return MIXED_ORIGIN;
  return [...found][0] ?? null;
}

/**
 * 고기는 부위, 생선과 해산물은 종류가 다르면 값이 크게 달라 따로 비교한다.
 * 앞에 있는 것이 먼저 맞는다 (예: "닭다리살"은 "닭다리"보다 먼저)
 */
const KINDS: Record<string, [label: string, pattern: RegExp][]> = {
  beef: [
    ['채끝', /채끝|스트립/], ['안심', /안심(?!한우)|텐더로인/], ['등심', /등심|립아이/], ['부채살', /부채살/], ['차돌박이', /차돌/],
    ['우삼겹', /우삼겹/], ['양지·국거리', /양지|국거리/], ['사태', /사태|아롱/], ['갈비살', /갈비살/], ['살치살', /살치/],
    ['토시살', /토시/], ['치마살', /치마살/], ['업진살', /업진/], ['척아이롤', /척아이롤|척롤/], ['불고기', /불고기/],
    ['장조림·우둔', /장조림|홍두깨|우둔/], ['다짐육', /다짐육|간\s?고기|민찌/],
  ],
  // 돼지고기 세 품목은 한 목록을 함께 써서 "목살 … 삼겹살"처럼 부위가 섞인 제목을 가려낸다
  pork: [
    ['대패삼겹', /대패/], ['오겹살', /오겹/], ['삼겹살', /삼겹/], ['목살', /목살|목심/], ['항정살', /항정/], ['가브리살', /가브리/], ['갈매기살', /갈매기/], ['앞다리', /앞다리|전지/], ['뒷다리', /뒷다리|후지/],
    ['돼지 안심', /안심/], ['돼지 등심', /등심/], ['다짐육', /다짐육|간\s?고기|민찌/], ['제육', /제육/], ['수육용', /수육/],
  ],
  ribs: [
    ['LA갈비', /la\s?갈비/i], ['등갈비', /등갈비/], ['쪽갈비', /쪽갈비/], ['찜갈비', /찜갈비/], ['소갈비살', /갈비살/],
    ['소갈비', /소갈비|한우\s?갈비/], ['돼지갈비', /돼지갈비|한돈\s?갈비/],
  ],
  chicken: [
    ['닭다리살', /다리살|닭정육/], ['닭다리', /닭다리|북채/], ['닭날개', /날개|윙|닭봉/], ['닭갈비', /닭갈비/],
    ['볶음탕용', /볶음탕|도리탕/], ['통닭', /생닭|통닭|백숙|삼계/],
  ],
  'chicken-breast': [['닭안심', /안심/], ['닭가슴살', /가슴살/]],
  duck: [['훈제오리', /훈제/], ['생오리', /생오리|오리\s?슬라이스|오리\s?주물럭/]],
  tangerine: [['한라봉', /한라봉/], ['천혜향', /천혜향/], ['레드향', /레드향/], ['황금향', /황금향/], ['감귤', /감귤|노지|하우스|타이벡|조생|귤/]],
  squid: [['쭈꾸미', /[쭈주]꾸미/], ['낙지', /낙지/], ['문어', /문어/], ['한치', /한치/], ['오징어', /오징어/]],
  mackerel: [
    ['고등어', /고등어/], ['갈치', /갈치/], ['삼치', /삼치/], ['가자미', /가자미/], ['임연수', /임연수/],
    ['굴비·조기', /굴비|조기/], ['명태·동태', /동태|명태|코다리|황태/], ['장어', /장어/],
  ],
  shellfish: [['전복', /전복/], ['굴', /석화|굴(?![가-힣])/], ['바지락', /바지락/], ['홍합', /홍합/], ['가리비', /가리비/], ['꼬막', /꼬막/]],
  crab: [['킹크랩', /킹크랩/], ['대게', /대게/], ['홍게', /홍게/], ['꽃게', /꽃게/], ['랍스터', /랍스터/], ['간장게장', /게장/]],
};

/** 부위나 종류. 하나도 없으면 null, 서로 다른 것이 둘 이상이면 MIXED */
export function parseKind(itemKey: string, text: string): string | null {
  const found = new Set<string>();
  let rest = text.toLowerCase();
  for (const [label, pattern] of kindsOf(itemKey) ?? []) {
    const global = new RegExp(pattern.source, `${pattern.flags.replace('g', '')}g`);
    if (!global.test(rest)) continue;
    found.add(label);
    // "닭다리살"이 "닭다리"로 한 번 더 잡히지 않게 맞은 말은 지운다
    rest = rest.replace(global, ' ');
  }
  if (found.size > 1) return MIXED;
  return [...found][0] ?? null;
}
const MIXED = '여러 부위';
const PORK = new Set(['pork-belly', 'pork-neck', 'pork-etc']);
const kindsOf = (itemKey: string) => KINDS[PORK.has(itemKey) ? 'pork' : itemKey];
const SPECIES = new Set(['tangerine', 'squid', 'mackerel', 'shellfish', 'crab']);
/** 양념한 고기는 생고기와 따로 비교한다 */
const marinated = (text: string) => /양념|주물럭|고추장|간장\s?[가-힣]*구이|소스\s?포함/.test(text);

const SIZE = /(?<!총\s*)(\d+(?:[.,]\d+)?)\s*(kg|㎏|킬로|g|그램|ml|㎖|리터|l|ℓ)(?![a-z])/gi;
const ANY_MEASURE = /(\d+(?:[.,]\d+)?)\s*(kg|㎏|킬로|g|그램|ml|㎖|리터|l|ℓ)(?![a-z])/gi;
const ANY_COUNT = new RegExp(`\\d+\\s*(?:${COUNT_UNIT})(?![a-z])`, 'gi');

const trim = (n: number) => String(Math.round(n * 100) / 100);
export function sizeText({ basis, amount }: Quantity): string {
  if (basis === 'g') return amount >= 1000 ? `${trim(amount / 1000)}kg` : `${trim(amount)}g`;
  if (basis === 'ml') return amount >= 1000 ? `${trim(amount / 1000)}L` : `${trim(amount)}ml`;
  return `${trim(amount)}개`;
}

/** 공산품 한 개의 용량과 개수. 한 개 용량이 여러 개 적혀 있거나 나누어떨어지지 않으면 null */
export function parsePieces(product: string, quantity: Quantity): { count: number; size: Quantity | null } | null {
  const source = quantitySource(product);
  const sizes = new Map<string, Quantity>();
  for (const m of source.matchAll(SIZE)) {
    const q = measureToQuantity(m[1], m[2]);
    sizes.set(`${q.basis}${q.amount}`, q);
  }
  if (sizes.size > 1) return null;
  const [size = null] = sizes.values();
  if (quantity.basis === 'ea') return quantity.amount >= 1 ? { count: quantity.amount, size } : null;
  if (!size || size.basis !== quantity.basis) return null;
  const count = quantity.amount / size.amount;
  if (count < 1 || Math.abs(count - Math.round(count)) > 0.01) return null;
  return { count: Math.round(count), size };
}

/** 같은 상품인지 가릴 때 빼는 말. 판매 조건이지 상품이 아니다 */
const NOISE =
  /무료배송|무배|특가|최저가|역대가|역대급|할인|쿠폰|적립|카드|행사|핫딜|증정|사은품|신상품|신상|대용량|정품|당일발송|오늘출발|오늘|단독|한정|타임딜|유라벨|무라벨|랜덤|선택|택\d*|개당|봉당|네이버멤버십|멤버십|네멤|와우|로켓배송|외(?=\s|$)/g;

/** 상품명에서 용량, 개수, 판매 조건을 뺀 낱말. 순서가 달라도 같은 상품으로 본다 */
export function productWords(product: string): string[] {
  const cleaned = quantitySource(product)
    .toLowerCase()
    .replace(/\([^()]*\)|\[[^\]]*\]/g, ' ')
    .replace(/[x×*]\s*(?=\d)/g, ' ')
    .replace(ANY_MEASURE, ' ')
    .replace(ANY_COUNT, ' ')
    .replace(/\d+\s*\+\s*\d+|\d[\d,]*\s*원|\d+\s*(?:인분|ea)|총(?=\s|\d|$)|각(?=\s*\d)/g, ' ')
    .replace(NOISE, ' ');
  const words = cleaned.split(/[^가-힣a-z0-9]+/).filter((w) => w && !/^\d+$/.test(w) && !/^(?:x|ea|t)$/.test(w));
  return [...new Set(words)];
}

/** 가격을 비교할 기준. 확신할 수 없으면 null이며 그때는 비교하지 않는다 */
export function comparisonOf(deal: Pick<Deal, 'product' | 'itemKey' | 'itemName' | 'price' | 'shipping' | 'quantity' | 'unitPrice'>): Comparison | null {
  const { product, itemKey, itemName, price, shipping, quantity, unitPrice } = deal;
  if (price === null || !quantity || unitPrice === null) return null;

  if (isFresh(itemKey)) {
    const origin = parseOrigin(product);
    if (origin === MIXED_ORIGIN) return null;
    // 부위·종류를 나누는 품목이면 부위가 여럿인 상품은 비교하지 않는다
    const kinds = kindsOf(itemKey);
    const kind = kinds ? parseKind(itemKey, product) : null;
    if (kind === MIXED) return null;
    const sauce = kinds && !SPECIES.has(itemKey) && marinated(product) ? ' 양념' : '';
    const name = kinds ? (kind ?? `${itemName}(${SPECIES.has(itemKey) ? '종류' : '부위'} 미표기)`) : itemName;
    const label = `${origin ?? '원산지 미표기'} ${name}${sauce}`;
    return {
      kind: 'origin', key: `o|${itemKey}|${origin ?? '-'}|${kind ?? '-'}|${sauce ? 'sauce' : '-'}|${quantity.basis}`,
      label, basis: quantity.basis, price: unitPrice, size: null,
    };
  }

  // "3종", "8종"처럼 서로 다른 상품을 묶은 세트는 한 개 가격이 같은 상품의 가격이 아니다
  if (/(?<!\d)(?:[2-9]|\d{2,})\s*종/.test(product)) return null;
  const pieces = parsePieces(product, quantity);
  const words = productWords(product);
  if (!pieces || words.length === 0) return null;
  const size = pieces.size ? sizeText(pieces.size) : null;
  return {
    kind: 'piece',
    key: `p|${itemKey}|${[...words].sort().join(' ')}|${size ?? '-'}`,
    label: [...words, size].filter(Boolean).join(' '),
    basis: 'ea',
    price: (price + shipping.fee) / pieces.count,
    size,
  };
}
