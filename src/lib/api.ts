import type { DealsResponse, LatestResponse, SyncRequest, SyncResponse } from '../../shared/types';
import { API_URL } from './config';
import { idToken } from './firebase';

const TIMEOUT_MS = 12_000;

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`API ${status}`);
  }
}

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${API_URL}${path}`, { ...init, signal: controller.signal });
    if (!response.ok) throw new ApiError(response.status);
    return response;
  } finally {
    clearTimeout(timer);
  }
}

const authorized = async () => ({ authorization: `Bearer ${await idToken()}` });

export async function fetchDeals(): Promise<DealsResponse> {
  return (await request('/v1/deals')).json();
}

export async function fetchLatest(): Promise<LatestResponse> {
  return (await request('/v1/deals/latest')).json();
}

export async function postSync(body: SyncRequest): Promise<SyncResponse> {
  const headers = { ...(await authorized()), 'content-type': 'application/json' };
  return (await request('/v1/sync', { method: 'POST', headers, body: JSON.stringify(body) })).json();
}

export async function deleteServerData(): Promise<void> {
  await request('/v1/me', { method: 'DELETE', headers: await authorized() });
}
