import { authenticate } from './auth';
import { collect } from './collect';
import { listDeals } from './deals';
import { parseSyncRequest, sync } from './sync';

const MAX_BODY = 512 * 1024;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
const error = (status: number, code: string) => json({ error: code }, status);

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  switch (`${request.method} ${url.pathname}`) {
    case 'GET /v1/deals':
      return json(await listDeals(env.DB), 200, { 'cache-control': 'public, max-age=60' });

    case 'POST /v1/sync': {
      const uid = await authenticate(request, env.FIREBASE_PROJECT_ID);
      if (!uid) return error(401, 'unauthenticated');
      const text = await request.text();
      if (text.length > MAX_BODY) return error(413, 'too-large');
      let body: unknown;
      try {
        body = JSON.parse(text);
      } catch {
        return error(400, 'invalid-request');
      }
      const parsed = parseSyncRequest(body);
      return parsed ? json(await sync(env.DB, uid, parsed)) : error(400, 'invalid-request');
    }

    case 'DELETE /v1/me': {
      const uid = await authenticate(request, env.FIREBASE_PROJECT_ID);
      if (!uid) return error(401, 'unauthenticated');
      await env.DB.prepare('DELETE FROM records WHERE uid = ?').bind(uid).run();
      return new Response(null, { status: 204 });
    }

    default:
      return error(404, 'not-found');
  }
}

export default {
  async fetch(request, env) {
    try {
      return await route(request, env);
    } catch (e) {
      console.error('요청 처리 실패', new URL(request.url).pathname, e);
      return error(500, 'internal');
    }
  },
  async scheduled(_controller, env) {
    // 실패하면 예외를 그대로 던져 Cloudflare 크론 기록에 실패로 남긴다
    const result = await collect(env.DB);
    console.log('수집 완료', result);
  },
} satisfies ExportedHandler<Env>;
