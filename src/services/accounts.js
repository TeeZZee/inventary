const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { config } = require('../config');
const ApiError = require('./errors');
const { pageOptions } = require('./validation');

const sessionSeconds = 8 * 60 * 60;
const jwtOptions = { algorithm: 'HS256', issuer: 'inventary', audience: 'inventary-web' };
const userView = { id: true, name: true, email: true, group: true, role: true };
const personView = { id: true, name: true, group: true };
const demoEmails = {
  ADMIN: 'admin@inventary.demo',
  STAFF: 'staff@inventary.demo',
  USER: 'student@inventary.demo'
};
const dummyHash = bcrypt.hashSync('filler-password-for-login', 12);
const staff = user => Boolean(user && ['ADMIN', 'STAFF'].includes(user.role));

async function session(user) {
  const expiresAt = new Date(Date.now() + sessionSeconds * 1000);
  await db.session.deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } });
  const entry = await db.session.create({ data: { userId: user.id, expiresAt } });
  const token = jwt.sign({}, config.jwtSecret, {
    ...jwtOptions, subject: user.id, jwtid: entry.id, expiresIn: sessionSeconds
  });
  return { user, token, expiresAt };
}

async function register(input) {
  const { password, ...data } = input;
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await db.user.create({ data: { ...data, passwordHash }, select: userView });
  return session(user);
}

async function login({ email, password }) {
  const account = await db.user.findUnique({ where: { email }, select: { ...userView, passwordHash: true } });
  const valid = await bcrypt.compare(password, account?.passwordHash || dummyHash);
  if (!account || !valid) throw new ApiError(401, 'Неверная почта или пароль.');
  const { passwordHash, ...user } = account;
  return session(user);
}

async function demoLogin(role) {
  if (!config.demo) throw new ApiError(404, 'Маршрут не найден.');
  const user = await db.user.findUnique({ where: { email: demoEmails[role] }, select: userView });
  if (!user) throw new ApiError(404, 'Демонстрационная учётная запись не найдена.');
  return session(user);
}

async function identify(token) {
  let claims;
  try {
    claims = jwt.verify(token, config.jwtSecret, {
      algorithms: [jwtOptions.algorithm], issuer: jwtOptions.issuer, audience: jwtOptions.audience
    });
  } catch {
    throw new ApiError(401, 'Сеанс истёк. Войдите снова.');
  }
  const entry = await db.session.findUnique({
    where: { id: claims.jti, userId: claims.sub, expiresAt: { gt: new Date() } },
    select: { id: true, user: { select: userView } }
  });
  if (!entry) throw new ApiError(401, 'Сеанс завершён. Войдите снова.');
  return entry;
}

async function logout(sessionId) {
  await db.session.deleteMany({ where: { id: sessionId } });
}

async function list(input, actor) {
  const view = actor.role === 'ADMIN' ? userView : personView;
  const where = {
    role: input.role,
    OR: input.q ? [
      { name: { contains: input.q, mode: 'insensitive' } },
      { group: { contains: input.q, mode: 'insensitive' } }
    ] : undefined
  };
  const [items, total] = await db.$transaction([
    db.user.findMany({ where, select: view, orderBy: [{ name: 'asc' }, { id: 'asc' }], ...pageOptions(input) }),
    db.user.count({ where })
  ]);
  return { items, total, page: input.page, limit: input.limit };
}

async function changeRole(id, role, actor) {
  if (id === actor.id) throw new ApiError(400, 'Нельзя изменить свою роль.');
  return db.$transaction(async tx => {
    const author = await tx.user.findUnique({ where: { id: actor.id }, select: { role: true } });
    if (author?.role !== 'ADMIN') throw new ApiError(403, 'Недостаточно прав.');
    const subject = await tx.user.findUnique({ where: { id }, select: userView });
    if (!subject) throw new ApiError(404, 'Пользователь не найден.');
    if (config.demo && Object.values(demoEmails).includes(subject.email)) {
      throw new ApiError(400, 'Роль демонстрационной учётной записи зафиксирована.');
    }
    return tx.user.update({ where: { id }, data: { role }, select: userView });
  }, { isolationLevel: 'Serializable' });
}

module.exports = { userView, personView, demoEmails, staff, register, login, demoLogin, identify, logout, list, changeRole };
