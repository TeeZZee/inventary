const db = require('../db');
const ApiError = require('./errors');
const { personView, staff } = require('./accounts');
const { config } = require('../config');
const { pageOptions, requireFuture } = require('./validation');

const include = {
  equipment: { select: { id: true, code: true, name: true, category: true, location: true } },
  borrower: { select: personView },
  issuer: { select: personView },
  closer: { select: personView }
};

function present(loan, now = new Date()) {
  return { ...loan, overdue: loan.status === 'ACTIVE' && loan.dueAt < now };
}

function loanStatusFilter(status, now = new Date()) {
  if (status === 'OVERDUE') return { status: 'ACTIVE', dueAt: { lt: now } };
  if (status === 'ACTIVE') return { status, dueAt: { gte: now } };
  return { status };
}

async function list(input, actor) {
  const now = new Date();
  const search = { contains: input.q, mode: 'insensitive' };
  const where = {
    borrowerId: !staff(actor) || input.mine === 'true' ? actor.id : undefined,
    ...loanStatusFilter(input.status, now),
    OR: input.q ? [
      { equipment: { name: search } }, { equipment: { code: search } }, { borrower: { name: search } }
    ] : undefined
  };
  const [entries, total] = await db.$transaction([
    db.loan.findMany({ where, include, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], ...pageOptions(input) }),
    db.loan.count({ where })
  ]);
  return { items: entries.map(loan => present(loan, now)), total, page: input.page, limit: input.limit };
}

async function find(dbClient, id, actor) {
  const loan = await dbClient.loan.findFirst({
    where: { id, borrowerId: staff(actor) ? undefined : actor.id }, include
  });
  if (!loan) throw new ApiError(404, 'Запись о выдаче не найдена.');
  return loan;
}

async function detail(id, actor) {
  return present(await find(db, id, actor));
}

async function claimEquipment(tx, equipmentId) {
  const result = await tx.equipment.updateMany({
    where: { id: equipmentId, status: 'AVAILABLE' }, data: { status: 'ISSUED' }
  });
  if (!result.count) throw new ApiError(409, 'Оборудование уже недоступно для выдачи.');
}

async function create(input, actor) {
  const dueAt = requireFuture(input.dueAt);
  if (!staff(actor) && input.borrowerId && input.borrowerId !== actor.id) {
    throw new ApiError(403, 'Можно подать заявку только от своего имени.');
  }
  const borrowerId = input.borrowerId || actor.id;
  const now = new Date();

  return db.$transaction(async tx => {
    const item = await tx.equipment.findFirst({
      where: { id: input.equipmentId, status: { not: 'ARCHIVED' } }, select: { id: true, status: true }
    });
    if (!item) throw new ApiError(404, 'Оборудование не найдено.');
    if (item.status !== 'AVAILABLE') throw new ApiError(409, 'Оборудование недоступно.');
    const borrower = await tx.user.findUnique({ where: { id: borrowerId }, select: { id: true } });
    if (!borrower) throw new ApiError(404, 'Получатель не найден.');

    const data = { equipmentId: item.id, borrowerId, dueAt, purpose: input.purpose };
    if (staff(actor)) {
      await claimEquipment(tx, item.id);
      Object.assign(data, { issuerId: actor.id, issuedAt: now, status: 'ACTIVE' });
      await tx.loan.updateMany({
        where: { equipmentId: item.id, borrowerId, status: 'REQUESTED' },
        data: { status: 'CANCELLED', closedAt: now, closerId: actor.id }
      });
    } else {
      // Служебное обновление берёт блокировку строки до создания заявки.
      const available = await tx.equipment.updateMany({
        where: { id: item.id, status: 'AVAILABLE' }, data: { status: 'AVAILABLE' }
      });
      if (!available.count) throw new ApiError(409, 'Оборудование уже недоступно.');
    }
    return present(await tx.loan.create({ data, include }), now);
  });
}

async function updateState(tx, id, current, data) {
  const result = await tx.loan.updateMany({ where: { id, status: current }, data });
  if (!result.count) throw new ApiError(409, 'Операция уже обработана.');
}

async function approve(id, actor) {
  return db.$transaction(async tx => {
    const loan = await find(tx, id, actor);
    if (loan.status !== 'REQUESTED') throw new ApiError(409, 'Выдачу можно подтвердить только по открытой заявке.');
    requireFuture(loan.dueAt);
    await claimEquipment(tx, loan.equipmentId);
    await updateState(tx, id, 'REQUESTED', { status: 'ACTIVE', issuedAt: new Date(), issuerId: actor.id });
    return present(await find(tx, id, actor));
  });
}

async function finish(id, input, actor) {
  return db.$transaction(async tx => {
    const loan = await find(tx, id, actor);
    if (loan.status !== 'ACTIVE') throw new ApiError(409, 'Вернуть можно только выданное оборудование.');
    const item = await tx.equipment.updateMany({
      where: { id: loan.equipmentId, status: 'ISSUED' }, data: { status: input.condition }
    });
    if (!item.count) throw new ApiError(409, 'Оборудование уже возвращено.');
    await updateState(tx, id, 'ACTIVE', {
      status: 'RETURNED', closedAt: new Date(), closerId: actor.id, returnNote: input.note || ''
    });
    return present(await find(tx, id, actor));
  });
}

async function cancel(id, actor) {
  return db.$transaction(async tx => {
    await find(tx, id, actor);
    await updateState(tx, id, 'REQUESTED', { status: 'CANCELLED', closedAt: new Date(), closerId: actor.id });
    return present(await find(tx, id, actor));
  });
}

async function overview(actor) {
  if (!actor && !config.demo) throw new ApiError(401, 'Войдите, чтобы открыть обзор.');
  const now = new Date();
  const loanScope = !actor
    ? { borrower: { email: { endsWith: '@inventary.demo' } } }
    : staff(actor) ? {} : { borrowerId: actor.id };
  const [groups, overdue, recent] = await db.$transaction([
    db.equipment.groupBy({ by: ['status'], where: { status: { not: 'ARCHIVED' } }, _count: { _all: true } }),
    db.loan.count({ where: { ...loanScope, status: 'ACTIVE', dueAt: { lt: now } } }),
    db.loan.findMany({ where: loanScope, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], take: 5, include })
  ]);
  const counts = Object.fromEntries(groups.map(group => [group.status, group._count._all]));
  return {
    total: groups.reduce((sum, group) => sum + group._count._all, 0),
    available: counts.AVAILABLE || 0,
    issued: counts.ISSUED || 0,
    maintenance: counts.MAINTENANCE || 0,
    overdue,
    recent: recent.map(loan => present(loan, now))
  };
}

module.exports = { list, detail, create, approve, finish, cancel, overview, present, loanStatusFilter };
