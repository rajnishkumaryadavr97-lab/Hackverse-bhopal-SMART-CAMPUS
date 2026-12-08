import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const fallbackJwtSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || fallbackJwtSecret,
  adminProvisionPasscode: process.env.ADMIN_PROVISION_PASSCODE || '',
  appUrl: process.env.APP_URL || 'http://localhost:3000',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'CampusOne AI <noreply@campusone.edu>',
  },
  libraryReservationMinutes: Number(process.env.LIBRARY_RESERVATION_MINUTES || 15),
};
