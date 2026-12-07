const { randomUUID } = require('node:crypto');
const bcrypt = require('bcryptjs');
const sharp = require('sharp');
const request = require('supertest');

if (!process.env.TEST_DATABASE_URL || !new URL(process.env.TEST_DATABASE_URL).pathname.endsWith('_test')) {
  throw new Error('TEST_DATABASE_URL должен вести в отдельную базу с именем, оканчивающимся на _test.');
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.JWT_SECRET = 'jest-only-signing-key-for-integration-tests';
process.env.DEMO_MODE = 'false';
process.env.TRUST_PROXY = '0';
process.env.CORS_ORIGINS = 'https://approved.example';
const app = require('../src/app');
const db = require('../src/db');

const runId = randomUUID().slice(0, 8);
const url = '/api/equipment';
const loanUrl = '/api/loans';
const password = 'example-only-password';
const auth = token => ({ Authorization: `Bearer ${token}` });
const future = () => new Date(Date.now() + 86400000).toISOString();
const email = label => `${label}-${runId}@example.test`;
const payload = label => ({ code: `${runId}-${label}`, name: `Техника ${runId} ${label}`, category: 'LAB', location: '101' });
let admin;
let staff;
let student;
let other;
let adminToken;
let staffToken;
let memberToken;

const login = (label, passwordValue = password) => request(app)
  .post('/api/auth/login').send({ email: email(label), password: passwordValue });

async function item(label) {
  const result = await request(app).post(url).set(auth(adminToken)).send(payload(label)).expect(201);
  return result.body;
}

async function issue(equipmentId, borrowerId = student.id) {
  const response = await request(app).post(loanUrl).set(auth(staffToken)).send({ equipmentId, borrowerId, dueAt: future() }).expect(201);
  return response.body;
}

beforeAll(async () => {
  const passwordHash = await bcrypt.hash(password, 5);
  const create = (name, role) => db.user.create({ data: { name, role, email: email(name), passwordHash } });
  [admin, staff, student, other] = await Promise.all([
    create('admin', 'ADMIN'), create('staff', 'STAFF'), create('student', 'USER'), create('other', 'USER')
  ]);
  [adminToken, staffToken, memberToken] = await Promise.all(['admin', 'staff', 'student'].map(async label => (await login(label).expect(200)).body.token));
});

afterAll(async () => {
  const where = { equipment: { code: { startsWith: runId.toUpperCase() } } };
  await db.loan.deleteMany({ where });
  await db.equipment.deleteMany({ where: { code: { startsWith: runId.toUpperCase() } } });
  await db.user.deleteMany({ where: { email: { endsWith: `-${runId}@example.test` } } });
  await db.$disconnect();
});

test('200 health подтверждает подключение к БД', async () => {
  await request(app).get('/api/health').expect(200, { status: 'ok', database: 'up' });
});

test('201 студент создаёт аккаунт без раскрытия пароля', async () => {
  const res = await request(app).post('/api/auth/register').send({ name: 'Новый студент', email: email('new'), password }).expect(201);
  expect(res.body.user).toMatchObject({ email: email('new'), role: 'USER' });
  expect(res.body.user).not.toHaveProperty('passwordHash');
  expect(res.body.user).not.toHaveProperty('password');
  await request(app).get('/api/auth/me').set(auth(res.body.token)).expect(200);
});

test('400 неверные поля оборудования', async () => {
  await request(app).post(url).set(auth(adminToken)).send({ code: 'wrong' }).expect(400);
});

test('401 неверный пароль', async () => { await login('student', 'wrong-password').expect(401); });
test('401 защищённый журнал без токена', async () => { await request(app).get(loanUrl).expect(401); });

test('403 студент не может добавлять оборудование', async () => {
  await request(app).post(url).set(auth(memberToken)).send(payload('blocked')).expect(403);
});

test('403 сотрудник не может назначать роли', async () => {
  await request(app).patch(`/api/users/${other.id}/role`).set(auth(staffToken)).send({ role: 'ADMIN' }).expect(403);
});

test('404 неизвестный UUID оборудования', async () => {
  await request(app).get(`${url}/${randomUUID()}`).expect(404);
});

test('200 каталог фильтрует по имени, статусу и категории', async () => {
  const row = await item('filter');
  const response = await request(app).get(url).query({ q: row.code.toLowerCase(), status: 'AVAILABLE', category: 'LAB' }).expect(200);
  expect(response.body).toMatchObject({ total: 1, items: [{ id: row.id }] });
});

test('201 выдача и 200 возврат с переводом в обслуживание', async () => {
  const row = await item('issue');
  const active = await issue(row.id);
  expect(active.status).toBe('ACTIVE');
  const issued = await request(app).get(`${url}/${row.id}`).expect(200);
  expect(issued.body.status).toBe('ISSUED');
  const returned = await request(app).post(`${loanUrl}/${active.id}/return`).set(auth(staffToken))
    .send({ condition: 'MAINTENANCE', note: 'Нужна проверка.' }).expect(200);
  expect(returned.body).toMatchObject({ status: 'RETURNED', closerId: staff.id, returnNote: 'Нужна проверка.' });
  const updated = await request(app).get(`${url}/${row.id}`).expect(200);
  expect(updated.body.status).toBe('MAINTENANCE');
});

test('403 студент не может оформить возврат', async () => {
  const row = await item('deny-return');
  const active = await issue(row.id);
  await request(app).post(`${loanUrl}/${active.id}/return`).set(auth(memberToken))
    .send({ condition: 'AVAILABLE' }).expect(403);
});

test('201 заявка студента, 409 дубль, 200 подтверждение сотрудником', async () => {
  const row = await item('request');
  const data = { equipmentId: row.id, dueAt: future() };
  const response = await request(app).post(loanUrl).set(auth(memberToken)).send(data).expect(201);
  expect(response.body.status).toBe('REQUESTED');
  await request(app).post(loanUrl).set(auth(memberToken)).send(data).expect(409);
  const accepted = await request(app).post(`${loanUrl}/${response.body.id}/approve`).set(auth(staffToken)).expect(200);
  expect(accepted.body).toMatchObject({ status: 'ACTIVE', issuerId: staff.id });
});

test('200 студент отменяет свою открытую заявку', async () => {
  const row = await item('cancel');
  const response = await request(app).post(loanUrl).set(auth(memberToken)).send({ equipmentId: row.id, dueAt: future() }).expect(201);
  const cancelled = await request(app).post(`${loanUrl}/${response.body.id}/cancel`).set(auth(memberToken)).expect(200);
  expect(cancelled.body.status).toBe('CANCELLED');
});

test('404 студент не видит чужую выдачу', async () => {
  const row = await item('scope');
  const active = await issue(row.id, other.id);
  await request(app).get(`${loanUrl}/${active.id}`).set(auth(memberToken)).expect(404);
});

test('409 при двух одновременных попытках выдачи', async () => {
  const row = await item('parallel');
  const send = () => request(app).post(loanUrl).set(auth(staffToken))
    .send({ equipmentId: row.id, borrowerId: student.id, dueAt: future() });
  const responses = await Promise.all([send(), send()]);
  expect(responses.map(response => response.status).sort()).toEqual([201, 409]);
  expect(await db.loan.count({ where: { equipmentId: row.id, status: 'ACTIVE' } })).toBe(1);
});

test('204 выход отзывает токен на сервере', async () => {
  const fresh = (await login('student').expect(200)).body.token;
  await request(app).post('/api/auth/logout').set(auth(fresh)).expect(204);
  await request(app).get('/api/auth/me').set(auth(fresh)).expect(401);
});

test('400 загрузка поддельного PNG', async () => {
  const row = await item('bad-image');
  await request(app).put(`${url}/${row.id}/image`).set(auth(adminToken))
    .attach('image', Buffer.from('not an image'), { filename: 'test.png', contentType: 'image/png' }).expect(400);
});

test('200 допустимое изображение сохраняется как WebP', async () => {
  const row = await item('image');
  const bytes = await sharp({ create: { width: 24, height: 24, channels: 3, background: '#aabbff' } }).png().toBuffer();
  const uploaded = await request(app).put(`${url}/${row.id}/image`).set(auth(adminToken))
    .attach('image', bytes, { filename: 'test.png', contentType: 'image/png' }).expect(200);
  expect(uploaded.body.imageUrl).toContain(`${url}/${row.id}/image`);
  await request(app).get(uploaded.body.imageUrl).expect('Content-Type', /image\/webp/).expect(200);
});

test('204 архив доступен администратору и скрыт из открытого каталога', async () => {
  const row = await item('archive');
  await request(app).delete(`${url}/${row.id}`).set(auth(adminToken)).expect(204);
  await request(app).get(`${url}/${row.id}`).expect(404);
  const result = await request(app).get(`${url}/${row.id}`).set(auth(adminToken)).expect(200);
  expect(result.body.status).toBe('ARCHIVED');
});

test('CORS возвращает заголовок только разрешённому origin', async () => {
  await request(app).get(url).set('Origin', 'https://approved.example').expect('Access-Control-Allow-Origin', 'https://approved.example');
  const blocked = await request(app).get(url).set('Origin', 'https://blocked.example').expect(200);
  expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
});
