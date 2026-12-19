import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/uploads/analyses/[filename]/route';

const { findFirst, canAccessAnalysisId, requireAdmin, getOptionalAuthPayload, access, stat, createReadStream } = vi.hoisted(() => ({
  findFirst: vi.fn(), canAccessAnalysisId: vi.fn(), requireAdmin: vi.fn(), getOptionalAuthPayload: vi.fn().mockResolvedValue(null), access: vi.fn(), stat: vi.fn(), createReadStream: vi.fn(),
}));

vi.mock('@/lib/db', () => ({ prisma: { analysis: { findFirst } } }));
vi.mock('@/server/services/AnalysisService', () => ({ AnalysisService: { canAccessAnalysisId } }));
vi.mock('@/server/middleware', () => ({ requireAdmin, getOptionalAuthPayload }));
vi.mock('node:fs/promises', () => ({ access, stat }));
vi.mock('node:fs', () => ({ createReadStream }));

describe('GET /api/uploads/analyses/[filename]', () => {
  it('returns 404 for non-subscribers requesting locked analysis media', async () => {
    findFirst.mockResolvedValueOnce({ id: 'analysis-1', mediaUrl: '/api/uploads/analyses/1-00000000-0000-4000-8000-000000000000.jpg', accessLevel: 'subscription', isLocked: true });
    canAccessAnalysisId.mockResolvedValueOnce(false);
    const request = new NextRequest('http://localhost/api/uploads/analyses/1-00000000-0000-4000-8000-000000000000.jpg');

    const response = await GET(request, { params: Promise.resolve({ filename: '1-00000000-0000-4000-8000-000000000000.jpg' }) });

    expect(response.status).toBe(404);
    expect(canAccessAnalysisId).toHaveBeenCalledWith('analysis-1', undefined);
  });

  it('streams requested byte ranges and disables caching for protected media', async () => {
    const { Readable } = await import('node:stream');
    findFirst.mockResolvedValueOnce({ id: 'analysis-1', mediaUrl: '/api/uploads/analyses/1-00000000-0000-4000-8000-000000000000.mp4', accessLevel: 'subscription', isLocked: true });
    getOptionalAuthPayload.mockResolvedValueOnce({ userId: 'user-1' });
    canAccessAnalysisId.mockResolvedValueOnce(true);
    access.mockResolvedValueOnce(undefined);
    stat.mockResolvedValueOnce({ size: 10 });
    createReadStream.mockImplementationOnce(() => Readable.from([Buffer.from('bytes')]))
      .mockImplementationOnce(() => Readable.from([Buffer.from('bytes')]));
    const request = new NextRequest('http://localhost/api/uploads/analyses/1-00000000-0000-4000-8000-000000000000.mp4', { headers: { range: 'bytes=2-6' } });

    const response = await GET(request, { params: Promise.resolve({ filename: '1-00000000-0000-4000-8000-000000000000.mp4' }) });

    expect(response.status).toBe(206);
    expect(response.headers.get('content-range')).toBe('bytes 2-6/10');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    await response.body?.cancel();
  });

  it('rejects filenames that do not match the generated media format', async () => {
    const response = await GET(new NextRequest('http://localhost/api/uploads/analyses/../../secret'), { params: Promise.resolve({ filename: '../../secret' }) });
    expect(response.status).toBe(404);
    expect(findFirst).not.toHaveBeenCalled();
  });
});
