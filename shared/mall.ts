// 게시글마다 다르게 적힌 쇼핑몰 이름을 하나로 모은다. 필터와 배지에 쓴다
const ALIASES: [RegExp, string][] = [
  [/^(지마켓|g마켓|gmarket)$/i, 'G마켓'],
  [/^네이버/, '네이버쇼핑'],
  [/^(토스|토스쇼핑)$/, '토스쇼핑'],
  [/^(카카오|톡딜|카카오톡딜|카카오쇼핑)$/, '카카오톡딜'],
  [/^cj\s*더마켓$/i, 'CJ더마켓'],
  [/^cj\s*온(스타일)?$/i, 'CJ온스타일'],
  [/^(ssg|쓱|ssg\.com)$/i, 'SSG'],
  [/^sk\s*스토아$/i, 'SK스토아'],
  [/^(쿠팡|coupang)$/i, '쿠팡'],
  [/^11번가$/, '11번가'],
];

export function mallName(raw: string) {
  const name = raw.trim();
  if (!name) return '기타';
  for (const [pattern, label] of ALIASES) if (pattern.test(name)) return label;
  return name;
}

/** 먼저 보여줄 판매처. 나머지는 몰 규모(거래액) 순, 목록에 없는 곳은 딜 개수 순 */
const PINNED = ['네이버쇼핑', '쿠팡', '토스쇼핑'];
const BY_SCALE = ['G마켓', '11번가', 'SSG', '옥션', '롯데온', '카카오톡딜', '오늘의집', 'CJ온스타일', '롯데홈쇼핑', '신세계쇼핑', 'NS몰', 'SK스토아', '우체국쇼핑'];

export function mallOrder(counts: Map<string, number>) {
  const rank = (name: string) => {
    const pinned = PINNED.indexOf(name);
    if (pinned >= 0) return pinned;
    const scale = BY_SCALE.indexOf(name);
    return scale >= 0 ? PINNED.length + scale : name === '기타' ? 1e9 : 1e6;
  };
  return [...counts.keys()].sort((a, b) => rank(a) - rank(b) || counts.get(b)! - counts.get(a)! || a.localeCompare(b, 'ko'));
}
