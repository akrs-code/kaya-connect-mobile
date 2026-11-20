import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { MediaService } from '../../src/modules/media/media.service';
import {
  normalizeUploadMimeType,
  sanitizeUploadFileName,
} from '../../src/common/utils/upload';

const configuredConfig = {
  get: (key: string) =>
    ({
      CLOUDINARY_CLOUD_NAME: 'demo-cloud',
      CLOUDINARY_API_KEY: 'demo-key',
      CLOUDINARY_API_SECRET: 'demo-secret',
    })[key],
};

describe('MediaService', () => {
  it('explains when Cloudinary is not configured', () => {
    const service = new MediaService({ get: () => undefined } as any);

    expect(() =>
      service.uploadImage(Buffer.from([0xff, 0xd8, 0xff]), 'portfolio'),
    ).toThrow(ServiceUnavailableException);
  });

  it('rejects empty and invalid image buffers before contacting Cloudinary', () => {
    const service = new MediaService(configuredConfig as any);

    expect(() => service.assertImage(Buffer.alloc(0))).toThrow(
      BadRequestException,
    );
    expect(() =>
      service.uploadImage(Buffer.from('not-an-image'), 'portfolio'),
    ).toThrow(BadRequestException);
  });

  it('accepts PDF signatures and rejects MIME-spoofed or empty PDF uploads', () => {
    const service = new MediaService(configuredConfig as any);
    expect(() =>
      service.assertAttachment(Buffer.from('%PDF-1.7'), 'application/pdf'),
    ).not.toThrow();
    expect(() =>
      service.assertAttachment(Buffer.from('not-a-pdf'), 'application/pdf'),
    ).toThrow(BadRequestException);
    expect(() =>
      service.assertAttachment(Buffer.alloc(0), 'application/pdf'),
    ).toThrow(BadRequestException);
  });

  it('sanitizes filenames and normalizes legacy JPEG MIME aliases', () => {
    expect(normalizeUploadMimeType('image/jpg')).toBe('image/jpeg');
    expect(normalizeUploadMimeType('image/pjpeg')).toBe('image/jpeg');
    expect(
      sanitizeUploadFileName('../../secret\r\npath/report?.pdf', 'application/pdf'),
    ).toBe('report_.pdf');
    expect(
      sanitizeUploadFileName(`${'a'.repeat(220)}.png`, 'image/png').length,
    ).toBeLessThanOrEqual(180);
  });
});
