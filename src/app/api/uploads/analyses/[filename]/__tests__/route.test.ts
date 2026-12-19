import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/uploads/analyses/[filename]/route';

const { findFirst, canAccessAnalysisId, requireAdmin } = vi.hoisted(() => ({
  findFirst: vi.fn(), canAccessAnalysisId: vi.fn(), requireAdmin: vi.fn(),
}));

vi.mock('@/lib/db', () => ({ prisma: { analysis: { findFirst } } }));
vi.mock('@/server/services/AnalysisService', () => ({ AnalysisService: { canAccessAnalysisId } }));
vi.mock('@/server/middleware', () => ({ requireAdmin }));

describe('GET /api/uploads/analyses/[filename]', () => {
  it('returns 404 for non-subscribers requesting locked analysis media', async () => {
    findFirst.mockResolvedValueOnce({ id: 'analysis-1', mediaUrl: '/api/uploads/analyses/1-00000000-0000-4000-8000-000000000000.jpg' });
    canAccessAnalysisId.mockResolvedValueOnce(false);
    const request = new NextRequest('http://localhost/api/uploads/analyses/1-00000000-0000-4000-8000-000000000000.jpg');

    const response = await GET(request, { params: Promise.resolve({ filename: '1-00000000-0000-4000-8000-000000000000.jpg' }) });

    expect(response.status).toBe(404);
    expect(canAccessAnalysisId).toHaveBeenCalledWith('analysis-1', undefined);
  });
});
