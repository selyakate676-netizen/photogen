import { HeadObjectCommand } from '@aws-sdk/client-s3';
import { s3Client } from '@/lib/s3';
import { getS3BucketName } from '@/lib/env';

export async function privateObjectAvailable(key: string): Promise<boolean> {
  if (!key || /^https?:/i.test(key) || key.startsWith('/') || key.includes('..')) return false;
  try {
    await s3Client.send(new HeadObjectCommand({ Bucket: getS3BucketName(), Key: key }),
      { abortSignal: AbortSignal.timeout(5000) });
    return true;
  } catch (error) {
    const e = error as { name?: string; $metadata?: { httpStatusCode?: number } };
    if (e.$metadata?.httpStatusCode === 404 || e.name === 'NoSuchKey' || e.name === 'NotFound') return false;
    // Authentication, timeout and transient failures must not be labeled data loss.
    throw new Error('STORAGE_CHECK_UNAVAILABLE');
  }
}

export async function requireAvailableReferences(keys: string[]) {
  if (!keys.length) throw new Error('REFERENCE_MEDIA_UNAVAILABLE');
  for (const key of keys) {
    if (!await privateObjectAvailable(key)) throw new Error('REFERENCE_MEDIA_UNAVAILABLE');
  }
}

export function snapshotReferenceKeys(snapshot: unknown): string[] {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return [];
  const photos = (snapshot as { photos?: unknown }).photos;
  if (!Array.isArray(photos)) return [];
  return photos.filter((key): key is string => typeof key === 'string' && key.length > 0);
}
