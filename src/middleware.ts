import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Security headers are applied globally via next.config.ts's headers() —
// nothing to duplicate here. This middleware is the future home of tenant
// resolution.
export function middleware(request: NextRequest) {
  // TODO(auth phase): resolve the organization from the request Host header
  // (subdomain -> Organization.slug) and attach it to the request, once
  // Organization<->subdomain mapping and auth sessions exist.
  void request;

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
