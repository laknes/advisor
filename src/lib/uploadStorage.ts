import path from 'node:path';

export function getUploadRoot() {
  const configured = process.env.UPLOAD_DIR?.trim() || './uploads';
  return path.isAbsolute(configured) ? configured : path.resolve(process.cwd(), configured);
}
