import * as Crypto from 'expo-crypto';
import { openDatabaseSync } from 'expo-sqlite';
import { useSyncExternalStore } from 'react';

import type { PantryEvent, PantryItem, SyncRecord } from '../../shared/types';

/** 창고와 기록은 기기의 SQLite가 원본이다. 화면은 항상 여기서 읽으므로 오프라인에서도 그대로 동작한다 */
const db = openDatabaseSync('dealpantry.db');
db.execSync(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS records (
    id TEXT PRIMARY KEY, kind TEXT NOT NULL, data TEXT NOT NULL,
    updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL, dirty INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`);

interface Row { id: string; kind: string; data: string; updated_at: number; deleted: number; dirty: number }
const fromRow = (r: Row) =>
  ({ id: r.id, kind: r.kind, data: JSON.parse(r.data), updatedAt: r.updated_at, deleted: r.deleted === 1 }) as SyncRecord;

export type Pantry = PantryItem & { id: string };
export type LoggedEvent = PantryEvent & { id: string };
export interface Snapshot {
  pantry: Pantry[];
  events: LoggedEvent[];
}

const records = new Map<string, SyncRecord>();
for (const row of db.getAllSync<Row>('SELECT * FROM records WHERE deleted = 0')) records.set(row.id, fromRow(row));

const listeners = new Set<() => void>();
let dirtyListener: (() => void) | null = null;

function takeSnapshot(): Snapshot {
  const pantry: Pantry[] = [];
  const events: LoggedEvent[] = [];
  for (const r of records.values()) {
    if (r.kind === 'pantry') pantry.push({ ...r.data, id: r.id });
    else events.push({ ...r.data, id: r.id });
  }
  return { pantry, events: events.sort((a, b) => a.at - b.at) };
}

let snapshot = takeSnapshot();

function save(changes: SyncRecord[], dirty: boolean) {
  db.withTransactionSync(() => {
    for (const r of changes) {
      db.runSync(
        'INSERT OR REPLACE INTO records (id, kind, data, updated_at, deleted, dirty) VALUES (?, ?, ?, ?, ?, ?)',
        r.id, r.kind, JSON.stringify(r.data), r.updatedAt, r.deleted ? 1 : 0, dirty ? 1 : 0,
      );
    }
  });
  for (const r of changes) {
    if (r.deleted) records.delete(r.id);
    else records.set(r.id, r);
  }
  snapshot = takeSnapshot();
  listeners.forEach((listener) => listener());
}

export const newId = () => Crypto.randomUUID();
export const getSnapshot = () => snapshot;

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const useStore = () => useSyncExternalStore(subscribe, getSnapshot);

export function onDirty(listener: () => void) {
  dirtyListener = listener;
}

type Change =
  | { id: string; kind: 'pantry'; data: PantryItem; deleted?: boolean }
  | { id: string; kind: 'event'; data: PantryEvent; deleted?: boolean };

/** 변경을 저장하고, 되돌리는 함수를 돌려준다 */
export function commit(changes: Change[]): () => void {
  const before = changes.map((c) => records.get(c.id));
  const updatedAt = Date.now();
  save(changes.map((c) => ({ deleted: false, ...c, updatedAt }) as SyncRecord), true);
  dirtyListener?.();
  return () => {
    const at = Math.max(Date.now(), updatedAt + 1);
    save(changes.map((c, i) => ({ ...(before[i] ?? { ...c, deleted: true }), updatedAt: at }) as SyncRecord), true);
    dirtyListener?.();
  };
}

export function dirtyRecords(limit: number): SyncRecord[] {
  return db.getAllSync<Row>('SELECT * FROM records WHERE dirty = 1 ORDER BY updated_at LIMIT ?', limit).map(fromRow);
}

/** 보낸 뒤에 다시 수정된 기록은 그대로 dirty로 남긴다 */
export function markSent(sent: SyncRecord[]) {
  db.withTransactionSync(() => {
    for (const r of sent) db.runSync('UPDATE records SET dirty = 0 WHERE id = ? AND updated_at = ?', r.id, r.updatedAt);
  });
}

/** 서버 기록을 반영한다. 아직 보내지 않은 로컬 수정이 더 새로우면 로컬을 지킨다 */
export function applyRemote(remote: SyncRecord[]) {
  const accepted = remote.filter((r) => {
    const local = db.getFirstSync<Row>('SELECT * FROM records WHERE id = ?', r.id);
    if (!local) return true;
    if (local.dirty) return r.updatedAt > local.updated_at;
    return r.updatedAt !== local.updated_at || r.deleted !== (local.deleted === 1);
  });
  if (accepted.length > 0) save(accepted, false);
}

export function markAllDirty() {
  db.runSync('UPDATE records SET dirty = 1');
}

export function clearRecords() {
  db.runSync('DELETE FROM records');
  records.clear();
  snapshot = takeSnapshot();
  listeners.forEach((listener) => listener());
}

export const readMeta = (key: string) => db.getFirstSync<{ value: string }>('SELECT value FROM meta WHERE key = ?', key)?.value ?? null;
export function writeMeta(key: string, value: string | null) {
  if (value === null) db.runSync('DELETE FROM meta WHERE key = ?', key);
  else db.runSync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', key, value);
}
