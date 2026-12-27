// 앱 화면을 옮긴 웹 시안. 분류와 가격 비교는 앱 코드를 그대로 쓴다
import { isFresh, MIXED_ORIGIN } from '../shared/compare';
import { linkOf, momentumText, NEW_MS, reactionText, pricePosition, trendPoints } from '../shared/insight';
import { mallName, mallOrder } from '../shared/mall';
import { CATEGORIES, CATEGORY_LABEL, matchItem } from '../shared/catalog';
import { MIN_STATS_COUNT, type Basis, type Category, type Comparison, SOURCE_LABEL, SOURCE_NOTE, type DealsResponse, type LatestResponse, type RankedDeal } from '../shared/types';
import { agoText, DAY, shippingText, won } from '../src/lib/format';

type Tab = 'deals' | 'saved' | 'me';
/** 담은 상품. 딜이 목록에서 내려가도 보이도록 그때 모습을 함께 저장한다 */
type Saved = { key: string; url: string | null; title: string; item: string; mall: string; price: number | null; category: Category | null; at: number };

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const esc = (value: unknown) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const safeUrl = (url: string) => (/^https:\/\//.test(url) ? esc(url) : '#');

const EXAMPLES = [
  { mall: '예시몰', title: '제주 노지 감귤 5kg', price: 12900 },
  { mall: '예시몰', title: '한돈 삼겹살 구이용 1kg', price: 15900 },
  { mall: '예시몰', title: '무항생제 계란 30구', price: 8900 },
  { mall: '예시몰', title: '햇반 210g 24개', price: 21900 },
];

let tab: Tab = 'deals';
let data: DealsResponse | null = null;
/** 보는 중에 새 딜이 들어온 목록. 누르면 data가 된다 */
let pending: DealsResponse | null = null;
/** 방금 넣은 딜. 한 번만 강조한다 */
let arrived = new Set<string>();
const POLL_MS = 60 * 1000;
/** 게시판마다 15분에 한 번 모은다. 이보다 오래 멈췄으면 살아 있는 표시를 하지 않는다 */
const LIVE_MS = 20 * 60 * 1000;
let failed = false;
let category: Category | 'all' = 'all';
let sort: 'popular' | 'recent' = 'recent';
let mall = 'all';
const SAVED_KEY = 'dealpantry.saved';
let saved: Saved[] = (() => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]');
    return Array.isArray(value) ? (value as Saved[]).filter((v) => v && typeof v.key === 'string' && typeof v.title === 'string') : [];
  } catch {
    return [];
  }
})();
function storeSaved() {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(saved));
  } catch (e) {
    console.info('담은 상품 저장 실패', e);
    toast('이 브라우저에서는 담은 상품을 저장할 수 없어요');
  }
}
let timer = 0;
function toast(message: string, undo?: () => void) {
  clearTimeout(timer);
  $('#toast').innerHTML = `<div><span>${esc(message)}</span>${undo ? '<button type="button">실행 취소</button>' : ''}</div>`;
  if (undo) $('#toast button').onclick = () => { undo(); $('#toast').innerHTML = ''; render(); };
  timer = window.setTimeout(() => ($('#toast').innerHTML = ''), undo ? 7000 : 2500);
}

