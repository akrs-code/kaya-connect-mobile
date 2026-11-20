import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import { Env } from '../../config/env';

@Injectable()
export class MediaService {
  private readonly isConfigured: boolean;

  constructor(cfg: ConfigService<Env, true>) {
    const cloudName = cfg.get('CLOUDINARY_CLOUD_NAME');
    const apiKey = cfg.get('CLOUDINARY_API_KEY');
    const apiSecret = cfg.get('CLOUDINARY_API_SECRET');
    this.isConfigured = Boolean(cloudName && apiKey && apiSecret);
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true, // secrets stay on the server
    });
  }

  /** Magic-byte check: do not trust the client-supplied MIME type. */
  assertImage(b: Buffer) {
    if (!b || b.length === 0) {
      throw new BadRequestException('Uploaded file is empty');
    }
    const jpeg = b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    const png =
      b.length >= 4 &&
      b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    const webp =
      b.length >= 12 &&
      b.subarray(0, 4).toString() === 'RIFF' &&
      b.subarray(8, 12).toString() === 'WEBP';
    if (!(jpeg || png || webp))
      throw new BadRequestException(
        'File is not a valid JPEG, PNG or WebP image',
      );
  }

  assertAttachment(b: Buffer, mimeType: string) {
    if (!b || b.length === 0) {
      throw new BadRequestException('Uploaded file is empty');
    }
    if (mimeType === 'application/pdf') {
      if (b.length < 4 || !b.subarray(0, 4).equals(Buffer.from('%PDF')))
        throw new BadRequestException('File is not a valid PDF');
      return;
    }
    this.assertImage(b);
  }

  private uploadFailure(err: unknown, fallback: string): Error {
    const cloudErr = err as {
      code?: string;
      http_code?: number;
      message?: string;
    };
    const code = cloudErr?.code;
    if (
      ['ENOTFOUND', 'ECONNREFUSED', 'ETIMEDOUT', 'EAI_AGAIN'].includes(
        code ?? '',
      )
    ) {
      return new ServiceUnavailableException(
        'The image hosting service cannot be reached. Check the server internet connection and DNS settings.',
      );
    }
    if (cloudErr?.http_code === 400 && cloudErr?.message) {
      return new BadRequestException(cloudErr.message);
    }
    return new BadGatewayException(fallback);
  }

  uploadImage(
    buffer: Buffer,
    folder: string,
    priv = false,
  ): Promise<{ url: string; publicId: string }> {
    if (!this.isConfigured) {
      throw new ServiceUnavailableException(
        'Image uploads are unavailable. Configure Cloudinary credentials on the server.',
      );
    }
    this.assertImage(buffer);
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `kayaconnect/${folder}`,
          resource_type: 'image',
          type: priv ? 'authenticated' : 'upload',
          allowed_formats: ['jpg', 'png', 'webp'],
        },
        (err, r) => {
          if (err || !r) {
            reject(this.uploadFailure(err, 'Image upload failed'));
            return;
          }
          resolve({ url: r.secure_url, publicId: r.public_id });
        },
      );
      stream.end(buffer);
    });
  }

  uploadAttachment(
    buffer: Buffer,
    mimeType: string,
    folder: string,
  ): Promise<{ url: string; publicId: string }> {
    this.assertAttachment(buffer, mimeType);
    if (mimeType !== 'application/pdf') return this.uploadImage(buffer, folder);
    if (!this.isConfigured) {
      throw new ServiceUnavailableException(
        'File uploads are unavailable. Configure Cloudinary credentials on the server.',
      );
    }
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `kayaconnect/${folder}`,
          resource_type: 'raw',
          allowed_formats: ['pdf'],
        },
        (err, result) => {
          if (err || !result) {
            reject(this.uploadFailure(err, 'File upload failed'));
            return;
          }
          resolve({ url: result.secure_url, publicId: result.public_id });
        },
      );
      stream.end(buffer);
    });
  }
  signedUrl(publicId: string) {
    return cloudinary.url(publicId, {
      type: 'authenticated',
      sign_url: true,
      secure: true,
    });
  }
  destroyImage(
    publicId: string,
    priv = false,
    resourceType: 'image' | 'raw' = 'image',
  ) {
    return cloudinary.uploader
      .destroy(publicId, {
        type: priv ? 'authenticated' : 'upload',
        resource_type: resourceType,
      })
      .catch(() => undefined);
  }
}
