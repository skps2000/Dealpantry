import { CATEGORIES } from '../../shared/catalog';
import { SYNC_LIMIT, type SyncRecord, type SyncRequest, type SyncResponse } from '../../shared/types';

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown, max: number) => typeof v === 'string' && v.length > 0 && v.length <= max;
const isAmount = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1e8;
const isTime = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const nullable = (check: (v: unknown) => boolean) => (v: unknown) => v === null || check(v);
const oneOf = (...values: string[]) => (v: unknown) => typeof v === 'string' && values.includes(v);

const common = { name: (v: unknown) => isText(v, 80), itemKey: nullable((v) => isText(v, 40)), basis: oneOf('g', 'ml', 'ea'), amount: isAmount };
const SHAPES: Record<string, Record<string, (v: unknown) => boolean>> = {
  pantry: {
    ...common, category: oneOf(...CATEGORIES), storage: oneOf('fridge', 'freezer', 'room'), initialAmount: isAmount,
    purchasedAt: isTime, expiresAt: nullable(isTime), price: nullable(isAmount), dealId: nullable((v) => isText(v, 64)),
  },
  event: { ...common, type: oneOf('purchase', 'consume', 'discard'), pantryId: (v) => isText(v, 64), value: nullable(isAmount), at: isTime },
};

function parseRecord(value: unknown): SyncRecord | null {
  if (!isObject(value) || !isText(value.id, 64) || !isTime(value.updatedAt) || typeof value.deleted !== 'boolean') return null;
  const shape = typeof value.kind === 'string' && Object.hasOwn(SHAPES, value.kind) ? SHAPES[value.kind] : undefined;
  const { data } = value;
  if (!shape || !isObject(data) || !Object.entries(shape).every(([key, check]) => check(data[key]))) return null;
  // 정의된 필드만 저장한다
  const clean = Object.fromEntries(Object.keys(shape).map((key) => [key, data[key]]));
  return { id: value.id, kind: value.kind, data: clean, updatedAt: value.updatedAt, deleted: value.deleted } as unknown as SyncRecord;
}

export function parseSyncRequest(body: unknown): SyncRequest | null {
  if (!isObject(body) || !isTime(body.since) || !Array.isArray(body.changes) || body.changes.length > SYNC_LIMIT) return null;
  const changes = body.changes.map(parseRecord);
  return changes.every((c) => c !== null) ? { since: body.since as number, changes } : null;
}

interface RecordRow { id: string; kind: string; data: string; updated_at: number; deleted: number; seq: number }

export async function sync(db: D1Database, uid: string, { since, changes }: SyncRequest): Promise<SyncResponse> {
  // 기기 시계가 앞서 있으면 이후 수정이 계속 밀리므로 서버 시각으로 제한한다
  const now = Date.now();
  if (changes.length > 0) {
    // 변경분을 JSON 하나로 넘겨 쿼리 1개로 처리한다 (D1 무료 한도: 요청당 쿼리 50개)
    const payload = JSON.stringify(changes.map((c) => ({ ...c, data: JSON.stringify(c.data), updatedAt: Math.min(c.updatedAt, now), deleted: c.deleted ? 1 : 0 })));
    await db
      .prepare(
        `INSERT INTO records (uid, id, kind, data, updated_at, deleted, seq)
         SELECT ?1, value ->> 'id', value ->> 'kind', value ->> 'data', value ->> 'updatedAt', value ->> 'deleted',
           (SELECT COALESCE(MAX(seq), 0) FROM records WHERE uid = ?1) + key + 1
         FROM json_each(?2) WHERE true
         ON CONFLICT (uid, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, deleted = excluded.deleted, seq = excluded.seq
         WHERE excluded.updated_at > records.updated_at AND excluded.kind = records.kind`,
      )
      .bind(uid, payload)
      .run();
  }
  const { results } = await db
    .prepare('SELECT id, kind, data, updated_at, deleted, seq FROM records WHERE uid = ? AND seq > ? ORDER BY seq LIMIT ?')
    .bind(uid, since, SYNC_LIMIT + 1)
    .all<RecordRow>();
  const page = results.slice(0, SYNC_LIMIT);
  return {
    cursor: page.at(-1)?.seq ?? since,
    hasMore: results.length > SYNC_LIMIT,
    records: page.map((r) => ({ id: r.id, kind: r.kind, data: JSON.parse(r.data), updatedAt: r.updated_at, deleted: r.deleted === 1 }) as SyncRecord),
  };
}
