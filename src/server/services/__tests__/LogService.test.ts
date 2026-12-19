import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  executeRaw: vi.fn().mockResolvedValue(1),
  create: vi.fn().mockResolvedValue({}),
  createMany: vi.fn().mockResolvedValue({ count: 1 }),
  deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
}));
vi.mock('@/lib/db', () => ({ prisma: {
  $executeRaw: db.executeRaw,
  errorLog: { create: db.create, createMany: db.createMany, deleteMany: db.deleteMany },
} }));

describe('LogService client log controls', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.setSystemTime(new Date('2026-12-19T10:00:00Z'));
  });

  it('uses the same unique dedupe key for identical client messages within a minute', async () => {
    const { LogService } = await import('@/server/services/LogService');
    const input = { source: 'client' as const, message: 'same error', stack: 'same stack', route: '/home' };
    await LogService.log(input);
    await LogService.log(input);
    const first = db.createMany.mock.calls[0][0].data[0];
    const second = db.createMany.mock.calls[1][0].data[0];
    expect(first.dedupeKey).toBe(second.dedupeKey);
    expect(db.createMany).toHaveBeenCalledTimes(2);
    expect(db.create).not.toHaveBeenCalled();
  });

  it('runs retention cleanup on a daily cadence', async () => {
    const { LogService } = await import('@/server/services/LogService');
    await LogService.log({ source: 'client', message: 'old log cleanup' });
    expect(db.deleteMany).toHaveBeenCalledWith({ where: { createdAt: { lt: new Date('2026-11-19T10:00:00Z') } } });
  });
});
