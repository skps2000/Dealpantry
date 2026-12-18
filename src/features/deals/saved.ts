import { useSyncExternalStore } from 'react';

import type { Category } from '../../../shared/types';
import { readMeta, writeMeta } from '../../lib/store';
import { haptic } from '../../ui/controls';
import { showToast } from '../../ui/feedback';

/** 담은 상품. 딜이 목록에서 내려가도 보이도록 담을 때 모습을 함께 저장한다. 이 기기에만 둔다 */
export interface Saved {
  key: string;
  url: string | null;
  title: string;
  item: string;
  mall: string;
  price: number | null;
  category: Category | null;
  at: number;
}

function read(): Saved[] {
  try {
    const value: unknown = JSON.parse(readMeta('saved') ?? '[]');
    return Array.isArray(value) ? (value as Saved[]).filter((v) => v && typeof v.key === 'string' && typeof v.title === 'string') : [];
  } catch (e) {
    console.info('담은 상품 읽기 실패', e);
    return [];
  }
}

let saved: Saved[] = read();
const listeners = new Set<() => void>();
function set(next: Saved[]) {
  saved = next;
  try {
    writeMeta('saved', JSON.stringify(next));
  } catch (e) {
    console.warn('담은 상품 저장 실패', e);
    showToast('담은 상품을 저장하지 못했어요');
  }
  listeners.forEach((listener) => listener());
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useSaved = () => useSyncExternalStore(subscribe, () => saved);

export function toggleSaved(entry: () => Omit<Saved, 'at'>) {
  haptic.select();
  const key = entry().key;
  const existing = saved.find((s) => s.key === key);
  if (existing) {
    set(saved.filter((s) => s.key !== key));
    showToast('담기를 취소했어요', () => set([...saved.filter((s) => s.key !== key), existing]));
  } else {
    set([...saved, { ...entry(), at: Date.now() }]);
    showToast('담았어요. 담은 상품에서 모아 볼 수 있어요');
  }
}
