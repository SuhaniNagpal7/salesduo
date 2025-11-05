require('dotenv').config();

// Get JWT secret from environment or use a default for development
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key-change-in-production';

if (!process.env.JWT_SECRET) {
  console.warn('⚠️  WARNING: JWT_SECRET not set in .env file. Using default development secret.');
  console.warn('⚠️  This is UNSAFE for production. Please set JWT_SECRET in your .env file.');
}

module.exports = { JWT_SECRET };

