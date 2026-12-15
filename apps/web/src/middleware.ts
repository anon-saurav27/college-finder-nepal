import { NextRequest, NextResponse } from 'next/server';

const portalRoles: Record<string, string> = {
  student: 'USER', college: 'COLLEGE', university: 'UNIVERSITY', admin: 'ADMIN',
};

export async function middleware(request: NextRequest) {
  const portal = request.nextUrl.pathname.split('/')[2];
  const required = portalRoles[portal];
  if (!required) return NextResponse.next();

  const session = request.cookies.get('cn_refresh_token');
  if (session) {
    const backend = process.env.BACKEND_INTERNAL_URL || 'http://localhost:4000';
    try {
      const response = await fetch(new URL('/api/v1/auth/dashboard-role', backend), {
        headers: { Cookie: `cn_refresh_token=${encodeURIComponent(session.value)}` },
        cache: 'no-store',
      });
      if (response.ok) {
        const { role } = await response.json();
        if (role === required || (role === 'ADMIN' && ['college', 'university'].includes(portal))) {
          return NextResponse.next();
        }
      }
      if (response.status >= 500 || response.status === 429) throw new Error();
    } catch {
      return new NextResponse('Dashboard sign-in is temporarily unavailable. Please try again.', {
        status: 503, headers: { 'Cache-Control': 'private, no-store' },
      });
    }
  }
  const redirect = NextResponse.redirect(new URL(`/login/${portal}`, request.url));
  redirect.headers.set('Cache-Control', 'private, no-store');
  return redirect;
}

export const config = { matcher: ['/dashboard/:path*'] };
