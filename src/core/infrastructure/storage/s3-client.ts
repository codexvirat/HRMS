import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import { env } from '@/lib/env';

export function isS3Configured(): boolean {
  return Boolean(
    env.S3_ENDPOINT &&
    env.S3_REGION &&
    env.S3_BUCKET &&
    env.S3_ACCESS_KEY_ID &&
    env.S3_SECRET_ACCESS_KEY,
  );
}

let cachedClient: S3Client | null = null;

function getS3Client(): S3Client {
  if (!isS3Configured()) {
    throw new Error('S3 is not configured — set S3_ENDPOINT/S3_REGION/S3_BUCKET/credentials.');
  }
  if (!cachedClient) {
    cachedClient = new S3Client({
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID!,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
      },
      // Most self-hosted/S3-compatible providers (MinIO, R2, etc.) need
      // path-style addressing rather than AWS's default virtual-hosted style.
      forcePathStyle: true,
    });
  }
  return cachedClient;
}

/** Uploads a file under `keyPrefix/` and returns the object key (not a public URL — see getReceiptDownloadUrl). */
export async function uploadObject(
  keyPrefix: string,
  filename: string,
  body: Buffer,
  contentType: string,
): Promise<string> {
  const key = `${keyPrefix}/${Date.now()}-${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  await getS3Client().send(
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  );
  return key;
}

/** Financial documents are private — never store a public URL, only a short-lived signed link. */
export async function getSignedDownloadUrl(key: string, expiresInSeconds = 900): Promise<string> {
  const command = new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key });
  return getSignedUrl(getS3Client(), command, { expiresIn: expiresInSeconds });
}
