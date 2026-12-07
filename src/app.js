const path = require('node:path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const { config } = require('./config');
const ApiError = require('./services/errors');
const api = require('./routes/api');
const { handleError } = require('./middleware/errors');

const app = express();
const publicDir = path.resolve(__dirname, '../public');
app.disable('x-powered-by');
app.set('trust proxy', config.trustProxy);
app.use(helmet({
  strictTransportSecurity: false,
  contentSecurityPolicy: { directives: { 'upgrade-insecure-requests': null } }
}));
app.use('/api', cors({
  origin(origin, callback) {
    callback(null, Boolean(origin && config.origins.includes(origin)));
  }
}));
app.use('/api', rateLimit({
  windowMs: 60 * 1000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false,
  message: { error: 'Слишком много запросов. Повторите через минуту.' },
  skip: req => req.path === '/health'
}));
app.use('/api', express.json({ limit: '64kb' }));
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (['POST', 'PATCH'].includes(req.method) && req.get('content-length') > 0 && !req.is('application/json')) {
    throw new ApiError(415, 'Используйте Content-Type application/json.');
  }
  next();
});
app.use('/api', api);
app.use(express.static(publicDir));
app.get(/^(?:\/|\/(?:catalog|loans|users|docs|login|register)(?:\/[0-9a-f-]{36})?)$/i, (req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});
app.use(handleError);

module.exports = app;
