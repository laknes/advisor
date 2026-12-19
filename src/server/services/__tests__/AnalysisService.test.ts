import { beforeEach, describe, expect, it, vi } from 'vitest';

const { findMany, findUnique, count, hasAccess } = vi.hoisted(() => ({
  findMany: vi.fn(), findUnique: vi.fn(), count: vi.fn(), hasAccess: vi.fn(),
}));

vi.mock('@/lib/db', () => ({ prisma: { analysis: { findMany, findUnique, count } } }));
vi.mock('@/server/services/SubscriptionService', () => ({ SubscriptionService: { hasAccessToMarketAnalysis: hasAccess } }));

import { AnalysisService } from '@/server/services/AnalysisService';

const paidAnalysis = {
  id: 'analysis-1', marketId: 'market-1', market: { id: 'market-1', name: 'Forex', slug: 'forex' },
  title: 'Paid analysis', summary: 'Short summary', fullContent: 'Paid text', mediaUrl: '/api/uploads/analyses/1-uuid.jpg',
  mediaType: 'image', timeframe: 'daily', analysisType: 'short_term', signal: 'BUY', riskLevel: 'HIGH',
  entryZone: '1.0-1.1', exitZone: '1.2', accuracy: 80, isLocked: true, requiredSubscription: 'daily',
  accessLevel: 'subscription', publishedAt: new Date(), expiresAt: null,
};

describe('AnalysisService access control', () => {
  beforeEach(() => vi.clearAllMocks());

  it('strips paid fields from locked list responses', async () => {
    findMany.mockResolvedValueOnce([paidAnalysis]);
    count.mockResolvedValueOnce(1);
    hasAccess.mockResolvedValue(false);

    const result = await AnalysisService.getAllAnalyses();
    const item = result.analyses[0];

    expect(item).toMatchObject({ id: 'analysis-1', title: 'Paid analysis', summary: 'Short summary', isLocked: true });
    for (const field of ['signal', 'riskLevel', 'entryZone', 'exitZone', 'accuracy', 'mediaUrl', 'mediaType', 'fullContent']) {
      expect(item).not.toHaveProperty(field);
    }
  });

  it('strips paid fields from locked detail responses', async () => {
    findUnique.mockResolvedValueOnce(paidAnalysis);
    hasAccess.mockResolvedValue(false);

    const item = await AnalysisService.getAnalysisById('analysis-1');

    expect(item).toMatchObject({ id: 'analysis-1', title: 'Paid analysis', summary: 'Short summary', isLocked: true });
    for (const field of ['signal', 'riskLevel', 'entryZone', 'exitZone', 'accuracy', 'mediaUrl', 'mediaType', 'fullContent']) {
      expect(item).not.toHaveProperty(field);
    }
  });
});
