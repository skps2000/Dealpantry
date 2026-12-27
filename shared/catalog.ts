import type { Basis, Category, Storage } from './types';

export interface CatalogItem {
  key: string;
  name: string;
  category: Category;
  /** 제목에서 찾을 말. 긴 말이 먼저 맞는다 */
  keywords: string[];
  storage: Storage;
  /** 보관 위치별 권장 보관일. 일반적인 가이드이며 제품 표시가 우선한다 */
  shelfLife: Partial<Record<Storage, number>>;
  /** 한 번에 먹는 양 */
  portion: Partial<Record<Basis, number>>;
  /** 소비 기록이 없을 때 쓰는 하루 소비량 */
  daily: Partial<Record<Basis, number>>;
}

type Row = [
  key: string, name: string, keywords: string, storage: Storage,
  shelf: [fridge: number, freezer: number, room: number],
  /** 한 번에 먹는 양 [g, ml, 개] */
  portion: [g: number, ml: number, ea: number],
  /** 며칠에 한 번 먹는지 */
  everyDays: number,
];

const rows: Record<Category, Row[]> = {
  meat: [
    ['pork-belly', '삼겹살', '삼겹살 오겹살 대패삼겹', 'fridge', [3, 180, 0], [200, 0, 1], 5],
    ['pork-neck', '목살', '목살 목심', 'fridge', [3, 180, 0], [200, 0, 1], 5],
    ['pork-etc', '돼지고기', '돼지고기 제육볶음 앞다리살 뒷다리살 항정살 가브리살 갈매기살 한돈 수육용', 'fridge', [3, 180, 0], [200, 0, 1], 5],
    ['ribs', '양념갈비', '양념갈비 돼지갈비 la갈비 소갈비 갈비살 등갈비 쪽갈비 찜갈비', 'freezer', [3, 180, 0], [250, 0, 1], 7],
    ['beef', '소고기', '소고기 쇠고기 한우 차돌박이 우삼겹 등심 안심 채끝 부채살 척아이롤 토시살 살치살 불고기 국거리 스테이크용', 'fridge', [3, 180, 0], [150, 0, 1], 7],
    ['chicken-breast', '닭가슴살', '닭가슴살 닭안심', 'freezer', [3, 270, 0], [100, 0, 1], 1],
    ['chicken', '닭고기', '닭고기 닭다리 닭날개 닭봉 윙봉 닭볶음탕 생닭 닭정육 닭다리살 닭갈비', 'freezer', [2, 270, 0], [250, 0, 1], 5],
    ['duck', '오리고기', '오리고기 훈제오리 오리슬라이스', 'fridge', [5, 180, 0], [200, 0, 1], 7],
    ['egg', '계란', '계란 달걀 특란 대란 왕란 유정란 구운란 훈제란 반숙란', 'fridge', [35, 0, 7], [60, 0, 2], 1],
    ['ham', '햄·소시지', '천하장사 소시지 소세지 베이컨 비엔나 후랑크 프랑크 스팸 런천미트 리챔 햄', 'fridge', [30, 90, 365], [100, 0, 1], 4],
  ],
  seafood: [
    ['salmon', '연어', '연어', 'freezer', [2, 90, 0], [150, 0, 1], 7],
    ['shrimp', '새우', '새우 흰다리새우 새우살 칵테일새우', 'freezer', [2, 180, 0], [100, 0, 5], 7],
    ['squid', '오징어', '오징어 한치 낙지 쭈꾸미 주꾸미 문어', 'freezer', [2, 180, 0], [150, 0, 1], 7],
    ['mackerel', '생선', '고등어 갈치 삼치 가자미 임연수 굴비 조기 동태 명태 코다리 장어', 'freezer', [2, 90, 0], [150, 0, 1], 5],
    ['shellfish', '조개·굴', '전복 굴 바지락 홍합 가리비 꼬막 석화', 'fridge', [2, 90, 0], [200, 0, 2], 7],
    ['crab', '게·랍스터', '꽃게 대게 홍게 킹크랩 랍스터 간장게장', 'freezer', [2, 90, 0], [400, 0, 1], 14],
    ['roe', '명란·젓갈', '명란 캐비어 젓갈 오징어젓 낙지젓 창난젓', 'fridge', [30, 180, 0], [30, 0, 1], 3],
    ['laver', '김', '곱창김 조미김 도시락김 김밥김 재래김 돌김 파래김 구운김', 'room', [0, 365, 180], [5, 0, 1], 2],
    ['tuna-can', '참치캔', '참치캔 동원참치 사조참치 참치', 'room', [0, 0, 1000], [100, 0, 1], 4],
  ],
  fruit: [
    ['tangerine', '귤', '감귤 노지귤 하우스귤 조생귤 타이벡 천혜향 한라봉 레드향 황금향 귤', 'fridge', [21, 0, 7], [200, 0, 2], 1],
    ['apple', '사과', '사과 부사 홍로', 'fridge', [40, 0, 10], [200, 0, 1], 1],
    ['pear', '배', '신고배 나주배 햇배', 'fridge', [60, 0, 10], [300, 0, 1], 2],
    ['banana', '바나나', '바나나', 'room', [7, 60, 5], [120, 0, 1], 1],
    ['strawberry', '딸기', '딸기 설향 금실딸기', 'fridge', [4, 180, 0], [200, 0, 8], 1],
    ['grape', '포도', '샤인머스캣 샤인머스켓 거봉 캠벨 포도', 'fridge', [10, 90, 0], [200, 0, 1], 1],
    ['orange', '오렌지·자몽', '오렌지 자몽 레몬 라임', 'fridge', [21, 0, 7], [200, 0, 1], 1],
    ['kiwi', '키위', '골드키위 그린키위 키위 참다래', 'fridge', [21, 0, 5], [100, 0, 1], 1],
    ['mango', '망고·열대과일', '애플망고 망고 파인애플 아보카도 망고스틴 용과', 'fridge', [7, 180, 4], [150, 0, 1], 2],
    ['blueberry', '베리', '블루베리 라즈베리 체리', 'fridge', [7, 365, 0], [80, 0, 1], 1],
    ['melon', '수박·참외·멜론', '수박 참외 멜론', 'fridge', [7, 0, 4], [300, 0, 1], 1],
    ['peach', '복숭아·자두', '복숭아 자두 천도 살구', 'fridge', [7, 0, 3], [200, 0, 1], 1],
    ['persimmon', '감', '단감 대봉감 홍시 곶감 반건시', 'fridge', [20, 180, 7], [150, 0, 1], 1],
    ['tomato', '토마토', '방울토마토 대추토마토 스테비아토마토 완숙토마토 토마토', 'fridge', [10, 0, 5], [150, 0, 5], 1],
  ],
  vegetable: [
    ['napa', '배추', '알배추 쌈배추 절임배추 배추', 'fridge', [21, 0, 5], [250, 0, 0.5], 3],
    ['radish', '무·콜라비', '콜라비 제주무 세척무 월동무 총각무', 'fridge', [21, 0, 7], [250, 0, 0.5], 3],
    ['onion', '양파', '양파', 'room', [40, 0, 30], [150, 0, 1], 2],
    ['potato', '감자', '감자 수미감자', 'room', [30, 0, 21], [250, 0, 2], 3],
    ['sweet-potato', '고구마', '고구마 꿀고구마 밤고구마', 'room', [0, 90, 21], [200, 0, 1], 2],
    ['carrot', '당근', '당근', 'fridge', [30, 0, 5], [100, 0, 1], 3],
    ['garlic', '마늘·생강', '깐마늘 다진마늘 마늘 생강', 'fridge', [21, 180, 30], [30, 0, 5], 1],
    ['green-onion', '파', '대파 쪽파', 'fridge', [14, 90, 3], [80, 0, 1], 2],
    ['pepper', '고추·파프리카', '파프리카 청양고추 오이고추 풋고추 피망', 'fridge', [14, 90, 0], [100, 0, 1], 2],
    ['leafy', '잎채소', '상추 깻잎 시금치 양상추 로메인 샐러드채소 양배추 케일 브로콜리', 'fridge', [7, 30, 0], [100, 0, 1], 1],
    ['cucumber', '오이·호박', '오이 애호박 단호박 가지', 'fridge', [10, 0, 3], [150, 0, 1], 2],
    ['mushroom', '버섯', '표고버섯 새송이 팽이버섯 느타리 양송이 버섯', 'fridge', [7, 60, 0], [100, 0, 1], 3],
    ['corn', '옥수수', '초당옥수수 찰옥수수 옥수수', 'freezer', [3, 180, 1], [200, 0, 1], 2],
    ['kimchi', '김치', '포기김치 총각김치 열무김치 깍두기 동치미 겉절이 김치', 'fridge', [90, 0, 0], [80, 0, 1], 1],
    ['tofu', '두부·콩나물', '순두부 두부 콩나물 숙주', 'fridge', [10, 0, 0], [150, 0, 0.5], 2],
  ],
  grain: [
    ['rice', '쌀', '백미 쌀 신동진 고시히카리 삼광 오대쌀 추청 새청무', 'room', [0, 0, 60], [90, 0, 1], 0.5],
    ['brown-rice', '잡곡', '현미 잡곡 귀리 보리 흑미 찹쌀 오트밀 병아리콩 렌틸콩', 'room', [0, 0, 120], [50, 0, 1], 1],
    ['instant-rice', '즉석밥', '햇반 즉석밥 오뚜기밥 컵밥 곤약밥 볶음밥 백미밥 흑미밥 현미밥', 'room', [0, 0, 270], [210, 0, 1], 1],
    ['flour', '가루·믹스', '밀가루 부침가루 튀김가루 전분 빵가루 핫케익가루 핫케이크믹스', 'room', [0, 0, 180], [100, 0, 1], 7],
    ['rice-cake', '떡', '떡국떡 떡볶이떡 가래떡 인절미 찹쌀떡 절편', 'freezer', [5, 180, 1], [150, 0, 1], 5],
  ],
  meal: [
    ['ramen', '라면', '신라면 진라면 너구리 짜파게티 불닭볶음면 불닭 비빔면 컵라면 사발면 안성탕면 삼양라면 틈새라면 라면', 'room', [0, 0, 150], [120, 0, 1], 3],
    ['noodle', '면', '메밀면 소바 냉면 칼국수 소면 우동 파스타면 스파게티 쌀국수 당면 쫄면 짬뽕 짜장면', 'room', [10, 180, 365], [120, 0, 1], 5],
    ['dumpling', '만두', '왕교자 물만두 군만두 만두 교자 딤섬', 'freezer', [2, 270, 0], [200, 0, 6], 5],
    ['cutlet', '돈까스·너겟', '돈까스 돈카츠 치킨까스 생선까스 너겟 치킨텐더 텐더 치즈스틱 감자튀김', 'freezer', [2, 270, 0], [150, 0, 1], 5],
    ['patty', '떡갈비·함박', '떡갈비 함박스테이크 동그랑땡 미트볼 패티', 'freezer', [5, 270, 0], [150, 0, 1], 5],
    ['fried-chicken', '치킨', '닭강정 순살치킨 양념치킨 옛날통닭 치킨', 'freezer', [2, 270, 0], [250, 0, 1], 7],
    ['soup', '국·탕·찌개', '곰탕 설렁탕 갈비탕 삼계탕 육개장 추어탕 부대찌개 김치찌개 된장찌개 감자탕 순대국 미역국 해장국 국밥 짜글이 어묵탕 동태탕 매운탕 알탕 새뱅이탕 곱도리탕 마라탕 레토르트 밀키트', 'room', [5, 270, 365], [500, 0, 1], 4],
    ['porridge', '죽', '전복죽 호박죽 단팥죽 야채죽 소고기죽 백숙죽', 'room', [5, 180, 270], [280, 0, 1], 4],
    ['pizza', '피자·핫도그', '냉동피자 피자 핫도그 부리또 햄버거', 'freezer', [2, 270, 0], [200, 0, 1], 7],
    ['jokbal', '족발·보쌈', '족발 보쌈고기', 'fridge', [3, 90, 0], [250, 0, 1], 14],
    ['tteokbokki', '떡볶이·분식', '떡볶이 순대 김말이 어묵 오뎅 맛살 유부초밥', 'freezer', [10, 180, 0], [200, 0, 1], 7],
    ['curry', '카레·소스', '카레 짜장 파스타소스 토마토소스 마요네즈 케첩 굴소스 불고기소스 드레싱', 'room', [30, 0, 365], [100, 0, 1], 7],
    ['seasoning', '양념·오일', '고추장 된장 쌈장 간장 참기름 들기름 올리브유 올리브오일 식용유 카놀라유 포도씨유 식초 설탕 소금 고춧가루 액젓', 'room', [180, 0, 365], [15, 15, 1], 1],
    ['can', '통조림', '옥수수콘 스위트콘 꽁치통조림 골뱅이 황도 통조림', 'room', [0, 0, 1000], [100, 0, 1], 10],
    ['salad', '샐러드', '샐러드 포케', 'fridge', [3, 0, 0], [150, 0, 1], 1],
  ],
  drink: [
    ['water', '생수', '생수 삼다수 백산수 아이시스 평창수 먹는샘물', 'room', [0, 0, 365], [0, 1500, 1], 1],
    ['sparkling', '탄산수', '탄산수 씨그램 트레비 초정탄산수 페리에', 'room', [0, 0, 270], [0, 350, 1], 1],
    ['soda', '탄산음료', '코카콜라 펩시 콜라 제로라임 제로레몬라임 제로스파클링 사이다 환타 제로콜라 밀키스 닥터페퍼 웰치스', 'room', [0, 0, 180], [0, 350, 1], 2],
    ['zero-beer', '무알콜맥주', '무알콜맥주 논알콜맥주 무알콜 논알콜 올제로 하이트제로', 'room', [0, 0, 180], [0, 350, 1], 7],
    ['coffee', '커피', '아메리카노 커피믹스 캡슐커피 원두커피 드립백 콜드브루 카누 맥심 믹스커피 원두 커피', 'room', [0, 0, 270], [15, 350, 1], 1],
    ['milk', '우유', '멸균우유 저지방우유 우유', 'fridge', [10, 0, 90], [0, 200, 1], 1],
    ['soy-milk', '두유·식물성음료', '두유 베지밀 아몬드브리즈 오트밀크 귀리우유 아몬드유', 'room', [5, 0, 180], [0, 190, 1], 1],
    ['yogurt', '요거트', '그릭요거트 요거트 요구르트 야쿠르트 유산균음료 요플레 불가리스', 'fridge', [14, 0, 0], [100, 150, 1], 1],
    ['juice', '주스', '오렌지주스 사과즙 포도즙 주스 배즙 양파즙 석류즙 복숭아즙 착즙스틱 초록매실', 'room', [7, 0, 270], [0, 200, 1], 1],
    ['tea', '차', '보리차 옥수수수염차 녹차 홍차 둥굴레차 헛개차 하늘보리 쌍화', 'room', [0, 0, 365], [2, 500, 1], 1],
    ['sports', '이온·에너지음료', '포카리스웨트 게토레이 파워에이드 몬스터에너지 핫식스 레드불', 'room', [0, 0, 270], [0, 500, 1], 2],
    ['protein', '단백질음료', '프로틴음료 단백질음료 프로틴쉐이크 셀렉스 테이크핏', 'room', [0, 0, 180], [40, 250, 1], 1],
  ],
  snack: [
    ['chip', '과자', '새우깡 감자칩 포카칩 꼬깔콘 프링글스 쿠키 비스킷 초코파이 오예스 몽쉘 빅파이 단백쿠키 사또밥 빼빼로 크래커 나쵸 팝콘 과자 약과 부각 배배', 'room', [0, 0, 150], [60, 0, 1], 2],
    ['chocolate', '초콜릿·젤리', '초콜릿 초콜렛 젤리 하리보 사탕 킷캣 페레로로쉐 빈츠 크런키 호올스', 'room', [180, 0, 180], [30, 0, 1], 2],
    ['nuts', '견과', '하루견과 아몬드 호두 캐슈넛 피스타치오 땅콩 땅콩버터 견과 마카다미아 잣', 'room', [120, 0, 60], [25, 0, 1], 1],
    ['bread', '빵·케이크', '식빵 베이글 크루아상 모닝빵 소금빵 케이크 호빵 찐빵 붕어빵 호떡 와플 빵', 'freezer', [5, 60, 2], [80, 0, 1], 1],
    ['icecream', '아이스크림', '아이스크림 엑설런트 하겐다즈 투게더 메로나 빙과', 'freezer', [0, 365, 0], [0, 100, 1], 2],
    ['cheese', '치즈·버터', '모짜렐라 체다치즈 슬라이스치즈 스트링치즈 크림치즈 치즈 버터', 'fridge', [60, 180, 0], [20, 0, 1], 2],
    ['dried', '건과일·육포', '육포 건망고 곶감칩 건포도 크랜베리 건자두 쥐포 군밤 맛밤', 'room', [90, 0, 60], [40, 0, 1], 3],
    ['cereal', '시리얼', '시리얼 그래놀라 콘푸로스트 첵스 콘플레이크', 'room', [0, 0, 120], [50, 0, 1], 1],
  ],
};