// 선으로 그린 작은 아이콘. 글자 옆에서 뜻을 먼저 알아보게 한다
const PATHS = {
  truck: 'M3 6.5h11v9H3zM14 9.5h3.6l3.4 3.4v2.6h-7M7 18.5a1.7 1.7 0 1 0 0-.01M17.5 18.5a1.7 1.7 0 1 0 0-.01',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2',
  link: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  store: 'M4 9.5 5.5 4h13L20 9.5M4 9.5h16M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0M5.5 12v8h13v-8M10 20v-4.5h4V20',
  down: 'M4 7l6 6 4-4 6 6M20 10v5h-5',
  up: 'M4 17l6-6 4 4 6-6M20 14V9h-5',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5v1.5A3 3 0 0 0 8 10.4M16 6h3.5v1.5a3 3 0 0 1-3.5 2.9M12 13v4M8.5 20h7M10 17h4',
  chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6',
  flame: 'M12 21c3.9 0 6.5-2.6 6.5-6.2 0-3.4-2.4-5.4-3.6-8.3-.4 1.9-1.4 3-2.6 3.6C12.6 7 11.4 4.6 9 3c.3 3.4-3.5 5.6-3.5 11.8C5.5 18.4 8.1 21 12 21Z',
  star: 'm12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z',
  plus: 'M12 5v14M5 12h14',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6Z',
  arrow: 'M12 20V4M5 11l7-7 7 7',
  bookmark: 'M6.5 3.5h11v17l-5.5-4-5.5 4z',
} as const;
const icon = (name: keyof typeof PATHS, label = '') =>
  `<svg class="ic" viewBox="0 0 24 24"${label ? ` role="img" aria-label="${label}"` : ' aria-hidden="true"'}><path d="${PATHS[name]}"/></svg>`;

const CATEGORY_EMOJI: Record<Category, string> = { meat: '🥩', seafood: '🦐', fruit: '🍎', vegetable: '🥬', grain: '🌾', meal: '🍱', drink: '🥤', snack: '🍪' };
const source = (deal: RankedDeal) => `<span class="src">${icon('link')}${SOURCE_LABEL[deal.source] ?? '커뮤니티'}</span>`;

function saving({ comparison, history }: RankedDeal) {
  if (!comparison || !history || history.count < MIN_STATS_COUNT || comparison.price > history.p25) return null;
  return Math.round((1 - comparison.price / history.median) * 100) || null;
}

const COMPARE_UNIT: Record<Basis, string> = { g: '100g당', ml: '1L당', ea: '1개당' };
/** 공산품은 "개당 598원 · 120g", 신선식품은 "100g당 1,580원" */
function compareText(c: Comparison) {
  return c.kind === 'piece' ? `개당 ${won(c.price)}${c.size ? ` · ${esc(c.size)}` : ''}` : `${COMPARE_UNIT[c.basis]} ${won(c.price)}`;
}

/** 비교할 수 없는 이유. 추정하지 않고 그대로 알린다 */
function why(deal: RankedDeal) {
  if (deal.price === null) return '가격을 몰라 비교 불가';
  if (isFresh(deal.itemKey)) return deal.origin === MIXED_ORIGIN ? '원산지가 여러 곳이라 비교 불가' : '용량을 몰라 비교 불가';
  return '구성이 섞이거나 개수를 몰라 비교 불가';
}

/** 같은 상품(공산품) 또는 같은 원산지·품목(신선식품)의 지난 최저가와 지금 가격 */
function history(deal: RankedDeal) {
  const { comparison: c, history: h } = deal;
  if (!c) return `<span class="hist muted">${icon('chart')}${why(deal)}</span>`;
  const scope = c.kind === 'piece' ? '같은 상품' : esc(c.label);
  if (!h || h.count < 2) return `<span class="hist muted">${icon('chart')}${scope} 가격 기록 모으는 중</span>`;
  const low = c.kind === 'piece' ? `개당 ${won(h.low)}` : `${COMPARE_UNIT[c.basis]} ${won(h.low)}`;
  if (c.price <= h.low) return `<span class="hist best">${icon('trophy')}<b>역대 최저가</b><span class="sub">${scope} 기록 ${h.count}건 중</span></span>`;
  const more = Math.round((c.price / h.low - 1) * 100);
  return `<span class="hist">${icon('up')}<span>${scope} 역대 최저 ${low}</span><b>${more > 0 ? `+${more}%` : '최저가 수준'}</b><span class="sub">기록 ${h.count}건</span></span>`;
}

/** 제목 위 배지: 무엇(생수, 삼겹살)과 어디서(네이버쇼핑, 쿠팡) */
const badges = (item: string, where: string) =>
  `<span class="badges"><span class="badge">${esc(item)}</span><span class="badge mall">${esc(where)}</span></span>`;

