// Real adapter + deterministic fallback for AI narration/chat — mirrors the
// exact "real adapter + simulated fallback, selected by env presence" shape
// established in Phase 8/11 (see
// src/features/crm/infrastructure/notification-provider.ts and
// src/features/integrations/actions/notification-provider-real.ts's
// getActiveNotificationProvider()). Selection is gated on ANTHROPIC_API_KEY
// (src/lib/env.ts) exactly like those Stripe/Razorpay/WhatsApp/Resend
// adapters are gated on their own env vars.
//
// Model: claude-haiku-4-5 — deliberately the fastest/cheapest current
// Anthropic model, not claude-opus-5. Narrating a business summary and
// answering a grounded question about this org's own numbers are short,
// low-latency, low-complexity tasks well within Haiku's capability, and a
// SaaS feature like this should default to the cheapest model that reliably
// does the job rather than the most capable one.
import Anthropic from '@anthropic-ai/sdk';

import { env } from '@/lib/env';

const MODEL = 'claude-haiku-4-5';
const MAX_TOKENS = 1024;

export interface AiNarrationResult {
  success: boolean;
  text?: string;
  error?: string;
}

export interface AiNarrationProvider {
  narrate(prompt: string, context: Record<string, unknown>): Promise<AiNarrationResult>;
}

function buildSystemPrompt(context: Record<string, unknown>): string {
  return [
    'You are the AI assistant embedded in a multi-tenant hotel/restaurant management platform.',
    "Answer using ONLY the JSON business data below — it is this organization's real, current numbers.",
    'Never invent figures that are not present in the data. If the data does not cover what was asked, say so plainly rather than guessing.',
    'Keep responses concise, plain-English, and business-relevant — a busy manager should be able to read it in a few seconds.',
    '',
    'Business data (JSON):',
    JSON.stringify(context, null, 2),
  ].join('\n');
}

/**
 * Real implementation — calls the Anthropic Messages API. Never throws;
 * API/network failures surface as `{success: false, error}`. Takes the SDK
 * client as an injectable dependency (defaulting to a real one constructed
 * from `apiKey`) so tests can mock the SDK boundary directly — the same
 * "inject the network boundary" pattern
 * notification-provider-real.ts uses for `fetch`.
 */
export class AnthropicNarrationProvider implements AiNarrationProvider {
  private readonly client: Pick<Anthropic, 'messages'>;

  constructor(apiKey: string, client?: Pick<Anthropic, 'messages'>) {
    this.client = client ?? new Anthropic({ apiKey });
  }

  async narrate(prompt: string, context: Record<string, unknown>): Promise<AiNarrationResult> {
    try {
      const response = await this.client.messages.create({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        system: buildSystemPrompt(context),
        messages: [{ role: 'user', content: prompt }],
      });

      const textBlock = response.content.find((block) => block.type === 'text') as
        { type: 'text'; text: string } | undefined;

      if (!textBlock) {
        return { success: false, error: 'The AI response contained no text content.' };
      }
      return { success: true, text: textBlock.text };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Anthropic API request failed.',
      };
    }
  }
}

interface BusinessSummaryLike {
  from: string;
  to: string;
  combinedRevenue: number;
  hotelOccupancyRatePercent: number;
  restaurantAverageOrderValue: number;
  activeCrmCustomers: number;
  topConsumedItems: { name: string; quantity: number }[];
  lowStockItemCount: number;
  outstandingReceivables: number;
}

function isBusinessSummaryLike(value: unknown): value is BusinessSummaryLike {
  return (
    typeof value === 'object' &&
    value !== null &&
    'combinedRevenue' in value &&
    'hotelOccupancyRatePercent' in value
  );
}

function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

function renderTemplateNarrative(summary: BusinessSummaryLike): string {
  const lines: string[] = [
    `Business snapshot for ${summary.from} to ${summary.to}:`,
    `- Combined revenue (hotel + restaurant): ${formatCurrency(summary.combinedRevenue)}`,
    `- Hotel occupancy rate: ${summary.hotelOccupancyRatePercent.toFixed(1)}%`,
    `- Restaurant average order value: ${formatCurrency(summary.restaurantAverageOrderValue)}`,
    `- Active CRM customers: ${summary.activeCrmCustomers}`,
    `- Outstanding receivables: ${formatCurrency(summary.outstandingReceivables)}`,
    summary.lowStockItemCount > 0
      ? `- ${summary.lowStockItemCount} inventory item${summary.lowStockItemCount === 1 ? '' : 's'} at or below reorder level.`
      : '- No inventory items are currently low on stock.',
  ];

  if (summary.topConsumedItems.length > 0) {
    const top = summary.topConsumedItems
      .slice(0, 3)
      .map((item) => `${item.name} (${item.quantity})`)
      .join(', ');
    lines.push(`- Top consumed items: ${top}.`);
  }

  return lines.join('\n');
}

/**
 * Honest, non-LLM fallback used whenever ANTHROPIC_API_KEY is unset, or if
 * the real provider fails at runtime. Ignores `prompt` — there is no way to
 * answer an arbitrary free-text question without an LLM — and instead
 * narrates the supplied business-summary context purely from its numbers.
 * Still genuinely useful: every line is a real figure from this org's own
 * data (see business-summary.ts), just not phrased by a language model.
 */
export class TemplateNarrationProvider implements AiNarrationProvider {
  async narrate(_prompt: string, context: Record<string, unknown>): Promise<AiNarrationResult> {
    const summary = context.summary;
    if (!isBusinessSummaryLike(summary)) {
      return {
        success: true,
        text: 'No business data was available to summarize for this period.',
      };
    }
    return { success: true, text: renderTemplateNarrative(summary) };
  }
}

/** Whether the real Anthropic-backed provider is active. */
export function isAiConfigured(): boolean {
  return Boolean(env.ANTHROPIC_API_KEY);
}

/** Selector mirroring getActiveNotificationProvider() from Phase 11. */
export function getActiveNarrationProvider(): AiNarrationProvider {
  if (env.ANTHROPIC_API_KEY) {
    return new AnthropicNarrationProvider(env.ANTHROPIC_API_KEY);
  }
  return new TemplateNarrationProvider();
}