function positive<K extends string>(entries: [K, number][]): Partial<Record<K, number>> {
  return Object.fromEntries(entries.filter(([, v]) => v > 0)) as Partial<Record<K, number>>;
}

export const CATALOG: CatalogItem[] = (Object.entries(rows) as [Category, Row[]][]).flatMap(([category, list]) =>
  list.map(([key, name, keywords, storage, shelf, portion, everyDays]) => ({
    key, name, category, storage,
    keywords: keywords.split(' '),
    shelfLife: positive<Storage>([['fridge', shelf[0]], ['freezer', shelf[1]], ['room', shelf[2]]]),
    portion: positive<Basis>([['g', portion[0]], ['ml', portion[1]], ['ea', portion[2]]]),
    daily: positive<Basis>([['g', portion[0] / everyDays], ['ml', portion[1] / everyDays], ['ea', portion[2] / everyDays]]),
  })),
);

const byKey = new Map(CATALOG.map((item) => [item.key, item]));
export const findItem = (key: string | null | undefined) => (key ? byKey.get(key) : undefined);

const keywordIndex = CATALOG.flatMap((item) => item.keywords.map((keyword) => ({ keyword, item })));

/** 식품 키워드가 들어 있어도 먹는 것이 아닌 상품 */
const NON_FOOD =
  /화장품|바세린|설화수|자음생|기초세트|영양제|알약|\d+정(?![가-힣])|크리넥스|데이터\d|로션|(?<!아이스|쿠키앤|쿠키앤드|쿠앤|생|휘핑|사워)크림(?!치즈|빵|파스타|소스|스프|우동)|앰플|세럼|샴푸|린스|바디|클렌징|마스크|치약|칫솔|비누|면도|디퓨저|엔진오일|거치대|세제|섬유유연제|세정제|곰팡이|티슈|휴지|수건|타올|의류|티셔츠|팬츠|자켓|패딩|구스다운|양말|신발|운동화|가습기|냉장고|세탁기|에어프라이어|전자레인지|밥솥|그라인더|제조기|메이커|조리기|착즙기|분쇄기|탈수기|건조기|발효기|절단기|세척기|정수기|찜기|믹서기|블렌더|거품기|커피포트|전기포트|쿠커|화로|불판|머신|텀블러|머그|보온병|도시락통|용기(?!면)|밀폐|냄비|프라이팬|후라이팬|식기|접시|도마|커터|슬라이서|칼세트|캠핑|매트|의자|테이블|조명|케이스|충전|이어폰|에어팟|아이폰|갤럭시|애플\s?워치|노트북|모니터|키보드|마우스|사료|강아지|고양이|애견|반려|펫|비타민|유산균(?!\s?음료)|오메가3|콜라겐|루테인|밀크씨슬|영양제|홍삼|씨앗|모종|비료|장난감|레고|피규어|도서|헤드폰|현미경|납땜|교환권|상품권|기프티콘|기프트카드|쿠폰|이용권/i;

