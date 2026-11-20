/**
 * Opt-in real Cloudinary connectivity test.
 *
 * It is intentionally skipped in normal and CI unit runs. It uploads a tiny
 * PNG to a dedicated test folder and always attempts cleanup afterwards.
 * Credentials are read exclusively from environment variables.
 *
 * Run locally only when you intentionally want to verify Cloudinary:
 *   $env:RUN_CLOUDINARY_INTEGRATION='true'; npm test -- cloudinary.integration
 */
import { v2 as cloudinary } from 'cloudinary';
import 'dotenv/config';

const runIntegration = process.env.RUN_CLOUDINARY_INTEGRATION === 'true';
const describeCloudinary = runIntegration ? describe : describe.skip;
const tinyPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL3VwAAAABJRU5ErkJggg==',
  'base64',
);
let publicId: string | undefined;

describeCloudinary('Cloudinary integration', () => {
  beforeAll(() => {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    if (!cloudName || !apiKey || !apiSecret) {
      throw new Error(
        'Cloudinary environment variables are required for this opt-in test.',
      );
    }
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
  });

  afterAll(async () => {
    if (publicId)
      await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  });

  it('authenticates and uploads a valid PNG', async () => {
    await expect(cloudinary.api.ping()).resolves.toBeDefined();

    const result = await new Promise<any>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'kayaconnect/integration-tests',
          resource_type: 'image',
          overwrite: false,
        },
        (error, upload) =>
          error || !upload
            ? reject(
                error ??
                  new Error('Cloudinary did not return an upload result'),
              )
            : resolve(upload),
      );
      stream.end(tinyPng);
    });

    publicId = result.public_id;
    expect(result.secure_url).toMatch(/^https:\/\//);
  });
});
