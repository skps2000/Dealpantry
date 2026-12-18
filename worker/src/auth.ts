import { createRemoteJWKSet, decodeJwt, jwtVerify, type JWTPayload } from 'jose';

const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));

/** Firebase ID 토큰을 검증하고 uid를 돌려준다. 유효하지 않으면 null */
export async function authenticate(request: Request, projectId: string): Promise<string | null> {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return null;
  const expected = { issuer: `https://securetoken.google.com/${projectId}`, audience: projectId };
  try {
    let payload: JWTPayload;
    if (projectId.startsWith('demo-')) {
      // Auth 에뮬레이터는 서명 없는 토큰을 준다. 로컬 주소로 들어온 요청에서만 허용한다.
      if (!['localhost', '127.0.0.1'].includes(new URL(request.url).hostname)) return null;
      payload = decodeJwt(token);
      if (payload.iss !== expected.issuer || payload.aud !== expected.audience || (payload.exp ?? 0) * 1000 < Date.now()) return null;
    } else {
      ({ payload } = await jwtVerify(token, JWKS, { ...expected, algorithms: ['RS256'] }));
    }
    return typeof payload.sub === 'string' && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}
