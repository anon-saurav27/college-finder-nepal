import { signingSecret } from '../../common/signing-secret';
import {
  ForbiddenException,
  Global,
  Injectable,
  Module,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { validateUploadedFile } from '../../common/sanitize.util';

@Injectable()
export class StorageService {
  private readonly privateDir: string;
  private readonly publicDir: string;
  private readonly memoryBlobs = new Map<string, Buffer>();

  constructor() {
    const baseDir = process.env.UPLOADS_DIR || path.resolve(process.cwd(), 'uploads_local');
    this.privateDir = path.join(baseDir, 'private');
    this.publicDir = path.join(baseDir, 'public');
  }

  private getSigningSecret(): string {
    return (
      signingSecret('SIGNED_URL_SECRET')
    );
  }

  /**
   * Validates file magic bytes, size, and extension, then stores in private bucket with random UUID key.
   */
  storePrivateDocument(file: {
    originalname: string;
    mimetype: string;
    size: number;
    buffer: Buffer;
  }): {
    storageKey: string;
    mimeType: string;
    sizeBytes: number;
    originalName: string;
  } {
    const { ext, detectedMime } = validateUploadedFile(file);
    const randomId = crypto.randomUUID();
    const storageKey = `applicant-docs/${randomId}.${ext}`;

    if (process.env.NODE_ENV === 'test') {
      this.memoryBlobs.set(storageKey, file.buffer);
    } else {
        const destPath = path.join(this.privateDir, `${randomId}.${ext}`);
        fs.mkdirSync(path.dirname(destPath), { recursive: true });
        fs.writeFileSync(destPath, file.buffer);

    }

    return {
      storageKey,
      mimeType: detectedMime,
      sizeBytes: file.size,
      originalName: file.originalname,
    };
  }

  readPrivateDocument(storageKey: string): Buffer {
    const mem = this.memoryBlobs.get(storageKey);
    if (mem) return mem;

    const fileName = storageKey.replace(/^applicant-docs\//, '');
    const filePath = path.join(this.privateDir, fileName);
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath);
    }

    throw new NotFoundException('Stored document file not found');
  }

  deletePrivateDocument(storageKey: string): void {
    this.memoryBlobs.delete(storageKey);
    try {
      const fileName = storageKey.replace(/^applicant-docs\//, '');
      const filePath = path.join(this.privateDir, fileName);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      // Ignore missing file on cleanup
    }
  }

  /**
   * Generates a time-limited HMAC-SHA256 signed download URL for an application document.
   */
  generateSignedDownloadUrl(documentId: string, expiresInSeconds = 3600): string {
    const expires = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const payload = `${documentId}:${expires}`;
    const sig = crypto
      .createHmac('sha256', this.getSigningSecret())
      .update(payload)
      .digest('hex');

    const baseUrl =
      process.env.API_PUBLIC_URL ||
      `http://localhost:${process.env.API_PORT || 4000}/api/v1`;
    return `${baseUrl}/applications/documents/${documentId}/download?expires=${expires}&sig=${sig}`;
  }

  verifySignedDownloadUrl(documentId: string, expires: number, sig: string): void {
    if (!expires || !sig || Number.isNaN(Number(expires))) {
      throw new ForbiddenException('Missing or invalid signed URL parameters');
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (Number(expires) < nowSec) {
      throw new ForbiddenException('Signed document link has expired');
    }

    const expectedPayload = `${documentId}:${expires}`;
    const expectedSig = crypto
      .createHmac('sha256', this.getSigningSecret())
      .update(expectedPayload)
      .digest('hex');

    if (expectedSig !== sig) {
      throw new ForbiddenException('Invalid signed document URL signature');
    }
  }
}

@Global()
@Module({
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}

