const { z } = require('zod');
const ApiError = require('./errors');

const categories = ['COMPUTER', 'LAB', 'MEDIA', 'ACCESSORIES'];
const equipmentStatuses = ['AVAILABLE', 'ISSUED', 'MAINTENANCE', 'ARCHIVED'];
const loanStatuses = ['REQUESTED', 'ACTIVE', 'RETURNED', 'CANCELLED', 'OVERDUE'];
const roles = ['USER', 'STAFF', 'ADMIN'];

const required = max => z.string().trim().min(1).max(max);
const text = max => z.string().trim().max(max);
const email = z.email().max(200).transform(value => value.toLowerCase());
const uuid = z.uuid();
const password = z.string().min(8).refine(value => Buffer.byteLength(value) <= 72);
const paging = {
  q: text(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  page: z.coerce.number().int().min(1).max(10000).default(1)
};
const equipmentFields = {
  code: required(32).transform(value => value.toUpperCase()),
  name: required(120),
  category: z.enum(categories),
  location: required(100),
  description: text(2000).optional(),
  status: z.enum(['AVAILABLE', 'MAINTENANCE']).optional()
};

const schemas = {
  uuid,
  register: z.object({ name: required(100), email, password, group: text(50).optional() }).strict(),
  login: z.object({ email, password: z.string().min(1).refine(value => Buffer.byteLength(value) <= 72) }).strict(),
  demo: z.object({ role: z.enum(roles) }).strict(),
  equipmentList: z.object({
    ...paging, category: z.enum(categories).optional(),
    status: z.enum(equipmentStatuses).optional()
  }),
  equipmentCreate: z.object(equipmentFields).strict(),
  equipmentEdit: z.object(equipmentFields).partial().strict().refine(value => Object.keys(value).length > 0),
  loans: z.object({ ...paging, status: z.enum(loanStatuses).optional(), mine: z.enum(['true', 'false']).optional() }),
  createLoan: z.object({
    equipmentId: uuid, borrowerId: uuid.optional(), dueAt: z.iso.datetime({ offset: true }),
    purpose: text(500).optional()
  }).strict(),
  returnLoan: z.object({ condition: z.enum(['AVAILABLE', 'MAINTENANCE']), note: text(500).optional() }).strict(),
  users: z.object({ ...paging, role: z.enum(roles).optional() }),
  role: z.object({ role: z.enum(roles) }).strict()
};

function parse(schema, value) {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const field = result.error.issues[0]?.path.join('.');
  throw new ApiError(400, field ? `Проверьте поле «${field}».` : 'Некорректные данные запроса.');
}

function requireFuture(value, now = new Date()) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date <= now) {
    throw new ApiError(400, 'Дата возврата должна быть позже текущего времени.');
  }
  return date;
}

const pageOptions = ({ page, limit }) => ({ skip: (page - 1) * limit, take: limit });

module.exports = { schemas, parse, requireFuture, pageOptions };