const isSaved = (key: string) => saved.some((s) => s.key === key);
/** bare는 목록 행용: 글자 없이 아이콘만 (터치 영역 44px 유지) */
const saveButton = (key: string, title: string, bare = false) => {
  const on = isSaved(key);
  return `<button type="button" class="save${bare ? ' bare' : ''}" data-save="${esc(key)}" aria-pressed="${on}" aria-label="${esc(title)} ${on ? '담기 취소' : '담기'}">${icon('bookmark')}${bare ? '' : `<span>${on ? '담음' : '담기'}</span>`}</button>`;
};

/** 목록 행 가격 옆 칩. 비교할 기록이 없으면 비운다. 빨강은 "평소보다 쌈"에만 쓴다 */
function chips(deal: RankedDeal, percent: number | null) {
  const { comparison: c, history: h } = deal;
  let out = '';
  if (c && h && h.count >= 2) {
    if (c.price <= h.low) out += `<span class="chip best">${icon('trophy')}역대 최저가</span>`;
    else {
      const more = Math.round((c.price / h.low - 1) * 100);
      out += `<span class="chip">${icon('up')}${more > 0 ? `역대가 +${more}%` : '역대 최저가 수준'}</span>`;
    }
  }
  if (percent) out += `<span class="chip red">${icon('down')}평소보다 ${percent}%↓</span>`;
  return out;
}

/** 지난 최저가와 최고가 사이의 지금 위치, 그리고 기록이 사흘치 이상이면 날짜별 최저가 추이 */
function priceTrend(deal: RankedDeal) {
  const position = pricePosition(deal);
  if (!position) return '';
  const points = trendPoints(deal, 48, 16);
  const last = points?.[points.length - 1];
  return `<span class="trend"><span class="sr">지난 가격</span><span>최저 ${won(position.low)}</span>
    <span class="track" aria-hidden="true"><i style="left:${position.median * 100}%"></i><b style="left:${position.now * 100}%"></b></span><span>최고 ${won(position.high)}</span>
    ${points && last ? `<svg viewBox="-3 -3 54 22" aria-hidden="true"><polyline points="${points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}"/><circle cx="${last.x}" cy="${last.y}" r="2.5"/></svg>` : ''}</span>`;
}

/** 실제로 잰 사이에 늘어난 조회·댓글 수 */
function momentum(deal: RankedDeal) {
  const text = momentumText(deal.momentum);
  return text ? `<span class="chip move">${icon('eye')}${text}</span>` : '';
}

const reaction = (deal: RankedDeal) => {
  const text = reactionText(deal);
  return text ? `<span class="sub">${text}</span>` : '';
};

/** 시간이 흐르면 글자만 고칠 수 있게 시각을 함께 둔다 */
const ago = (at: number, suffix = '') => `<span data-ago="${at}" data-suffix="${suffix}">${agoText(at)}${suffix}</span>`;

/** 압축 행의 첫 줄: 배지와 시간 */
const topLine = (item: string, where: string, time: string, isNew = false) => `<span class="top">${badges(item, where)}${isNew ? '<span class="new">NEW</span>' : ''}<span class="sub ago">${time}</span></span>`;

function dealRow(deal: RankedDeal, index: number) {
  const percent = saving(deal);
  const unit = deal.comparison ? compareText(deal.comparison) : '';
  // 무료배송과 "별도 확인"은 줄을 늘릴 만한 정보가 아니라 행에서 뺀다
  const ship = deal.shipping.kind === 'fee' || deal.shipping.kind === 'conditional' ? `<span class="sub">${esc(shippingText(deal.shipping))}</span>` : '';
  return `<li class="deal${arrived.has(deal.id) ? ' arrived' : ''}"><a href="${safeUrl(linkOf(deal))}" target="_blank" rel="noopener noreferrer">
    <span class="emoji" aria-hidden="true">${CATEGORY_EMOJI[deal.category]}<span class="rank">${index + 1}</span></span><span class="body">
    ${topLine(deal.itemName, mallName(deal.mall), `${SOURCE_LABEL[deal.source] ?? '커뮤니티'} · ${ago(deal.postedAt)}`, Date.now() - deal.postedAt < NEW_MS)}<span class="one">${esc(deal.product)}</span>
    <span class="prices">${deal.price === null ? '<span class="sub">가격은 링크에서 확인</span>' : `<span class="price">${won(deal.price)}</span>`}${unit && `<span class="sub">${unit}</span>`}${chips(deal, percent)}${ship}${momentum(deal)}${reaction(deal)}</span>${priceTrend(deal)}
    <span class="sr">${index + 1}번, ${esc(shippingText(deal.shipping))}</span></span></a>
    <span class="side">${saveButton(`d:${deal.id}`, deal.product, true)}${deal.buyUrl ? `<a class="post" href="${safeUrl(deal.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(deal.product)} ${SOURCE_LABEL[deal.source] ?? '커뮤니티'} 원문 보기">원문</a>` : ''}</span></li>`;
}