/** 한 글자이거나 다른 말에 잘 섞이는 키워드는 앞뒤가 한글이 아닐 때만 인정한다 */
const STRICT = new Set(['귤', '굴', '쌀', '햄', '빵', '잣', '가지', '조기', '사과', '안심', '등심', '새송이', '커피', '원두', '천도', '부사', '버터', '치킨', '보리', '참치', '삼광', '추청', '배배']);
const HANGUL = /[가-힣]/;

/** 키워드가 마지막으로 나타난 끝 위치. 없으면 -1 */
function lastEnd(text: string, keyword: string): number {
  let at = text.lastIndexOf(keyword);
  while (at !== -1) {
    const end = at + keyword.length;
    if (!STRICT.has(keyword)) return end;
    const before = text[at - 1] ?? ' ';
    const after = text[end] ?? ' ';
    // 뒤에 한글이 이어지면 다른 말로 본다 (예: "쌀국수"). 앞은 "유기농쌀"처럼 합성어를 허용한다
    const compound = keyword.length > 1 || keyword === '쌀' || keyword === '빵';
    if (!HANGUL.test(after) && (compound || !HANGUL.test(before))) return end;
    at = at === 0 ? -1 : text.lastIndexOf(keyword, at - 1);
  }
  return -1;
}

/** "햇반 흑미밥"처럼 뒤에 재료명이 와도 이 말이 상품의 정체인 경우 */
const BRAND = new Set(['햇반', '즉석밥', '오뚜기밥', '컵밥', '삼다수', '동원참치', '사조참치', '참치캔', '감자칩', '펩시', '코카콜라', '올제로', '하이트제로', '호올스', '셀렉스', '두유', '찐빵', '족발', '빅파이', '단백쿠키', '초록매실', '전복죽', '호박죽', '단팥죽', '야채죽', '소고기죽', '백숙죽']);

