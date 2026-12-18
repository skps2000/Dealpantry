import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { MIN_STATS_COUNT, type DealsResponse, type RankedDeal } from '../../../shared/types';
import { fetchDeals } from '../../lib/api';
import { readMeta, writeMeta } from '../../lib/store';

interface DealsState {
  data: DealsResponse | null;
  fetchedAt: number | null;
  loading: boolean;
  failed: boolean;
}

const STALE_MS = 5 * 60 * 1000;

function readCache(): Pick<DealsState, 'data' | 'fetchedAt'> {
  try {
    const cached = readMeta('deals');
    if (cached) return JSON.parse(cached);
  } catch {
    writeMeta('deals', null);
  }
  return { data: null, fetchedAt: null };
}

let state: DealsState = { ...readCache(), loading: false, failed: false };
const listeners = new Set<() => void>();
const set = (patch: Partial<DealsState>) => {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
};

export async function refreshDeals() {
  if (state.loading) return;
  set({ loading: true });
  try {
    const next = { data: await fetchDeals(), fetchedAt: Date.now() };
    writeMeta('deals', JSON.stringify(next));
    set({ ...next, loading: false, failed: false });
  } catch (e) {
    console.info('딜 불러오기 실패', e instanceof Error ? e.message : e);
    set({ loading: false, failed: true });
  }
}

const refreshIfStale = () => {
  if (!state.fetchedAt || Date.now() - state.fetchedAt > STALE_MS) void refreshDeals();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function useDeals() {
  const current = useSyncExternalStore(subscribe, () => state);
  useEffect(() => {
    refreshIfStale();
    const app = AppState.addEventListener('change', (next) => next === 'active' && refreshIfStale());
    return () => app.remove();
  }, []);
  return { ...current, refresh: useCallback(() => refreshDeals(), []) };
}

/** 같은 품목의 지난 핫딜보다 몇 % 싼지. 표본이 부족하거나 싼 편이 아니면 null */
export function savingOf({ comparison, history }: Pick<RankedDeal, 'comparison' | 'history'>): number | null {
  if (!comparison || !history || history.count < MIN_STATS_COUNT || comparison.price > history.p25) return null;
  return Math.round((1 - comparison.price / history.median) * 100) || null;
}
