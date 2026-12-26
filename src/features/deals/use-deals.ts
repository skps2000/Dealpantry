import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { MIN_STATS_COUNT, type DealsResponse, type RankedDeal } from '../../../shared/types';
import { fetchDeals, fetchLatest } from '../../lib/api';
import { readMeta, writeMeta } from '../../lib/store';

interface DealsState {
  data: DealsResponse | null;
  /** 보는 중에 새 딜이 들어온 목록. 누르면 data가 된다 */
  pending: DealsResponse | null;
  newCount: number;
  /** 방금 넣은 딜. 잠깐 강조한다 */
  arrived: ReadonlySet<string>;
  fetchedAt: number | null;
  loading: boolean;
  failed: boolean;
}

const STALE_MS = 5 * 60 * 1000;
const POLL_MS = 60 * 1000;
const ARRIVED_MS = 4000;
const NONE: ReadonlySet<string> = new Set();

function readCache(): Pick<DealsState, 'data' | 'fetchedAt'> {
  try {
    const cached = readMeta('deals');
    if (cached) return JSON.parse(cached);
  } catch {
    writeMeta('deals', null);
  }
  return { data: null, fetchedAt: null };
}

let state: DealsState = { ...readCache(), pending: null, newCount: 0, arrived: NONE, loading: false, failed: false };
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
    set({ ...next, pending: null, newCount: 0, loading: false, failed: false });
  } catch (e) {
    console.info('딜 불러오기 실패', e instanceof Error ? e.message : e);
    set({ loading: false, failed: true });
  }
}

let checking = false;

/** 수집기가 그사이 새로 돌았을 때만 목록을 받는다. 보고 있는 순서는 바꾸지 않고 숫자만 고친다 */
async function checkLatest() {
  if (!state.data || state.loading || checking) return;
  checking = true;
  try {
    const { collectedAt } = await fetchLatest();
    if (collectedAt === null || collectedAt <= (known() ?? 0)) return;
    const next = await fetchDeals();
    // 받는 동안 직접 새로고침했거나 캐시된 예전 목록이 왔으면 버린다
    if (!state.data || state.loading || (next.collectedAt ?? 0) <= (known() ?? 0)) return;
    const fetchedAt = Date.now();
    writeMeta('deals', JSON.stringify({ data: next, fetchedAt }));
    const shown = new Set(state.data.deals.map((d) => d.id));
    const newCount = next.deals.filter((d) => !shown.has(d.id)).length;
    if (newCount === 0) {
      set({ data: next, pending: null, newCount, fetchedAt, failed: false });
      return;
    }
    const latest = new Map(next.deals.map((d) => [d.id, d]));
    set({ data: { ...next, deals: state.data.deals.map((d) => latest.get(d.id) ?? d) }, pending: next, newCount, fetchedAt, failed: false });
  } catch (e) {
    // 보던 목록은 그대로이고 1분 뒤 다시 확인한다
    console.info('새 딜 확인 실패', e instanceof Error ? e.message : e);
  } finally {
    checking = false;
  }
}
const known = () => (state.pending ?? state.data)?.collectedAt;

export function showNewDeals() {
  if (!state.pending || !state.data) return;
  const shown = new Set(state.data.deals.map((d) => d.id));
  const arrived = new Set(state.pending.deals.filter((d) => !shown.has(d.id)).map((d) => d.id));
  set({ data: state.pending, pending: null, newCount: 0, arrived });
  setTimeout(() => state.arrived === arrived && set({ arrived: NONE }), ARRIVED_MS);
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

/** 화면을 보는 동안 1분마다 새 딜을 확인한다. now는 "3분 전"을 함께 고치는 데 쓴다 */
export function useLive(): number {
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(
    useCallback(() => {
      const tick = () => {
        if (AppState.currentState !== 'active') return;
        setNow(Date.now());
        void checkLatest();
      };
      tick();
      const timer = setInterval(tick, POLL_MS);
      const app = AppState.addEventListener('change', tick);
      return () => {
        clearInterval(timer);
        app.remove();
      };
    }, []),
  );
  return now;
}

/** 같은 품목의 지난 핫딜보다 몇 % 싼지. 표본이 부족하거나 싼 편이 아니면 null */
export function savingOf({ comparison, history }: Pick<RankedDeal, 'comparison' | 'history'>): number | null {
  if (!comparison || !history || history.count < MIN_STATS_COUNT || comparison.price > history.p25) return null;
  return Math.round((1 - comparison.price / history.median) * 100) || null;
}
