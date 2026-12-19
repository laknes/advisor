import { randomUUID } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import { NextRequest } from 'next/server';
import { handleError, requireAdmin, successResponse } from '@/server/middleware';
import { getUploadRoot } from '@/lib/uploadStorage';

const allowedTypes = new Map<string, { extension: string; valid: (bytes: Uint8Array) => boolean }>([
  ['image/jpeg', { extension: 'jpg', valid: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff }],
  ['image/png', { extension: 'png', valid: (bytes) => bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 }],
  ['image/webp', { extension: 'webp', valid: (bytes) => String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP' }],
  ['image/gif', { extension: 'gif', valid: (bytes) => String.fromCharCode(...bytes.slice(0, 3)) === 'GIF' }],
  ['image/x-icon', { extension: 'ico', valid: (bytes) => bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && bytes[3] === 0 }],
  ['image/vnd.microsoft.icon', { extension: 'ico', valid: (bytes) => bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && bytes[3] === 0 }],
]);

const maxFileSize = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
    await requireAdmin(req);

    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return Response.json({ error: 'فایل تصویر انتخاب نشده است.' }, { status: 400 });
    }

    const fileType = allowedTypes.get(file.type);
    if (!fileType) {
      return Response.json({ error: 'فرمت مجاز: PNG، JPG، WEBP، GIF یا ICO است.' }, { status: 400 });
    }
    if (file.size === 0 || file.size > maxFileSize) {
      return Response.json({ error: 'حجم تصویر باید کمتر از ۵ مگابایت باشد.' }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    if (!fileType.valid(bytes.subarray(0, 12))) {
      return Response.json({ error: 'محتوای فایل با فرمت تصویر اعلام‌شده مطابقت ندارد.' }, { status: 400 });
    }

    const uploadDir = path.join(getUploadRoot(), 'site');
    await mkdir(uploadDir, { recursive: true });
    const filename = `${Date.now()}-${randomUUID()}.${fileType.extension}`;
    await writeFile(path.join(uploadDir, filename), bytes, { flag: 'wx' });

    return successResponse({ url: `/api/uploads/site/${filename}` }, 'Site image uploaded successfully', 201);
  } catch (error) {
    return handleError(error);
  }
}
