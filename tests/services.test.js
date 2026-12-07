const { randomUUID } = require('node:crypto');

const { requireFuture, parse, schemas, pageOptions } = require('../src/services/validation');
const { present, loanStatusFilter } = require('../src/services/loans');

const before = new Date('2030-02-20T11:00:00.000Z');
const now = new Date('2030-02-20T12:00:00.000Z');
const after = new Date('2030-02-20T13:00:00.000Z');

describe('Срок выдачи и отображение статусов', () => {
  test('допускает будущий срок', () => expect(requireFuture(after, now)).toEqual(after));
  test('отклоняет прошедший срок', () => expect(() => requireFuture(before, now)).toThrow('позже'));
  test('отклоняет дату равную текущему времени', () => expect(() => requireFuture(now, now)).toThrow('позже'));
  test('отклоняет некорректную дату', () => expect(() => requireFuture('wrong', now)).toThrow('позже'));
  test('помечает активную просроченную выдачу', () => expect(present({ status: 'ACTIVE', dueAt: before }, now).overdue).toBe(true));
  test('не помечает активную выдачу до срока', () => expect(present({ status: 'ACTIVE', dueAt: after }, now).overdue).toBe(false));
  test('не помечает возвращённое оборудование', () => expect(present({ status: 'RETURNED', dueAt: before }, now).overdue).toBe(false));
  test('фильтрует просрочку по активному статусу и сроку', () => {
    expect(loanStatusFilter('OVERDUE', now)).toEqual({ status: 'ACTIVE', dueAt: { lt: now } });
  });
  test('разделяет активные выдачи с просрочкой и без неё', () => {
    expect(loanStatusFilter('ACTIVE', now)).toEqual({ status: 'ACTIVE', dueAt: { gte: now } });
  });
});

describe('Проверка входных данных', () => {
  test('нормализует инвентарный номер и название', () => {
    const data = parse(schemas.equipmentCreate, { code: ' нб-010 ', name: ' Тест ', category: 'LAB', location: '101' });
    expect(data).toMatchObject({ code: 'НБ-010', name: 'Тест' });
  });
  test('отклоняет ручное присвоение статуса выдачи', () => {
    expect(() => parse(schemas.equipmentEdit, { status: 'ISSUED' })).toThrow('status');
  });
  test('отклоняет роль при самостоятельной регистрации', () => {
    expect(() => parse(schemas.register, { name: 'Тест', email: 'test@example.com', password: 'secure-password', role: 'ADMIN' })).toThrow();
  });
  test('отклоняет пароль больше ограничения bcrypt в байтах', () => {
    expect(() => parse(schemas.register, { name: 'Тест', email: 'test@example.com', password: 'абв'.repeat(13) })).toThrow('password');
  });
  test('проверяет UUID оборудования и срок заявки', () => {
    expect(() => parse(schemas.createLoan, { equipmentId: 'a', dueAt: after.toISOString() })).toThrow('equipmentId');
    expect(parse(schemas.createLoan, { equipmentId: randomUUID(), dueAt: after.toISOString() }).dueAt).toBe(after.toISOString());
  });
  test('преобразует параметры страницы и ограничивает выдачу', () => {
    expect(pageOptions(parse(schemas.equipmentList, { page: '2', limit: '11' }))).toEqual({ skip: 11, take: 11 });
    expect(() => parse(schemas.equipmentList, { limit: '101' })).toThrow('limit');
  });
});
