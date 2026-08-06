import { describe, expect, it, vi } from 'vitest';

import { AnthropicNarrationProvider, TemplateNarrationProvider } from './ai-provider';

const SAMPLE_SUMMARY = {
  from: '2026-07-01',
  to: '2026-08-01',
  combinedRevenue: 12345.67,
  hotelOccupancyRatePercent: 72.5,
  restaurantAverageOrderValue: 24.5,
  activeCrmCustomers: 88,
  topConsumedItems: [
    { name: 'Basmati Rice', quantity: 120 },
    { name: 'Chicken Breast', quantity: 90 },
  ],
  lowStockItemCount: 3,
  outstandingReceivables: 4200,
};

describe('AnthropicNarrationProvider', () => {
  it('calls the injected client with the model, prompt, and JSON-serialized context, returning the text block', async () => {
    const createMock = vi.fn().mockResolvedValue({
      content: [{ type: 'text', text: 'Revenue is up this month.' }],
    });
    const provider = new AnthropicNarrationProvider('test-key', {
      messages: { create: createMock },
    } as never);

    const result = await provider.narrate('How are we doing?', { summary: SAMPLE_SUMMARY });

    expect(result).toEqual({ success: true, text: 'Revenue is up this month.' });
    expect(createMock).toHaveBeenCalledOnce();
    const call = createMock.mock.calls[0][0];
    expect(call.model).toBe('claude-haiku-4-5');
    expect(call.messages).toEqual([{ role: 'user', content: 'How are we doing?' }]);
    expect(call.system).toContain('12345.67');
    expect(call.system).toContain('Basmati Rice');
  });

  it('reports failure without throwing when the API response has no text block', async () => {
    const createMock = vi.fn().mockResolvedValue({ content: [{ type: 'tool_use' }] });
    const provider = new AnthropicNarrationProvider('test-key', {
      messages: { create: createMock },
    } as never);

    const result = await provider.narrate('hi', {});
    expect(result.success).toBe(false);
    expect(result.error).toBeTruthy();
  });

  it('reports failure without throwing when the API call rejects', async () => {
    const createMock = vi.fn().mockRejectedValue(new Error('rate limited'));
    const provider = new AnthropicNarrationProvider('test-key', {
      messages: { create: createMock },
    } as never);

    const result = await provider.narrate('hi', {});
    expect(result).toEqual({ success: false, error: 'rate limited' });
  });
});

describe('TemplateNarrationProvider', () => {
  it('renders a deterministic narrative purely from the summary numbers', async () => {
    const provider = new TemplateNarrationProvider();
    const result = await provider.narrate('anything the user asked', { summary: SAMPLE_SUMMARY });

    expect(result.success).toBe(true);
    expect(result.text).toContain('2026-07-01 to 2026-08-01');
    expect(result.text).toContain('$12345.67');
    expect(result.text).toContain('72.5%');
    expect(result.text).toContain('3 inventory items at or below reorder level');
    expect(result.text).toContain('Basmati Rice (120)');
  });

  it('ignores the prompt entirely — same context always produces the same text', async () => {
    const provider = new TemplateNarrationProvider();
    const a = await provider.narrate('What is my revenue?', { summary: SAMPLE_SUMMARY });
    const b = await provider.narrate('Tell me a joke instead', { summary: SAMPLE_SUMMARY });
    expect(a.text).toBe(b.text);
  });

  it('says no data was available when context has no summary', async () => {
    const provider = new TemplateNarrationProvider();
    const result = await provider.narrate('hi', {});
    expect(result).toEqual({
      success: true,
      text: 'No business data was available to summarize for this period.',
    });
  });

  it('reports zero low-stock items in singular-safe language', async () => {
    const provider = new TemplateNarrationProvider();
    const result = await provider.narrate('hi', {
      summary: { ...SAMPLE_SUMMARY, lowStockItemCount: 0 },
    });
    expect(result.text).toContain('No inventory items are currently low on stock.');
  });
});
