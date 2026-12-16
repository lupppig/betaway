import 'server-only';
import { cookies } from 'next/headers';

/** Calls the API while rendering a page, as the user who asked for the page. */
export async function fetchApi(path: string, body?: object): Promise<Response> {
  return fetch(new URL(path, process.env.API_URL), {
    method: body ? 'POST' : 'GET',
    headers: {
      cookie: (await cookies()).toString(),
      ...(body && { 'Content-Type': 'application/json' }),
    },
    ...(body && { body: JSON.stringify(body) }),
    cache: 'no-store',
    signal: AbortSignal.timeout(5_000),
  });
}
