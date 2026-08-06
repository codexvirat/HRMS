'use server';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { resolveDateRange } from '@/features/reports/lib/date-range';

import { getBusinessSummary } from '../data/business-summary';
import {
  getActiveNarrationProvider,
  isAiConfigured,
  TemplateNarrationProvider,
} from '../infrastructure/ai-provider';

export interface NarrativeState {
  success: boolean;
  text?: string;
  /** Which provider actually produced `text` — always shown in the UI so the source is never ambiguous. */
  source?: 'ai' | 'template';
  error?: string;
}

const NARRATIVE_PROMPT =
  'Write a short (3-6 sentence) plain-English business summary for the general manager of this hotel/restaurant, based only on the numbers below. Call out anything that looks like a risk (e.g. low stock, high receivables, falling occupancy) or an opportunity, but only if the data actually supports it.';

/**
 * Assembles the business-summary context for the requested date range and
 * narrates it — via the real Anthropic provider when configured, or the
 * deterministic template narrator otherwise. If the real provider fails at
 * runtime it degrades to the template rather than showing a dead end, and
 * the UI is told which source actually produced the text either way. This
 * one does not persist its output — a report narrative can simply be
 * regenerated on demand.
 */
export async function generateNarrative(
  _prev: NarrativeState | null,
  formData: FormData,
): Promise<NarrativeState> {
  const organizationId = await requireActiveOrganizationId();

  const fromInput = formData.get('from');
  const toInput = formData.get('to');
  const { range } = resolveDateRange(
    typeof fromInput === 'string' && fromInput ? fromInput : undefined,
    typeof toInput === 'string' && toInput ? toInput : undefined,
  );

  const summary = await getBusinessSummary(organizationId, range);

  const configured = isAiConfigured();
  const provider = getActiveNarrationProvider();
  const result = await provider.narrate(NARRATIVE_PROMPT, { summary });

  if (configured && result.success && result.text) {
    return { success: true, text: result.text, source: 'ai' };
  }

  const fallback = configured
    ? await new TemplateNarrationProvider().narrate(NARRATIVE_PROMPT, { summary })
    : result;

  return {
    success: true,
    text: fallback.text ?? 'No data available to summarize for this period.',
    source: 'template',
    error: configured ? result.error : undefined,
  };
}
