import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';

import { readMeta, writeMeta } from '../lib/store';

const light = {
  background: '#FFFFFF',
  sheet: '#FFFFFF',
  fill: '#F6F6F6',
  pressed: '#EDEDED',
  line: '#EBEBEB',
  text: '#000000',
  secondary: '#6E6E6E',
  onText: '#FFFFFF',
  /** "평소보다 쌈"에만 쓴다 */
  deal: '#D6001C',
  warning: '#9A4B00',
  /** 테마 강조색: 배지, 선택된 칩, 탭, 기본 버튼. 빨강 계열은 쓰지 않는다 */
  accent: '#000000',
  onAccent: '#FFFFFF',
};

const dark: typeof light = {
  background: '#000000',
  sheet: '#161616',
  fill: '#1F1F1F',
  pressed: '#2A2A2A',
  line: '#2C2C2C',
  text: '#FFFFFF',
  secondary: '#A6A6A6',
  onText: '#000000',
  deal: '#FF5C6C',
  warning: '#FFB35C',
  accent: '#FFFFFF',
  onAccent: '#000000',
};

export type Colors = typeof light;

/** 강조색 테마. 라이트는 흰 글자, 다크는 검은 글자가 올라가도 읽히는 값 (대비 4.5 이상) */
export const THEMES = [
  { id: 'mono', name: '모노', light: '#000000', dark: '#FFFFFF' },
  { id: 'blue', name: '블루', light: '#0047E0', dark: '#7AA7FF' },
  { id: 'green', name: '그린', light: '#00804A', dark: '#4ADE80' },
  { id: 'purple', name: '퍼플', light: '#5B2EE5', dark: '#B39DFF' },
  { id: 'teal', name: '틸', light: '#00797A', dark: '#3DD6D0' },
] as const;
export type ThemeId = (typeof THEMES)[number]['id'];
/** auto는 앱을 열 때마다 다른 테마 */
export type ThemeChoice = ThemeId | 'auto';

const isTheme = (v: string | null): v is ThemeId => THEMES.some((t) => t.id === v);

function safeRead(key: string) {
  try {
    return readMeta(key);
  } catch (e) {
    console.info('테마 설정 읽기 실패', e);
    return null;
  }
}

function safeWrite(key: string, value: string) {
  try {
    writeMeta(key, value);
  } catch (e) {
    console.warn('테마 설정 저장 실패', e);
  }
}

/** 지난번과 다른 테마를 고른다 */
function pickRandom(): ThemeId {
  const last = safeRead('theme:last');
  const pool = THEMES.filter((t) => t.id !== last);
  return pool[Math.floor(Math.random() * pool.length)].id;
}

const stored = safeRead('theme');
let choice: ThemeChoice = isTheme(stored) ? stored : 'auto';
let current: ThemeId = choice === 'auto' ? pickRandom() : choice;
safeWrite('theme:last', current);

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
let snapshot = { choice, current };

export const useTheme = () => useSyncExternalStore(subscribe, () => snapshot);

/** 고르면 바로 바뀐다. auto로 돌리면 이번 실행 동안은 지금 색을 유지한다 */
export function setThemeChoice(next: ThemeChoice) {
  choice = next;
  if (next !== 'auto') current = next;
  safeWrite('theme', next);
  safeWrite('theme:last', current);
  snapshot = { choice, current };
  listeners.forEach((l) => l());
}

const cache = new Map<string, Colors>();
export function colorsFor(theme: ThemeId, scheme: 'light' | 'dark'): Colors {
  const key = `${theme}:${scheme}`;
  let colors = cache.get(key);
  if (!colors) {
    const t = THEMES.find((x) => x.id === theme) ?? THEMES[0];
    const base = scheme === 'dark' ? dark : light;
    colors = { ...base, accent: t[scheme], onAccent: scheme === 'dark' ? '#000000' : '#FFFFFF' };
    cache.set(key, colors);
  }
  return colors;
}

export function useColors(): Colors {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return colorsFor(useTheme().current, scheme);
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 40 } as const;
export const radius = { sm: 4, md: 6 } as const;
export const GUTTER = 16;
/** 시트 손잡이 아래 여백 */
export const SHEET_TOP = 32;
export const spring = { damping: 22, stiffness: 260, mass: 0.8 } as const;
