import { BadRequestException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { basename, extname } from 'path';

const MIME_ALIASES: Record<string, string> = {
  'image/jpg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
};

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

/**
 * Normalizes legacy JPEG MIME aliases to canonical `image/jpeg`.
 */
export function normalizeUploadMimeType(mimeType?: string): string {
  const normalized = (mimeType ?? '').trim().toLowerCase();
  return MIME_ALIASES[normalized] ?? normalized;
}

/**
 * Strips path segments, control characters, and oversized lengths from user-supplied filenames.
 */
export function sanitizeUploadFileName(
  rawName: string | undefined,
  mimeType: string,
): string {
  const canonicalMime = normalizeUploadMimeType(mimeType);
  const fallbackExt = MIME_EXTENSIONS[canonicalMime] ?? '';
  const stripped = basename((rawName ?? '').replace(/\\/g, '/'))
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();

  if (!stripped || stripped === '.' || stripped === '..') {
    return `attachment-${Date.now()}${fallbackExt}`;
  }

  const currentExt = extname(stripped);
  const safeBase = currentExt
    ? stripped.slice(0, -currentExt.length)
    : stripped;
  const safeExt = currentExt.slice(0, 16) || fallbackExt;
  const trimmedBase = (safeBase.trim() || 'attachment').slice(
    0,
    Math.max(1, 180 - safeExt.length),
  );
  return `${trimmedBase}${safeExt}`;
}

/**
 * Image upload interceptor: memory storage, 100 MB cap, MIME allow-list.
 * Magic bytes are re-checked in MediaService.
 */
export const ImageUpload = () =>
  FileInterceptor('image', {
    storage: memoryStorage(),
    limits: { fileSize: 100 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) =>
      ['image/jpeg', 'image/png', 'image/webp'].includes(
        normalizeUploadMimeType(file.mimetype),
      )
        ? cb(null, true)
        : cb(
            new BadRequestException(
              'Only JPEG, PNG or WebP images are allowed',
            ) as any,
            false,
          ),
  });

/** Listing attachments are limited to 100 MB and verified again by MediaService. */
export const AttachmentUpload = () =>
  FileInterceptor('file', {
    storage: memoryStorage(),
    limits: { fileSize: 100 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) =>
      ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(
        normalizeUploadMimeType(file.mimetype),
      )
        ? cb(null, true)
        : cb(
            new BadRequestException(
              'Only JPEG, PNG, WebP, or PDF files are allowed',
            ) as any,
            false,
          ),
  });
