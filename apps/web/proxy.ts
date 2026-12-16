import { NextResponse, type NextRequest } from 'next/server';

/**
 * Serves the API under /api on the web app's own origin, so the session cookie is
 * first-party and no CORS is needed. The API does all authentication.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  return NextResponse.rewrite(
    new URL(pathname.replace(/^\/api/, '') + search, process.env.API_URL),
  );
}

export const config = { matcher: '/api/:path+' };
