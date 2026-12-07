require('dotenv').config({ quiet: true });

const env = process.env;
const config = {
  host: env.HOST || '0.0.0.0',
  port: Number(env.PORT || 3000),
  demo: env.DEMO_MODE === 'true',
  downloads: env.DOWNLOADS_ENABLED === 'true',
  trustProxy: Number(env.TRUST_PROXY || 0),
  origins: (env.CORS_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean),
  jwtSecret: env.JWT_SECRET
};

function validateConfig() {
  if (!env.DATABASE_URL) throw new Error('Не задан DATABASE_URL');
  if (!config.jwtSecret || config.jwtSecret.length < 32 || config.jwtSecret.startsWith('replace-')) {
    throw new Error('Укажите случайный JWT_SECRET длиной от 32 символов');
  }
}

module.exports = { config, validateConfig };
