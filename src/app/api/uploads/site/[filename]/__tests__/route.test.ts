import { beforeEach, describe, expect, it, vi } from 'vitest';

const readFile = vi.hoisted(() => vi.fn());
vi.mock('node:fs/promises', () => ({ readFile }));

import { GET } from '@/app/api/uploads/site/[filename]/route';

const filename = '1730000000000-00000000-0000-4000-8000-000000000000.png';

describe('GET /api/uploads/site/[filename]', () => {
  beforeEach(() => vi.clearAllMocks());

  it('serves images from the configured persistent upload storage', async () => {
    readFile.mockResolvedValueOnce(Buffer.from('image'));
    const response = await GET(new Request('http://localhost'), { params: Promise.resolve({ filename }) });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(readFile).toHaveBeenCalledWith(expect.stringContaining('uploads'));
  });

  it('rejects path traversal and unknown extensions', async () => {
    const response = await GET(new Request('http://localhost'), { params: Promise.resolve({ filename: '../secret.txt' }) });
    expect(response.status).toBe(404);
    expect(readFile).not.toHaveBeenCalled();
  });
});
