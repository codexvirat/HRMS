'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId, requireSession } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';

import { getBusinessSummary, trailingDateRange } from '../data/business-summary';
import type { ChatMessageView } from '../data/chat-history';
import { getActiveNarrationProvider, isAiConfigured } from '../infrastructure/ai-provider';
import { chatMessageSchema } from '../schemas/chat-message.schema';

export interface SendChatMessageResult {
  success: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
  userMessage?: ChatMessageView;
  assistantMessage?: ChatMessageView;
}

// Grounds the chatbot in a rolling window of recent numbers rather than
// requiring the user to pick a date range for a conversational assistant —
// "today"-scoped would often be nearly empty (few reservations/orders close
// on any single day), so a 30-day trailing window is the smallest range
// still likely to have meaningful data.
const CHAT_CONTEXT_WINDOW_DAYS = 30;

const NOT_CONFIGURED_PREFIX =
  "The AI assistant isn't configured yet — ask an administrator to set ANTHROPIC_API_KEY to enable full AI-powered answers. In the meantime, here is a plain numbers snapshot of your business:\n\n";

function toView(row: {
  id: string;
  role: string;
  content: string;
  createdAt: Date;
}): ChatMessageView {
  return {
    id: row.id,
    role: row.role as 'USER' | 'ASSISTANT',
    content: row.content,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Persists the user's message, assembles this org's real business-summary
 * context, calls the AI provider (or, when ANTHROPIC_API_KEY is unset,
 * produces an honest "not configured" message plus a template snapshot of
 * real numbers — never a crash, never a fabricated answer), persists the
 * assistant's reply, and returns both messages for the client to append.
 */
export async function sendChatMessage(
  _prev: SendChatMessageResult | null,
  formData: FormData,
): Promise<SendChatMessageResult> {
  const organizationId = await requireActiveOrganizationId();
  const session = await requireSession();

  const parsed = chatMessageSchema.safeParse({ message: formData.get('message') });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const userRow = await prisma.aiChatMessage.create({
    data: {
      organizationId,
      userId: session.user.id,
      role: 'USER',
      content: parsed.data.message,
    },
  });

  const summary = await getBusinessSummary(
    organizationId,
    trailingDateRange(CHAT_CONTEXT_WINDOW_DAYS),
  );

  const configured = isAiConfigured();
  const provider = getActiveNarrationProvider();
  const result = await provider.narrate(parsed.data.message, { summary });

  let replyText: string;
  if (!configured) {
    replyText = `${NOT_CONFIGURED_PREFIX}${result.text ?? ''}`;
  } else if (result.success && result.text) {
    replyText = result.text;
  } else {
    replyText = `The AI assistant hit an error answering that (${result.error ?? 'unknown error'}). Please try again shortly.`;
  }

  const assistantRow = await prisma.aiChatMessage.create({
    data: {
      organizationId,
      userId: session.user.id,
      role: 'ASSISTANT',
      content: replyText,
    },
  });

  revalidatePath('/ai');

  return { success: true, userMessage: toView(userRow), assistantMessage: toView(assistantRow) };
}

export async function clearChatHistory(): Promise<{ success: boolean }> {
  const organizationId = await requireActiveOrganizationId();
  const session = await requireSession();

  await prisma.aiChatMessage.deleteMany({ where: { organizationId, userId: session.user.id } });
  revalidatePath('/ai');
  return { success: true };
}
