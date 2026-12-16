import { GET } from '@/app/api/health/route';
import { describe, expect, it } from 'vitest';

describe('GET /api/health', () => {
  it('returns a successful health payload without checking external services', async () => {
    const response = GET();
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      success: true,
      data: {
        status: 'ok',
        uptimeSeconds: expect.any(Number),
      },
    });
    expect(Number.isNaN(Date.parse(payload.data.timestamp))).toBe(false);
  });
});
