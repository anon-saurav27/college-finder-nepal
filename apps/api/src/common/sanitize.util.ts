import { ALLOWED_DOCUMENT_MIMES, MAX_UPLOAD_SIZE_BYTES } from '@collegenepal/shared';
import { BadRequestException, UnprocessableEntityException } from '@nestjs/common';

/**
 * Sanitizes plain text or rich text strings to prevent XSS & script injection.
 */
export function sanitizeString(input: string): string {
  if (typeof input !== 'string') return input;
  return input
    .replace(/\0/g, '') // Remove null bytes
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<\/?(script|iframe|object|embed|svg|math|form|meta|link|style)[^>]*>/gi, '')
    .replace(/\bon\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '')
    .replace(/data\s*:\s*text\/html/gi, '')
    .trim();
}

/**
 * Recursively sanitizes string properties of an object or array.
 * Leaves password fields untouched so special characters in passwords are not altered.
 */
export function sanitizePayload<T>(payload: T, skipKeys = new Set(['password', 'currentPassword', 'newPassword'])): T {
  if (payload === null || payload === undefined) return payload;
  if (typeof payload === 'string') {
    return sanitizeString(payload) as unknown as T;
  }
  if (Array.isArray(payload)) {
    return payload.map((item) => sanitizePayload(item, skipKeys)) as unknown as T;
  }
  if (typeof payload === 'object' && !(payload instanceof Date) && !Buffer.isBuffer(payload)) {
    const result: Record<string, any> = {};
    for (const [key, val] of Object.entries(payload as Record<string, any>)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue; // Prevent prototype pollution
      }
      if (skipKeys.has(key)) {
        result[key] = val;
      } else {
        result[key] = sanitizePayload(val, skipKeys);
      }
    }
    return result as T;
  }
  return payload;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Verifies uploaded file buffer against magic bytes, file size, double extensions, and embedded scripts.
 */
export function validateUploadedFile(file: {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}): { ext: string; detectedMime: string } {
  if (!file || !file.buffer || file.size <= 0) {
    throw new BadRequestException('Uploaded file is empty or missing');
  }

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    throw new UnprocessableEntityException(
      `File "${file.originalname}" exceeds maximum allowed size of 5 MB`,
    );
  }

  // Reject path traversal & dangerous double extensions (e.g. exploit.php.png, shell.exe.pdf, xss.svg)
  const cleanName = file.originalname.replace(/\\/g, '/').split('/').pop() || '';
  const parts = cleanName.toLowerCase().split('.');
  if (parts.length < 2) {
    throw new UnprocessableEntityException('File must have a valid extension (.pdf, .jpg, .jpeg, .png)');
  }

  const dangerousExtensions = new Set([
    'php', 'phtml', 'exe', 'sh', 'bat', 'cmd', 'js', 'mjs', 'jsp', 'asp', 'aspx', 'py', 'rb', 'pl', 'cgi', 'svg', 'html', 'htm',
  ]);
  for (const part of parts.slice(1)) {
    if (dangerousExtensions.has(part)) {
      throw new UnprocessableEntityException(
        `Dangerous or disallowed file extension ".${part}" detected in "${cleanName}"`,
      );
    }
  }

  const finalExt = parts[parts.length - 1];
  if (!['pdf', 'jpg', 'jpeg', 'png'].includes(finalExt)) {
    throw new UnprocessableEntityException('Only PDF, JPG, and PNG files are allowed');
  }

  // Inspect Magic Bytes
  const buf = file.buffer;
  const isPdf =
    buf.length >= 5 &&
    buf[0] === 0x25 && // %
    buf[1] === 0x50 && // P
    buf[2] === 0x44 && // D
    buf[3] === 0x46 && // F
    buf[4] === 0x2d;   // -

  const isJpeg =
    buf.length >= 3 &&
    buf[0] === 0xff &&
    buf[1] === 0xd8 &&
    buf[2] === 0xff;

  const isPng =
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a;

  let detectedMime = '';
  let ext = '';
  if (isPdf) {
    detectedMime = 'application/pdf';
    ext = 'pdf';
  } else if (isJpeg) {
    detectedMime = 'image/jpeg';
    ext = 'jpg';
  } else if (isPng) {
    detectedMime = 'image/png';
    ext = 'png';
  } else {
    throw new UnprocessableEntityException(
      `File "${cleanName}" failed magic-byte signature verification. Expected genuine PDF, JPEG, or PNG binary.`,
    );
  }

  if (!ALLOWED_DOCUMENT_MIMES.includes(detectedMime as any)) {
    throw new UnprocessableEntityException(`Disallowed MIME type: ${detectedMime}`);
  }

  // Check for embedded <script> or PHP tags inside image/PDF binary
  const asciiPreview = buf.subarray(0, Math.min(buf.length, 4096)).toString('utf8').toLowerCase();
  if (asciiPreview.includes('<script') || asciiPreview.includes('<?php')) {
    throw new UnprocessableEntityException('Malicious script payload detected inside file content');
  }

  return { ext, detectedMime };
}

