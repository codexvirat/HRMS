import { NextResponse } from 'next/server';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getSignedDownloadUrl } from '@/core/infrastructure/storage/s3-client';
import { prisma } from '@/core/infrastructure/db/prisma';
import { fail } from '@/lib/api-response';

/**
 * Session-authenticated redirect to a short-lived signed S3 URL — receipts
 * are private financial documents, never given a permanent public link.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const organizationId = await requireActiveOrganizationId();
  const { id } = await params;

  const expense = await prisma.expense.findFirst({
    where: { id, organizationId },
    select: { receiptKey: true },
  });
  if (!expense?.receiptKey) {
    return fail('NOT_FOUND', 'No receipt attached to this expense', undefined, 404);
  }

  const url = await getSignedDownloadUrl(expense.receiptKey);
  return NextResponse.redirect(url);
}
