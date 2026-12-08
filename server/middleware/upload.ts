import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.ts';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const cloudinaryConfigured =
  Boolean(env.cloudinary.cloudName) && Boolean(env.cloudinary.apiKey) && Boolean(env.cloudinary.apiSecret);

if (cloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
  });
}

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME.has(file.mimetype)) {
      cb(new Error('Only JPEG, PNG, WebP, or GIF images up to 5MB are allowed.'));
      return;
    }
    cb(null, true);
  },
});

export const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB max
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext !== '.csv' && ext !== '.txt' && !file.mimetype.includes('csv') && file.mimetype !== 'text/plain') {
      cb(new Error('Please upload a valid .csv file.'));
      return;
    }
    cb(null, true);
  },
});

export async function storeUploadedImage(file: Express.Multer.File): Promise<{
  url: string;
  base64: string;
  mimeType: string;
}> {
  const base64 = file.buffer.toString('base64');

  if (cloudinaryConfigured) {
    const dataUri = `data:${file.mimetype};base64,${base64}`;
    const result = await cloudinary.uploader.upload(dataUri, {
      folder: 'campusone-ai',
      resource_type: 'image',
    });
    return { url: result.secure_url, base64, mimeType: file.mimetype };
  }

  const extMap: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif',
  };
  const ext = extMap[file.mimetype] || '.jpg';
  const safeName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, safeName);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload path.');
  }

  await fs.promises.writeFile(targetPath, file.buffer);
  return {
    url: `/uploads/${safeName}`,
    base64,
    mimeType: file.mimetype,
  };
}
