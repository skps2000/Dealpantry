import { authenticate } from './auth';
import { collect, collectActor } from './collect';
import { latest, listDeals } from './deals';
import { parseSyncRequest, sync } from './sync';

declare global {
  interface Env {
    /** Apify 읽기용 토큰. `wrangler secret put APIFY_TOKEN`으로 넣는다. 없으면 actor 결과를 쓰지 않는다 */
    APIFY_TOKEN?: string;
  }
}

/** wrangler.jsonc의 두 번째 크론과 같아야 한다 */
const ACTOR_CRON = '7-59/15 * * * *';

const MAX_BODY = 512 * 1024;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
const error = (status: number, code: string) => json({ error: code }, status);

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  switch (`${request.method} ${url.pathname}`) {
    case 'GET /v1/deals':
      return json(await listDeals(env.DB), 200, { 'cache-control': 'public, max-age=60' });

    // 앱이 켜져 있는 동안 1분마다 부른다. 목록 전체를 읽지 않는다
    case 'GET /v1/deals/latest':
      return json(await latest(env.DB));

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
  async scheduled(controller, env) {
    // 실패하면 예외를 그대로 던져 Cloudflare 크론 기록에 실패로 남긴다
    if (controller.cron === ACTOR_CRON) {
      if (!env.APIFY_TOKEN) return;
      console.log('수집 완료', await collectActor(env.DB, env.APIFY_TOKEN, env.VERSION.id));
      return;
    }
    const result = await collect(env.DB, controller.scheduledTime, env.VERSION.id);
    console.log('수집 완료', result);
  },
} satisfies ExportedHandler<Env>;