/** 한국어는 핵심 명사가 뒤에 오므로 가장 뒤에 나온 키워드를 고른다 (예: "고구마 케이크" → 케이크) */
function findLast(text: string): CatalogItem | null {
  const normalized = text.toLowerCase();
  let best: { item: CatalogItem; end: number; length: number } | null = null;
  for (const { keyword, item } of keywordIndex) {
    const found = lastEnd(normalized, keyword);
    if (found === -1) continue;
    const end = BRAND.has(keyword) ? Infinity : found;
    if (!best || end > best.end || (end === best.end && keyword.length > best.length)) {
      best = { item, end, length: keyword.length };
    }
  }
  return best?.item ?? null;
}

export function matchItem(text: string, options: { allowNonFood?: boolean } = {}): CatalogItem | null {
  if (!options.allowNonFood && NON_FOOD.test(text)) return null;
  // 괄호 안은 구성이나 사은품일 때가 많아 밖을 먼저 본다
  const words = text.replace(/당\s?안심|아이보리/g, ' ');
  const item = findLast(words.replace(/\([^()]*\)/g, ' ')) ?? findLast(words);
  // "한우 아롱사태 수육용"은 돼지고기가 아니다
  if (item?.key === 'pork-etc' && /한우/.test(text) && !/한돈|돼지/.test(text)) return byKey.get('beef') ?? item;
  return item;
}

export const CATEGORY_LABEL: Record<Category, string> = {
  meat: '육류·계란', seafood: '수산', fruit: '과일', vegetable: '채소', grain: '쌀·곡물', meal: '간편식', drink: '음료·생수', snack: '간식',
};
export const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[];
export const STORAGE_LABEL: Record<Storage, string> = { fridge: '냉장', freezer: '냉동', room: '실온' };
