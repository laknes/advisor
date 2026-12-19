import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getUploadRoot } from '@/lib/uploadStorage';

export const dynamic = 'force-dynamic';

const types: Record<string, string> = {
  gif: 'image/gif', ico: 'image/x-icon', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
};

export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  if (!/^\d+-[0-9a-f-]{36}\.(?:jpg|png|webp|gif|ico)$/.test(filename)) return new Response('Not found', { status: 404 });
  try {
    const bytes = await readFile(path.join(getUploadRoot(), 'site', filename));
    return new Response(bytes, { headers: {
      'Content-Type': types[path.extname(filename).slice(1)] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    } });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