/** 지난 24시간 안에 올라온 딜 중 반응과 가격을 합친 점수가 높은 5개 */
function todayCards(deals: RankedDeal[]) {
  const today = deals.filter((d) => Date.now() - d.postedAt < DAY && d.price !== null).slice(0, 5);
  if (today.length === 0) return '';
  return `<div class="head"><h2>${icon('flame')}오늘의 딜</h2><span class="sub">지난 24시간 인기</span></div>
    <div class="today">${today.map((d, i) => `<a class="pick" href="${safeUrl(linkOf(d))}" target="_blank" rel="noopener noreferrer">
      <span class="pick-top"><span class="emoji big" aria-hidden="true">${CATEGORY_EMOJI[d.category]}</span><span class="label">${i + 1}위 · ${CATEGORY_LABEL[d.category]}</span></span>
      ${badges(d.itemName, mallName(d.mall))}<span class="clamp">${esc(d.product)}</span>
      <span class="prices"><span class="price">${won(d.price ?? 0)}</span>${d.comparison ? `<span class="sub">${compareText(d.comparison)}</span>` : ''}</span>
      ${history(d)}${priceTrend(d)}${momentum(d)}
      <span class="meta sub">${source(d)}<span>${icon('clock')}${ago(d.postedAt)}</span>${reaction(d)}</span></a>`).join('')}</div>`;
}

const tabList = (name: string, options: [string, string][], value: string) =>
  `<div class="cats" role="tablist">${options.map(([key, label]) => `<button type="button" role="tab" aria-selected="${key === value}" data-${name}="${key}">${label}</button>`).join('')}</div>`;

const empty = (title: string, message: string, action = '') => `<div class="empty"><h2>${title}</h2><p>${message}</p>${action}</div>`;

