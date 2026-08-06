import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import {
  generateTallyXml,
  logAccountingExport,
} from '@/features/integrations/actions/tally-export.action';
import { toExclusiveEnd } from '@/features/reports/lib/date-range';
import { fail } from '@/lib/api-response';

/**
 * Session-authenticated (not API-key) download endpoint — this is a
 * same-origin "click a button in the dashboard" export, not a third-party
 * integration surface, so it reuses the normal cookie session guard every
 * other dashboard page uses rather than the /api/v1 ApiKey scheme.
 */
export async function GET(request: NextRequest) {
  const organizationId = await requireActiveOrganizationId();

  const { searchParams } = new URL(request.url);
  const fromParam = searchParams.get('from');
  const toParam = searchParams.get('to');
  if (!fromParam || !toParam) {
    return fail('BAD_REQUEST', 'Both from and to date query params are required', undefined, 400);
  }

  const from = new Date(fromParam);
  const toInput = new Date(toParam);
  if (Number.isNaN(from.getTime()) || Number.isNaN(toInput.getTime())) {
    return fail('BAD_REQUEST', 'Invalid date', undefined, 400);
  }
  const to = toExclusiveEnd(toInput);

  const result = await generateTallyXml(organizationId, { from, to });
  if (!result.success || !result.xml) {
    return fail('GENERATION_FAILED', result.error ?? 'Failed to generate export', undefined, 500);
  }

  await logAccountingExport(organizationId, { from, to });

  return new NextResponse(result.xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Content-Disposition': `attachment; filename="tally-export-${fromParam}-to-${toParam}.xml"`,
    },
  });
}
