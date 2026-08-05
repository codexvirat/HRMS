'use server';

import { revalidatePath } from 'next/cache';

import { logAudit } from '@/core/infrastructure/auth/audit-log';
import { requireActiveOrganizationId, requireSession } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { generateApiKey } from '../data/api-key-hash';
import { createApiKeySchema } from '../schemas/api-key.schema';
import type { ActionResult } from './action-result';

export interface CreateApiKeyResult extends ActionResult {
  /** Shown to the user exactly once — never persisted, never retrievable again. */
  plaintextKey?: string;
}

export async function createApiKey(
  _prev: CreateApiKeyResult | null,
  formData: FormData,
): Promise<CreateApiKeyResult> {
  const organizationId = await requireActiveOrganizationId();
  const session = await requireSession();

  const parsed = createApiKeySchema.safeParse({ name: formData.get('name') });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { plaintext, keyPrefix, keyHash } = generateApiKey();

  const apiKey = await prisma.apiKey.create({
    data: { organizationId, name: parsed.data.name, keyPrefix, keyHash },
  });

  await logAudit({
    action: 'api_key.created',
    entityType: 'ApiKey',
    entityId: apiKey.id,
    organizationId,
    userId: session.user.id,
    metadata: { name: parsed.data.name, keyPrefix },
  });

  revalidatePath('/admin/api-keys');
  return { success: true, plaintextKey: plaintext };
}

export async function revokeApiKey(apiKeyId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();
  const session = await requireSession();

  const apiKey = await prisma.apiKey.findFirst({ where: { id: apiKeyId, organizationId } });
  if (!apiKey) {
    return { success: false, error: 'API key not found.' };
  }
  if (apiKey.revokedAt) {
    return { success: false, error: 'This API key is already revoked.' };
  }

  await prisma.apiKey.update({ where: { id: apiKeyId }, data: { revokedAt: new Date() } });

  await logAudit({
    action: 'api_key.revoked',
    entityType: 'ApiKey',
    entityId: apiKeyId,
    organizationId,
    userId: session.user.id,
    metadata: { name: apiKey.name },
  });

  revalidatePath('/admin/api-keys');
  return { success: true };
}
