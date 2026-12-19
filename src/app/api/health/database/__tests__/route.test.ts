import { beforeEach, describe, expect, it, vi } from 'vitest';

const queryRaw = vi.hoisted(() => vi.fn());
vi.mock('@/lib/db', () => ({ prisma: { $queryRaw: queryRaw } }));

import { GET } from '@/app/api/health/database/route';

describe('GET /api/health/database', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.DATABASE_URL = 'postgresql://secret-user:secret-password@private-db.example:5432/advisor';
  });

  it('returns only connection state and latency, without database details', async () => {
    queryRaw.mockResolvedValueOnce([{ '?column?': 1 }]);
    const response = await GET();
    const payload = await response.json();
    expect(response.status).toBe(200);
    expect(payload.data).toEqual({ connected: true, latencyMs: expect.any(Number) });
    expect(JSON.stringify(payload)).not.toContain('private-db.example');
    expect(JSON.stringify(payload)).not.toContain('secret-password');
  });

  it('does not disclose infrastructure details when the connection fails', async () => {
    queryRaw.mockRejectedValueOnce(new Error('private-db.example connection refused'));
    const response = await GET();
    const payload = await response.json();
    expect(response.status).toBe(503);
    expect(payload.data).toEqual({ connected: false, latencyMs: expect.any(Number) });
    expect(JSON.stringify(payload)).not.toContain('private-db.example');
  });
});
