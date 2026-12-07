const sharp = require('sharp');
const db = require('../db');
const ApiError = require('./errors');
const { pageOptions } = require('./validation');

const view = {
  id: true, code: true, name: true, category: true, location: true, description: true,
  status: true, createdAt: true, updatedAt: true
};

function publicView(row) {
  return { ...row, imageUrl: row.imageUrl ? `/api/equipment/${row.id}/image?v=${row.updatedAt.getTime()}` : null };
}

async function hasImage(items) {
  if (!items.length) return [];
  const images = await db.equipment.findMany({
    where: { id: { in: items.map(item => item.id) }, image: { not: null } }, select: { id: true }
  });
  const ids = new Set(images.map(row => row.id));
  return items.map(item => publicView({ ...item, imageUrl: ids.has(item.id) }));
}

async function list(input, actor) {
  const includeArchived = actor?.role === 'ADMIN' && input.status === 'ARCHIVED';
  const where = {
    category: input.category,
    status: includeArchived ? 'ARCHIVED' : { not: 'ARCHIVED', equals: input.status },
    OR: input.q ? [
      { name: { contains: input.q, mode: 'insensitive' } },
      { code: { contains: input.q, mode: 'insensitive' } },
      { location: { contains: input.q, mode: 'insensitive' } }
    ] : undefined
  };
  const [rows, total] = await db.$transaction([
    db.equipment.findMany({ where, select: view, orderBy: [{ name: 'asc' }, { id: 'asc' }], ...pageOptions(input) }),
    db.equipment.count({ where })
  ]);
  return { items: await hasImage(rows), total, page: input.page, limit: input.limit };
}

async function detail(id, actor) {
  const item = await db.equipment.findFirst({
    where: { id, status: actor?.role === 'ADMIN' ? undefined : { not: 'ARCHIVED' } }, select: view
  });
  if (!item) throw new ApiError(404, 'Оборудование не найдено.');
  return (await hasImage([item]))[0];
}

async function create(data) {
  return publicView(await db.equipment.create({ data, select: view }));
}

async function edit(id, data, actor) {
  const result = await db.equipment.updateMany({
    where: { id, status: { notIn: data.status ? ['ISSUED', 'ARCHIVED'] : ['ARCHIVED'] } }, data
  });
  if (!result.count) {
    await detail(id, actor);
    throw new ApiError(409, 'Этот статус меняется через операции выдачи и возврата.');
  }
  return detail(id, actor);
}

async function archive(id, actor) {
  await db.$transaction(async tx => {
    const result = await tx.equipment.updateMany({
      where: { id, status: { in: ['AVAILABLE', 'MAINTENANCE'] } }, data: { status: 'ARCHIVED' }
    });
    if (!result.count) {
      const item = await tx.equipment.findUnique({ where: { id }, select: { status: true } });
      if (!item || item.status === 'ARCHIVED') throw new ApiError(404, 'Оборудование не найдено.');
      throw new ApiError(409, 'Сначала оформите возврат оборудования.');
    }
    await tx.loan.updateMany({
      where: { equipmentId: id, status: 'REQUESTED' }, data: { status: 'CANCELLED', closedAt: new Date(), closerId: actor.id }
    });
  });
}

async function setImage(id, file, actor) {
  if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
    throw new ApiError(400, 'Допустимые форматы изображения — JPEG, PNG и WebP.');
  }
  let image;
  try {
    const processor = sharp(file.buffer, { limitInputPixels: 12000000 });
    const { format } = await processor.metadata();
    const formats = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
    if (formats[format] !== file.mimetype) throw new Error('Invalid image type');
    image = await processor.rotate().resize(900, 900, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
  } catch {
    throw new ApiError(400, 'Файл не удалось прочитать как изображение допустимого формата.');
  }
  await edit(id, { image }, actor);
  return detail(id, actor);
}

async function getImage(id, actor) {
  const item = await db.equipment.findFirst({
    where: { id, status: actor?.role === 'ADMIN' ? undefined : { not: 'ARCHIVED' } }, select: { image: true }
  });
  if (!item?.image) throw new ApiError(404, 'Изображение не найдено.');
  return Buffer.from(item.image);
}

module.exports = { view, list, detail, create, edit, archive, setImage, getImage };