function dealsScreen() {
  const inCategory = (data?.deals ?? []).filter((d) => category === 'all' || d.category === category);
  const visible = inCategory.filter((d) => mall === 'all' || mallName(d.mall) === mall);
  if (sort === 'recent') visible.sort((a, b) => b.postedAt - a.postedAt);
  const products = data?.products ?? [];
  const cards = products.length > 0
    ? products.map((p) => ({ ...p, product: p.id }))
    : EXAMPLES.map((p, index) => ({ ...p, shipping: '무료배송', imageUrl: null, product: -1 - index }));
  const list = !data
    ? failed
      ? empty('불러오지 못했어요', '인터넷 연결을 확인하고 다시 시도해 주세요.', '<button type="button" class="btn" data-retry>다시 시도</button>')
      : '<div aria-label="불러오는 중">' + '<div class="sk"><i style="width:75%"></i><i style="width:40%"></i><i style="width:55%"></i></div>'.repeat(5) + '</div>'
    : visible.length === 0
      ? mall !== 'all'
        ? empty(`${esc(mall)} 핫딜이 없어요`, `${category === 'all' ? '' : `${CATEGORY_LABEL[category]}에서 `}다른 판매처를 골라 보세요.`, '<button type="button" class="btn line" data-mall="all">전체 판매처 보기</button>')
        : empty(`${category === 'all' ? '지금은' : CATEGORY_LABEL[category]} 핫딜이 없어요`, '최근 48시간 안에 올라온 것만 보여드려요.')
      : `<div class="sorts">${([['recent', '최신순'], ['popular', '인기순']] as const).map(([key, label]) => `<button type="button" aria-pressed="${sort === key}" data-sort="${key}">${label}</button>`).join('')}</div>
         <ol>${visible.map((deal, index) => dealRow(deal, index)).join('')}</ol>
         <p class="sub foot">${icon('link')} 출처: ${SOURCE_NOTE}의 공개 글. 제목, 가격, 링크만 가져오며 가격과 품절 여부는 링크에서 확인해 주세요. 역대 최저는 딜팬트리가 모은 기록 기준이며, 공산품은 같은 상품의 1개 가격, 신선식품은 같은 원산지·품목의 100g당 가격으로 비교해요. 막대의 점은 지금 가격, 세로 눈금은 지난 가격의 중간값이고, 꺾은선은 날짜별 최저가예요.</p>`;
  return `<h1 class="big">딜팬트리</h1>
    ${data ? todayCards(data.deals) : ''}
    ${data && data.deals.some((d) => Date.now() - d.postedAt < DAY) ? '<div class="band"></div>' : ''}
    <div class="head"><h2>${icon('star')}추천 상품</h2>${products.length ? '<span class="sub">딜팬트리가 골랐어요</span>' : '<span class="sub">시안용 예시</span>'}</div>
    <div class="grid">${cards.map((p) => `<div class="card"><button type="button" data-product="${p.product}">
      <div class="shot"${p.imageUrl ? ` style="background:center/cover url('${safeUrl(p.imageUrl)}')"` : ''}>${p.imageUrl ? '' : esc(p.mall)}</div>
      <div class="label one">${icon('store')}${esc(p.mall)}</div><div class="clamp" style="font-size:13px;line-height:18px">${esc(p.title)}</div>
      <div class="price">${p.price === null ? '가격 확인' : won(p.price)}</div><div class="sub">${icon('truck')}${esc(p.shipping ?? '')}</div></button>
      ${saveButton(`p:${p.product}`, p.title)}</div>`).join('')}</div>
    <div class="band"></div>
    <div class="head"><h2>${icon('clock')}실시간 핫딜</h2>${data?.collectedAt ? `<span class="sub note">${Date.now() - data.collectedAt < LIVE_MS ? '<i class="live" aria-hidden="true"></i>' : ''}${ago(data.collectedAt, ' 갱신')}</span>` : ''}</div>
    ${tabList('category', [['all', '전체'], ...CATEGORIES.map((c): [string, string] => [c, `${CATEGORY_EMOJI[c]} ${CATEGORY_LABEL[c]}`])], category)}
    ${data && data.deals.length ? mallFilter(data.deals) : ''}${list}`;
}

/** 판매처 필터. 네이버·쿠팡·토스 다음 규모 순, 지금 고른 분류에 없는 곳은 흐리게 */
function mallFilter(deals: RankedDeal[]) {
  const counts = new Map<string, number>();
  for (const d of deals) counts.set(mallName(d.mall), (counts.get(mallName(d.mall)) ?? 0) + 1);
  const names = mallOrder(counts);
  const shown = (name: string) => deals.filter((d) => (category === 'all' || d.category === category) && mallName(d.mall) === name).length;
  return `<div class="malls" role="group" aria-label="판매처">${[['all', '전체 판매처', deals.filter((d) => category === 'all' || d.category === category).length] as const, ...names.map((n) => [n, n, shown(n)] as const)]
    .map(([key, label, n]) => `<button type="button" data-mall="${esc(key)}" aria-pressed="${key === mall}"${n === 0 && key !== mall ? ' class="dim"' : ''}>${key === 'all' ? icon('store') : ''}${esc(label)}<span>${n}</span></button>`).join('')}</div>`;
}

const savedTitle = (s: Saved) => (s.category ? CATEGORY_EMOJI[s.category] : '🛒');

