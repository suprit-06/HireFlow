export type GetToken = () => Promise<string | null>;

export function apiOrigin() {
  const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
  const url = new URL(base);
  const local = ['http://localhost:8000', 'http://127.0.0.1:8000'].includes(base);
  if (base !== url.origin || (!local && url.protocol !== 'https:')) {
    throw new Error('Configure an HTTPS API origin without a path or trailing slash.');
  }
  return base;
}

export async function sessionFetch(getToken: GetToken, path: string, init: RequestInit) {
  const token = await getToken();
  if (!token) throw new Error('Please sign in again to continue.');
  const headers = new Headers(init.headers);
  headers.set('Authorization', 'Bearer ' + token);
  return fetch(apiOrigin() + path, {
    ...init, headers, credentials: 'omit', redirect: 'error', cache: 'no-store',
  }).catch(() => { throw new Error('Cannot reach HireFlow. Please try again.'); });
}
