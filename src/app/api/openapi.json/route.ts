import { NextResponse } from 'next/server';

import { getOpenApiSpec } from '@/features/marketing/data/openapi-spec';

/** Public — this is API documentation, not a data endpoint, so it needs no auth. */
export async function GET() {
  return NextResponse.json(getOpenApiSpec());
}