function savedScreen() {
  const rows = [...saved].sort((a, b) => b.at - a.at).map((s) => {
    // 아직 목록에 있는 딜은 지금 가격을 보여준다
    const live = s.key.startsWith('d:') ? data?.deals.find((d) => `d:${d.id}` === s.key) : undefined;
    const price = live ? live.price : s.price;
    const link = s.url ? safeUrl(s.url) : null;
    const body = `<span class="emoji" aria-hidden="true">${savedTitle(s)}</span><span class="body">${topLine(s.item, s.mall, `${agoText(s.at)} 담음`)}<span class="one">${esc(s.title)}</span>
      <span class="prices">${price === null ? '<span class="sub">가격은 링크에서 확인</span>' : `<span class="price">${won(price)}</span>`}${s.key.startsWith('d:') && data && !live ? '<span class="sub">목록에서 내려간 딜</span>' : ''}</span></span>`;
    return `<li class="deal">${link ? `<a href="${link}" target="_blank" rel="noopener noreferrer">${body}</a>` : `<button type="button" class="link" data-example>${body}</button>`}${saveButton(s.key, s.title, true)}</li>`;
  });
  return `<h1 class="big">담은 상품</h1>
    ${rows.length
      ? `<p class="sub lead">${rows.length}개 · 누르면 판매 페이지로 이동해요</p><ol>${rows.join('')}</ol><p class="sub foot">담은 상품은 이 기기에만 저장돼요. 목록에서 내려간 딜은 가격이나 품절 여부가 바뀌었을 수 있어요.</p>`
      : empty('아직 담은 상품이 없어요', '핫딜이나 추천 상품의 담기를 누르면 여기에 모여요.', '<button type="button" class="btn" data-tab="deals">핫딜 보러 가기</button>')}`;
}

function toggleSave(key: string) {
  const index = saved.findIndex((s) => s.key === key);
  if (index >= 0) {
    const removed = saved[index];
    saved = saved.filter((s) => s.key !== key);
    storeSaved();
    render();
    toast('담기를 취소했어요', () => {
      saved = [...saved, removed];
      storeSaved();
    });
    return;
  }
  const next = savedFrom(key);
  if (!next) return;
  saved = [...saved, next];
  storeSaved();
  render();
  toast('담았어요. 담은 상품에서 모아 볼 수 있어요');
}

function savedFrom(key: string): Saved | null {
  const at = Date.now();
  if (key.startsWith('d:')) {
    const deal = data?.deals.find((d) => `d:${d.id}` === key);
    return deal ? { key, url: linkOf(deal), title: deal.product, item: deal.itemName, mall: mallName(deal.mall), price: deal.price, category: deal.category, at } : null;
  }
  const product = productOf(key.slice(2));
  if (!product) return null;
  const match = matchItem(product.title);
  return { key, url: product.url, title: product.title, item: match?.name ?? '추천', mall: mallName(product.mall), price: product.price, category: match?.category ?? null, at };
}

/** 앱과 같은 테마. auto는 열 때마다 지난번과 다른 색 */
const THEMES = [['mono', '모노'], ['blue', '블루'], ['green', '그린'], ['purple', '퍼플'], ['teal', '틸']] as const;
type ThemeId = (typeof THEMES)[number][0];
const isTheme = (v: string | null): v is ThemeId => THEMES.some(([id]) => id === v);
function store(key: string, value?: string) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch (e) {
    console.info('테마 설정 저장소 사용 불가', e);
  }
  return null;
}
let themeChoice: ThemeId | 'auto' = (() => { const v = store('dealpantry:theme'); return isTheme(v) ? v : 'auto'; })();
let theme: ThemeId = themeChoice !== 'auto' ? themeChoice : (() => {
  const last = store('dealpantry:theme:last');
  const pool = THEMES.filter(([id]) => id !== last);
  return pool[Math.floor(Math.random() * pool.length)][0];
})();
function applyTheme() {
  document.documentElement.dataset.theme = theme;
  store('dealpantry:theme:last', theme);
}
applyTheme();

