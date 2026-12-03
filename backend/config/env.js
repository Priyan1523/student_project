const path = require('path');
const dotenv = require('dotenv');

// Load from backend/.env first if present, then root .env without overriding already-set vars
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

const rawOrigins =
  process.env.CORS_ORIGINS ||
  'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5175,http://127.0.0.1:5175,http://localhost:3000';
const corsOrigins = rawOrigins
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

if (process.env.VERCEL_URL) {
  corsOrigins.push(`https://${process.env.VERCEL_URL}`);
}
if (process.env.FRONTEND_URL) {
  corsOrigins.push(process.env.FRONTEND_URL.trim());
}

const secretKey = process.env.SECRET_KEY || 'dev-secret-nearu-indore-jwt-key-2026';

module.exports = {
  nodeEnv: process.env.NODE_ENV || process.env.FLASK_ENV || 'development',
  isTesting: process.env.NODE_ENV === 'testing' || process.env.FLASK_ENV === 'testing' || process.env.TESTING === 'true',
  port: parseInt(process.env.PORT || '5001', 10),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nearu_db',
  secretKey,
  jwtSecret: process.env.JWT_SECRET || secretKey,
  jwtExpirationHours: parseInt(process.env.JWT_EXPIRATION_HOURS || '72', 10),
  corsOrigins,
  smtp: {
    server: process.env.SMTP_SERVER || '',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    username: process.env.SMTP_USERNAME || '',
    password: process.env.SMTP_PASSWORD || '',
    fromEmail: process.env.SMTP_FROM_EMAIL || process.env.SMTP_USERNAME || 'no-reply@nearu.in',
    useTls: ['true', '1', 'yes'].includes((process.env.SMTP_USE_TLS || 'true').toLowerCase()),
  },
};
