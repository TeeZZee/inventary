const accounts = require('../services/accounts');
const ApiError = require('../services/errors');

async function authenticate(req, res, next) {
  const header = req.get('authorization');
  if (header) {
    const token = /^Bearer ([^\s]+)$/i.exec(header)?.[1];
    if (!token) throw new ApiError(401, 'Укажите токен Bearer.');
    const entry = await accounts.identify(token);
    req.user = entry.user;
    req.sessionId = entry.id;
  }
  next();
}

function requireUser(req, res, next) {
  if (!req.user) throw new ApiError(401, 'Требуется вход в систему.');
  next();
}

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) throw new ApiError(401, 'Требуется вход в систему.');
  if (!roles.includes(req.user.role)) throw new ApiError(403, 'Недостаточно прав.');
  next();
};

module.exports = { authenticate, requireUser, requireRole };