const dot = (id: ThemeId) => `<span class="dot" data-theme-dot="${id}"></span>`;
function themeOptions() {
  const option = (value: ThemeId | 'auto', title: string, sub: string, dots: string) =>
    `<button type="button" class="theme" role="radio" aria-checked="${themeChoice === value}" data-theme="${value}"><span class="dots">${dots}</span><b>${title}${sub ? `<small>${sub}</small>` : ''}</b><span class="check" aria-hidden="true"></span></button>`;
  return `<div class="themes" role="radiogroup" aria-label="테마">${option('auto', '매번 바꾸기', '열 때마다 다른 색으로 바뀌어요', THEMES.map(([id]) => dot(id)).join(''))}${THEMES.map(([id, name]) => option(id, `${name}로 고정`, '', dot(id))).join('')}</div>`;
}

function meScreen() {
  return `<h1 class="big">마이</h1>
    <div class="block"><span class="sub">담은 상품</span><span class="hero">${saved.length}개</span></div>
    <div class="block"><div class="row">계정</div><span style="color:var(--sub)">로그인 없이 쓰는 중이에요. 앱을 지우면 기록을 되찾을 수 없어요.</span><button type="button" class="btn" data-login style="margin-top:12px">Apple로 계속하기</button></div>
    <div class="block"><div class="row">설정 · 테마</div><span style="color:var(--sub)">배지, 선택된 필터, 탭에 쓰는 색이에요. 지금은 ${THEMES.find(([id]) => id === theme)?.[1]}이에요. “평소보다 쌈”은 늘 빨간색이에요.</span>${themeOptions()}</div>
    <div class="block"><div class="row">핫딜 출처</div><span style="color:var(--sub)">실시간 핫딜은 ${SOURCE_NOTE}에 올라온 공개 글의 제목, 가격, 링크예요. 추천 상품은 딜팬트리가 직접 골라요.</span></div>`;
}

const ICONS: Record<Tab, [string, string]> = {
  deals: ['핫딜', '<path class="f" d="M12.6 3H20a1 1 0 0 1 1 1v7.4a2 2 0 0 1-.6 1.4l-7.9 7.9a2 2 0 0 1-2.8 0l-6.4-6.4a2 2 0 0 1 0-2.8l7.9-7.9a2 2 0 0 1 1.4-.6Z"/><circle cx="16.5" cy="7.5" r="1.2" style="fill:var(--bg)"/>'],
  saved: ['담은상품', '<path class="f" d="M6.5 3.5h11v17l-5.5-4-5.5 4z"/>'],
  me: ['마이', '<circle class="f" cx="12" cy="8" r="4"/><path class="f" d="M4.5 20.5c0-4 3.4-6 7.5-6s7.5 2 7.5 6Z"/>'],
};

function render() {
  $('#tabs').innerHTML = (Object.keys(ICONS) as Tab[]).map((key) => `<button type="button" data-tab="${key}"${key === tab ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true" style="--mid:${key === tab ? 'var(--bg)' : 'currentColor'}">${ICONS[key][1]}</svg>${ICONS[key][0]}</button>`).join('');
  const rows = ['.cats', '.malls', '.grid', '.today'];
  const focusable = () => [...document.querySelectorAll<HTMLElement>('#screen a, #screen button')];
  const focused = focusable().indexOf(document.activeElement as HTMLElement);
  const scrolls = rows.map((s) => document.querySelector(s)?.scrollLeft ?? 0);
  $('#screen').innerHTML = { deals: dealsScreen, saved: savedScreen, me: meScreen }[tab]();
  rows.forEach((s, i) => {
    const row = document.querySelector(s);
    if (row) row.scrollLeft = scrolls[i];
  });
  if (focused >= 0) focusable()[focused]?.focus({ preventScroll: true });
  renderPill();
}

/** 읽는 중에 목록이 밀리지 않게, 새 딜은 눌렀을 때 넣는다 */
let pillCount = 0;
function renderPill() {
  const shown = new Set(data?.deals.map((d) => d.id));
  const count = tab === 'deals' && pending ? pending.deals.filter((d) => !shown.has(d.id)).length : 0;
  if (count === pillCount) return;
  pillCount = count;
  $('#pill').innerHTML = count ? `<button type="button" data-new>${icon('arrow')}새 딜 ${count}개</button>` : '';
}

