import * as crypto from 'crypto';
import * as zlib from 'zlib';
import type { NextFunction, Request, Response } from 'express';

const COMPRESSIBLE_CONTENT_TYPE = /^(?:application\/json|text\/|application\/xml|application\/xhtml\+xml)/i;

const publicRoutes = new Set([
  '/api/v1/search/home', '/api/v1/search/suggest', '/api/v1/search/offerings',
  '/api/v1/colleges', '/api/v1/colleges/locations', '/api/v1/programs', '/api/v1/universities',
  '/api/v1/hub/exams',
]);

function anonymousPublicRead(req: Request) {
  return req.method === 'GET' && !req.headers.authorization && !req.headers.cookie &&
    publicRoutes.has(req.originalUrl.split('?')[0]);
}

export function publicCacheMiddleware(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Cache-Control', 'private, no-store');
  next();
}

/**
 * Attaches Server-Timing headers, conditional Weak ETag caching (304 Not Modified)
 * for public GET responses, and compresses compressible HTTP payloads (>= 1024 bytes)
 * with Brotli or Gzip using Node zlib.
 */
export function compressionMiddleware(req: Request, res: Response, next: NextFunction): void {
  const startNs = process.hrtime.bigint();
  const isPublicCacheable = anonymousPublicRead(req);
  res.vary('Accept-Encoding');
  res.vary('Cookie');
  res.vary('Authorization');

  const acceptEncoding = String(req.headers['accept-encoding'] || '').toLowerCase();
  const useBrotli = acceptEncoding.includes('br');
  const useGzip = !useBrotli && acceptEncoding.includes('gzip');

  const origSend = res.send.bind(res);

  (res as any).send = function compressedSend(body?: any): Response {
    if (!res.headersSent && !res.getHeader('Server-Timing')) {
      const elapsedMs = (Number(process.hrtime.bigint() - startNs) / 1e6).toFixed(2);
      res.setHeader('Server-Timing', `app;dur=${elapsedMs}`);
    }

    if (req.method === 'HEAD' || res.headersSent || body === undefined || body === null) {
      return origSend(body);
    }

    if (res.getHeader('Content-Encoding')) {
      return origSend(body);
    }

    const contentType = String(res.getHeader('Content-Type') || '');
    const isJsonObject =
      typeof body === 'object' && !Buffer.isBuffer(body) && !(body instanceof Uint8Array);
    const effectiveType = contentType || (isJsonObject ? 'application/json; charset=utf-8' : 'text/plain');

    if (
      /application\/pdf|^image\//i.test(effectiveType) ||
      !COMPRESSIBLE_CONTENT_TYPE.test(effectiveType)
    ) {
      return origSend(body);
    }

    const rawBuffer = Buffer.isBuffer(body)
      ? body
      : typeof body === 'string'
        ? Buffer.from(body, 'utf-8')
        : isJsonObject
          ? Buffer.from(JSON.stringify(body), 'utf-8')
          : null;

    if (!rawBuffer) {
      return origSend(body);
    }

    if (isPublicCacheable && res.statusCode === 200 && !res.getHeader('Set-Cookie')) {
      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
      const etag = `W/"${rawBuffer.length}-${crypto.createHash('sha1').update(rawBuffer).digest('hex').slice(0, 16)}"`;
      res.setHeader('ETag', etag);
      const ifNoneMatch = String(req.headers['if-none-match'] || '').trim();
      if (ifNoneMatch === etag) {
        res.status(304);
        res.removeHeader('Content-Type');
        res.removeHeader('Content-Length');
        res.removeHeader('Content-Encoding');
        res.end();
        return res;
      }
    }

    if ((!useBrotli && !useGzip) || rawBuffer.length < 1024) {
      return origSend(body);
    }

    try {
      const compressed = useBrotli
        ? zlib.brotliCompressSync(rawBuffer, {
            params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
          })
        : zlib.gzipSync(rawBuffer, { level: 6 });

      if (!contentType && isJsonObject) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      res.setHeader('Content-Encoding', useBrotli ? 'br' : 'gzip');
      res.setHeader('Content-Length', String(compressed.length));
      return origSend(compressed);
    } catch {
      return origSend(body);
    }
  };

  next();
}
