import { addNetworkStateListener } from 'expo-network';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { SYNC_LIMIT } from '../../shared/types';
import { postSync } from './api';
import { ensureUser } from './firebase';
import { applyRemote, dirtyRecords, markAllDirty, markSent, onDirty, readMeta, writeMeta } from './store';

export type SyncStatus = 'idle' | 'syncing' | 'error';

let status: SyncStatus = 'idle';
let running: Promise<void> | null = null;
let again = false;
let paused = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function setStatus(next: SyncStatus) {
  if (status === next) return;
  status = next;
  listeners.forEach((listener) => listener());
}

async function run() {
  setStatus('syncing');
  const { uid } = await ensureUser();
  // 다른 계정으로 바뀌었으면 이 기기의 기록을 새 계정에 합친다
  if (readMeta('sync_uid') !== uid) {
    markAllDirty();
    writeMeta('sync_cursor', '0');
    writeMeta('sync_uid', uid);
  }
  for (let more = true; more; ) {
    const changes = dirtyRecords(SYNC_LIMIT);
    const response = await postSync({ since: Number(readMeta('sync_cursor') ?? 0), changes });
    markSent(changes);
    applyRemote(response.records);
    writeMeta('sync_cursor', String(response.cursor));
    more = response.hasMore || changes.length === SYNC_LIMIT;
  }
}

export function syncNow(): Promise<void> {
  if (paused) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = run()
    .then(() => setStatus('idle'))
    .catch((e) => {
      // 기록은 기기에 남아 있으므로 다음 기회에 다시 보낸다
      console.info('동기화 보류', e instanceof Error ? e.message : e);
      setStatus('error');
    })
    .finally(() => {
      running = null;
      if (again) {
        again = false;
        void syncNow();
      }
    });
  return running;
}

/** 계정을 지우는 동안 동기화가 데이터를 다시 올리지 않게 멈춘다 */
export async function pauseSync<T>(task: () => Promise<T>): Promise<T> {
  paused = true;
  clearTimeout(timer);
  try {
    await running;
    return await task();
  } finally {
    paused = false;
  }
}

export function startSync(): () => void {
  onDirty(() => {
    clearTimeout(timer);
    timer = setTimeout(() => void syncNow(), 1500);
  });
  const app = AppState.addEventListener('change', (state) => state === 'active' && void syncNow());
  const network = addNetworkStateListener(({ isInternetReachable }) => {
    if (isInternetReachable && status === 'error') void syncNow();
  });
  void syncNow();
  return () => {
    clearTimeout(timer);
    app.remove();
    network.remove();
  };
}

export const useSyncStatus = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => status,
  );