function showNew() {
  if (!pending) return;
  const shown = new Set(data?.deals.map((d) => d.id));
  arrived = new Set(pending.deals.filter((d) => !shown.has(d.id)).map((d) => d.id));
  data = pending;
  pending = null;
  // 고른 분류나 판매처에 가려지지 않게 전체 최신순으로 보여준다
  category = 'all';
  mall = 'all';
  sort = 'recent';
  render();
  arrived = new Set();
  const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const first = document.querySelector('.sorts');
  if (first) $('#screen').scrollTo({ top: $('#screen').scrollTop + first.getBoundingClientRect().top - $('#screen').getBoundingClientRect().top - 60, behavior: smooth ? 'smooth' : 'auto' });
}

const known = () => (pending ?? data)?.collectedAt ?? 0;
let checking = false;
/** 수집기가 그사이 새로 돌았을 때만 목록을 받는다. 보고 있는 순서는 바꾸지 않고 숫자만 고친다 */
async function checkLatest() {
  if (document.hidden) return;
  for (const el of document.querySelectorAll<HTMLElement>('[data-ago]')) el.textContent = agoText(Number(el.dataset.ago)) + el.dataset.suffix;
  if (!data || checking) return;
  checking = true;
  try {
    const get = async (path: string) => {
      const response = await fetch(path, { signal: AbortSignal.timeout(12_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    };
    const { collectedAt }: LatestResponse = await get('/v1/deals/latest');
    if (collectedAt === null || collectedAt <= known()) return;
    const next: DealsResponse = await get('/v1/deals');
    // 브라우저가 캐시한 예전 목록이면 다음 차례에 다시 받는다
    if ((next.collectedAt ?? 0) <= known()) return;
    const shown = new Set(data.deals.map((d) => d.id));
    if (next.deals.some((d) => !shown.has(d.id))) {
      const latest = new Map(next.deals.map((d) => [d.id, d]));
      data = { ...next, deals: data.deals.map((d) => latest.get(d.id) ?? d) };
      pending = next;
    } else {
      data = next;
      pending = null;
    }
    if (tab === 'deals') render();
  } catch (e) {
    console.info('새 딜 확인 실패', e);
  } finally {
    checking = false;
  }
}

const productOf = (key: string) => {
  const n = Number(key);
  return n < 0 ? { ...EXAMPLES[-1 - n], url: null } : data?.products.find((p) => p.id === n);
};

async function load() {
  failed = false;
  try {
    const response = await fetch('/v1/deals', { signal: AbortSignal.timeout(12_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    data = await response.json();
  } catch (e) {
    console.info('핫딜 불러오기 실패', e);
    failed = true;
  }
  if (tab === 'deals') render();
}

$('#phone').addEventListener('click', (e) => {
  const button = (e.target as HTMLElement).closest('button');
  if (!button) return;
  const d = button.dataset;
  if (d.new !== undefined) return showNew();
  if (d.theme) {
    const next = d.theme as ThemeId | 'auto';
    themeChoice = next;
    if (next !== 'auto') theme = next;
    store('dealpantry:theme', next);
    applyTheme();
    render();
  } else if (d.tab) {
    tab = d.tab as Tab;
    render();
    $('#screen').scrollTop = 0;
  } else if (d.category) {
    category = d.category as Category | 'all';
    render();
  } else if (d.sort) {
    sort = d.sort as typeof sort;
    render();
  } else if (d.retry !== undefined) {
    data = null;
    failed = false;
    render();
    void load();
  } else if (d.mall) {
    mall = d.mall;
    render();
  } else if (d.save) toggleSave(d.save);
  else if (d.example !== undefined) toast('예시 상품이에요. 실제로는 구매 페이지가 열려요');
  else if (d.product) {
    const product = productOf(d.product);
    if (product?.url && /^https:\/\//.test(product.url)) window.open(product.url, '_blank', 'noopener');
    else toast('예시 상품이에요. 실제로는 구매 페이지가 열려요');
  } else if (d.login !== undefined) toast('로그인은 앱에서 할 수 있어요');
});
render();
void load();
setInterval(() => void checkLatest(), POLL_MS);
document.addEventListener('visibilitychange', () => void checkLatest());
