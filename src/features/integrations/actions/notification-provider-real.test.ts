import { describe, expect, it, vi } from 'vitest';

import {
  CompositeNotificationProvider,
  ResendEmailProvider,
  WhatsAppCloudApiProvider,
} from './notification-provider-real';

describe('WhatsAppCloudApiProvider', () => {
  it('POSTs to the documented Graph API messages endpoint with a text payload', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const provider = new WhatsAppCloudApiProvider(
      'test-token',
      '1234567890',
      fetchMock as unknown as typeof fetch,
    );

    const result = await provider.send({
      channel: 'WHATSAPP',
      recipient: '+15551234567',
      message: 'Hi there',
    });

    expect(result.status).toBe('SENT');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://graph.facebook.com/v21.0/1234567890/messages',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
      }),
    );
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toMatchObject({
      messaging_product: 'whatsapp',
      to: '+15551234567',
      type: 'text',
      text: { body: 'Hi there' },
    });
  });

  it('reports FAILED when the API responds with a non-2xx status', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        text: async () => 'bad token',
      });
    const provider = new WhatsAppCloudApiProvider(
      'bad-token',
      '123',
      fetchMock as unknown as typeof fetch,
    );

    const result = await provider.send({ channel: 'WHATSAPP', recipient: '+1', message: 'x' });
    expect(result.status).toBe('FAILED');
  });

  it('reports FAILED without throwing when fetch itself rejects', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('network down'));
    const provider = new WhatsAppCloudApiProvider(
      'token',
      '123',
      fetchMock as unknown as typeof fetch,
    );

    const result = await provider.send({ channel: 'WHATSAPP', recipient: '+1', message: 'x' });
    expect(result.status).toBe('FAILED');
    expect(result.detail).toContain('network down');
  });
});

describe('ResendEmailProvider', () => {
  it('POSTs to the documented Resend emails endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const provider = new ResendEmailProvider(
      're_test_key',
      'noreply@example.com',
      fetchMock as unknown as typeof fetch,
    );

    const result = await provider.send({
      channel: 'EMAIL',
      recipient: 'guest@example.com',
      message: 'Body text',
    });

    expect(result.status).toBe('SENT');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer re_test_key' }),
      }),
    );
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toMatchObject({
      from: 'noreply@example.com',
      to: ['guest@example.com'],
      text: 'Body text',
    });
  });
});

describe('CompositeNotificationProvider', () => {
  it('routes WHATSAPP to the real whatsapp provider when configured', async () => {
    const whatsapp = { send: vi.fn().mockResolvedValue({ status: 'SENT' as const }) };
    const fallback = { send: vi.fn().mockResolvedValue({ status: 'SENT' as const }) };
    const composite = new CompositeNotificationProvider(whatsapp, null, fallback);

    await composite.send({ channel: 'WHATSAPP', recipient: '+1', message: 'hi' });

    expect(whatsapp.send).toHaveBeenCalledOnce();
    expect(fallback.send).not.toHaveBeenCalled();
  });

  it('falls back to the simulated provider for a channel with no real provider configured', async () => {
    const fallback = { send: vi.fn().mockResolvedValue({ status: 'SENT' as const }) };
    const composite = new CompositeNotificationProvider(null, null, fallback);

    await composite.send({ channel: 'SMS', recipient: '+1', message: 'hi' });

    expect(fallback.send).toHaveBeenCalledOnce();
  });

  it('falls back to simulated for EMAIL when only WhatsApp is configured', async () => {
    const whatsapp = { send: vi.fn().mockResolvedValue({ status: 'SENT' as const }) };
    const fallback = { send: vi.fn().mockResolvedValue({ status: 'SENT' as const }) };
    const composite = new CompositeNotificationProvider(whatsapp, null, fallback);

    await composite.send({ channel: 'EMAIL', recipient: 'a@b.com', message: 'hi' });

    expect(fallback.send).toHaveBeenCalledOnce();
    expect(whatsapp.send).not.toHaveBeenCalled();
  });
});
