import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/subscriptions/route';
import { SubscriptionService } from '@/server/services/SubscriptionService';

vi.mock('@/server/middleware', () => ({
  requireAuth: vi.fn().mockResolvedValue({ user: { id: 'user-1' } }),
  successResponse: (data: unknown, message: string, status = 200) => Response.json({ success: true, data, message }, { status }),
  handleError: (error: unknown) => Response.json({ error: String(error) }, { status: 500 }),
}));

vi.mock('@/server/services/SubscriptionService', () => ({
  SubscriptionService: { getUserSubscriptions: vi.fn(), createSubscription: vi.fn() },
}));

describe('POST /api/subscriptions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fails closed until payment verification is wired and never grants access', async () => {
    const request = new NextRequest('http://localhost/api/subscriptions', {
      method: 'POST',
      body: JSON.stringify({ planId: 'vip-plan' }),
      headers: { 'content-type': 'application/json' },
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(response.status).toBe(503);
    expect(payload.code).toBe('PAYMENT_UNAVAILABLE');
    expect(SubscriptionService.createSubscription).not.toHaveBeenCalled();
  });
});
