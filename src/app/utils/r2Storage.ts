import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import crypto from 'crypto';
import path from 'path';
import config from '../config';
import AppError from '../errors/AppError';

const r2Config = config.cloudflare_r2;

const getR2Client = () => {
  if (
    !r2Config.endpoint ||
    !r2Config.access_key_id ||
    !r2Config.secret_access_key ||
    !r2Config.bucket ||
    !r2Config.public_url
  ) {
    throw new AppError(500, 'Cloudflare R2 storage is not configured');
  }

  return new S3Client({
    region: 'auto',
    endpoint: r2Config.endpoint,
    credentials: {
      accessKeyId: r2Config.access_key_id,
      secretAccessKey: r2Config.secret_access_key,
    },
  });
};

const extensionFromFile = (file: Express.Multer.File) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ext) return ext;

  const mimeExtensions: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
  };

  return mimeExtensions[file.mimetype] || '';
};

export const uploadImageToR2 = async (file: Express.Multer.File, folder = 'uploads') => {
  const client = getR2Client();
  const extension = extensionFromFile(file);
  const key = `${folder}/${Date.now()}-${crypto.randomUUID()}${extension}`;

  await client.send(
    new PutObjectCommand({
      Bucket: r2Config.bucket,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );

  return `${r2Config.public_url?.replace(/\/$/, '')}/${key}`;
};

const getR2ObjectKey = (imagePath?: string | null) => {
  if (!imagePath) return null;

  const publicUrl = r2Config.public_url?.replace(/\/$/, '');
  if (publicUrl && imagePath.startsWith(`${publicUrl}/`)) {
    return imagePath.slice(publicUrl.length + 1);
  }

  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    try {
      const parsedImageUrl = new URL(imagePath);
      const parsedPublicUrl = publicUrl ? new URL(publicUrl) : null;

      if (parsedPublicUrl && parsedImageUrl.hostname === parsedPublicUrl.hostname) {
        return parsedImageUrl.pathname.replace(/^\/+/, '');
      }
    } catch {
      return null;
    }

    return null;
  }

  return imagePath.replace(/^\/+/, '');
};

export const deleteImageFromR2 = async (imagePath?: string | null) => {
  const key = getR2ObjectKey(imagePath);
  if (!key) return;

  const client = getR2Client();

  await client.send(
    new DeleteObjectCommand({
      Bucket: r2Config.bucket,
      Key: key,
    })
  );
};
