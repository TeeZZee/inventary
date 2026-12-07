const { randomBytes } = require('node:crypto');
const bcrypt = require('bcryptjs');
const db = require('../src/db');
const { config } = require('../src/config');
const { demoEmails } = require('../src/services/accounts');

const items = [
  ['НБ-001', 'Ноутбук Lenovo ThinkPad E14', 'COMPUTER', 'Кабинет 203'],
  ['ЛБ-002', 'Микроскоп Levenhuk 320', 'LAB', 'Лаборатория 105'],
  ['МД-003', 'Проектор Epson EB-X49', 'MEDIA', 'Кабинет 301'],
  ['МД-004', 'Камера Canon EOS 250D', 'MEDIA', 'Медиалаборатория'],
  ['КТ-005', 'Набор Arduino Starter Kit', 'LAB', 'Лаборатория 105'],
  ['НБ-006', 'Ноутбук Acer Aspire 5', 'COMPUTER', 'Кабинет 203'],
  ['МД-007', 'Микрофон Fifine K669B', 'MEDIA', 'Медиалаборатория'],
  ['АК-008', 'Графический планшет Wacom One', 'ACCESSORIES', 'Кабинет 214'],
  ['НБ-009', 'Ноутбук ASUS VivoBook 15', 'COMPUTER', 'Кабинет 203'],
  ['ЛБ-010', 'Осциллограф Rigol DS1054Z', 'LAB', 'Лаборатория 105'],
  ['МД-011', 'Фотокамера Sony Alpha A6000', 'MEDIA', 'Медиалаборатория'],
  ['АК-012', 'Гарнитура Logitech H390', 'ACCESSORIES', 'Кабинет 214'],
  ['АК-013', 'USB-C хаб Ugreen 6 в 1', 'ACCESSORIES', 'Кабинет 214'],
  ['НБ-014', 'Ноутбук HP ProBook 450', 'COMPUTER', 'Кабинет 203'],
  ['НБ-015', 'Монитор Dell P2422H', 'COMPUTER', 'Кабинет 203'],
  ['ЛБ-016', 'Мультиметр UNI-T UT61E', 'LAB', 'Лаборатория 105'],
  ['ЛБ-017', 'Микроскоп Bresser Biolux', 'LAB', 'Лаборатория 105'],
  ['МД-018', 'Проектор BenQ TH585', 'MEDIA', 'Кабинет 301'],
  ['МД-019', 'Портативная колонка JBL Flip', 'MEDIA', 'Медиалаборатория'],
  ['АК-020', 'Штатив Manfrotto Compact', 'ACCESSORIES', 'Медиалаборатория'],
  ['АК-021', 'Накопитель Samsung T7', 'ACCESSORIES', 'Кабинет 214'],
  ['НБ-022', 'Мини-ПК Intel NUC', 'COMPUTER', 'Кабинет 203'],
  ['ЛБ-023', 'Набор Raspberry Pi 4', 'LAB', 'Лаборатория 105'],
  ['АК-024', 'Клавиатура Logitech K380', 'ACCESSORIES', 'Кабинет 214']
];

const descriptions = {
  COMPUTER: 'Оборудование для практических занятий по программированию и работы над учебными проектами.',
  LAB: 'Оборудование для лабораторных и практических занятий. Получите инструкцию по эксплуатации при выдаче.',
  MEDIA: 'Оборудование для записи, съёмки и презентаций. При получении проверьте комплектность.',
  ACCESSORIES: 'Аксессуар для работы с учебным оборудованием. Комплектность проверяется при выдаче и возврате.'
};
const id = number => `10000000-0000-4000-8000-${String(number).padStart(12, '0')}`;
const offset = (days, minutes = 0) => new Date(Date.now() + days * 86400000 + minutes * 60000);

async function baseAdmin() {
  const { ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL && !ADMIN_PASSWORD) return;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12 ||
      Buffer.byteLength(ADMIN_PASSWORD) > 72 || ADMIN_PASSWORD.startsWith('replace-')) {
    throw new Error('Укажите ADMIN_EMAIL и уникальный ADMIN_PASSWORD длиной 12–72 байта.');
  }
  const email = ADMIN_EMAIL.trim().toLowerCase();
  await db.user.upsert({
    where: { email }, update: {},
    create: { email, name: ADMIN_NAME || 'Администратор', role: 'ADMIN', passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12) }
  });
}

async function seedDemo() {
  const passwordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 12);
  const people = [
    [demoEmails.ADMIN, 'Алексей Морозов', 'ADMIN', 'Учебная часть'],
    [demoEmails.STAFF, 'Мадина Садыкова', 'STAFF', 'Учебная часть'],
    [demoEmails.USER, 'Анна Ким', 'USER', 'ПО-23-1'],
    ['askar@inventary.demo', 'Аскар Нурланов', 'USER', 'ПО-23-2'],
    ['daria@inventary.demo', 'Дарья Волкова', 'USER', 'ПО-23-1'],
    ['adil@inventary.demo', 'Адиль Омаров', 'USER', 'ПО-24-1'],
    ['elizaveta@inventary.demo', 'Елизавета Пак', 'USER', 'ПО-24-2']
  ];
  await db.$transaction(async tx => {
    const users = [];
    for (const [email, name, role, group] of people) {
      users.push(await tx.user.upsert({ where: { email }, update: {}, create: { email, name, role, group, passwordHash } }));
    }
    const records = [];
    for (const [index, [code, name, category, location]] of items.entries()) {
      const status = [8, 9].includes(index) ? 'MAINTENANCE' : 'AVAILABLE';
      records.push(await tx.equipment.upsert({
        where: { code }, update: {}, create: { code, name, category, location, status, description: descriptions[category] }
      }));
    }
    const activity = [
      [0, 2, 'ACTIVE', 3, -18],
      [1, 3, 'ACTIVE', -1, -75],
      [2, 4, 'RETURNED', 1, -132],
      [3, 5, 'ACTIVE', 7, -189],
      [4, 6, 'RETURNED', 1, -260],
      [5, 4, 'ACTIVE', 4, -670],
      [6, 2, 'ACTIVE', -2, -800],
      [7, 3, 'ACTIVE', 8, -1020]
    ];
    for (const [index, borrower, status, dueDays, minutes] of activity) {
      const loanId = id(index + 1);
      const equipmentId = records[index].id;
      if (await tx.loan.findUnique({ where: { id: loanId }, select: { id: true } })) continue;
      if (status === 'ACTIVE') {
        const result = await tx.equipment.updateMany({
          where: { id: equipmentId, status: 'AVAILABLE' }, data: { status: 'ISSUED' }
        });
        if (!result.count) continue;
      }
      const updatedAt = offset(0, minutes);
      const issuedAt = dueDays < 0 || status === 'RETURNED' ? offset(-5, minutes) : updatedAt;
      await tx.loan.create({
        data: {
          id: loanId, equipmentId, borrowerId: users[borrower].id, issuerId: users[1].id, status,
          updatedAt, requestedAt: issuedAt, issuedAt, dueAt: offset(dueDays, minutes),
          closedAt: status === 'RETURNED' ? updatedAt : null,
          closerId: status === 'RETURNED' ? users[1].id : null,
          purpose: 'Практическое занятие', returnNote: status === 'RETURNED' ? 'Комплектность подтверждена.' : ''
        }
      });
    }
  }, { timeout: 30000 });
}

async function main() {
  await baseAdmin();
  if (config.demo) await seedDemo();
  console.log('Начальные данные проверены.');
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => db.$disconnect());
