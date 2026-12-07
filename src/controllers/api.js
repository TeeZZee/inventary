const db = require('../db');
const { config } = require('../config');
const accounts = require('../services/accounts');
const equipment = require('../services/equipment');
const loans = require('../services/loans');
const { schemas, parse } = require('../services/validation');

const id = req => parse(schemas.uuid, req.params.id);

exports.health = async (req, res) => {
  try {
    await db.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'up' });
  } catch {
    res.status(503).json({ status: 'unavailable', database: 'down' });
  }
};
exports.settings = (req, res) => res.json({ demo: config.demo, downloads: config.downloads });
exports.overview = async (req, res) => res.json(await loans.overview(req.user));
exports.register = async (req, res) => res.status(201).json(await accounts.register(parse(schemas.register, req.body)));
exports.login = async (req, res) => res.json(await accounts.login(parse(schemas.login, req.body)));
exports.demo = async (req, res) => res.json(await accounts.demoLogin(parse(schemas.demo, req.body).role));
exports.me = (req, res) => res.json(req.user);
exports.logout = async (req, res) => {
  await accounts.logout(req.sessionId);
  res.sendStatus(204);
};
exports.users = async (req, res) => res.json(await accounts.list(parse(schemas.users, req.query), req.user));
exports.role = async (req, res) => res.json(await accounts.changeRole(id(req), parse(schemas.role, req.body).role, req.user));
exports.equipment = async (req, res) => res.json(await equipment.list(parse(schemas.equipmentList, req.query), req.user));
exports.item = async (req, res) => res.json(await equipment.detail(id(req), req.user));
exports.addItem = async (req, res) => {
  const item = await equipment.create(parse(schemas.equipmentCreate, req.body));
  res.location(`/api/equipment/${item.id}`).status(201).json(item);
};
exports.editItem = async (req, res) => res.json(await equipment.edit(id(req), parse(schemas.equipmentEdit, req.body), req.user));
exports.archiveItem = async (req, res) => {
  await equipment.archive(id(req), req.user);
  res.sendStatus(204);
};
exports.getImage = async (req, res) => res.type('image/webp').set('Cache-Control', 'private, no-cache').send(await equipment.getImage(id(req), req.user));
exports.setImage = async (req, res) => res.json(await equipment.setImage(id(req), req.file, req.user));
exports.loans = async (req, res) => res.json(await loans.list(parse(schemas.loans, req.query), req.user));
exports.loan = async (req, res) => res.json(await loans.detail(id(req), req.user));
exports.newLoan = async (req, res) => {
  const entry = await loans.create(parse(schemas.createLoan, req.body), req.user);
  res.location(`/api/loans/${entry.id}`).status(201).json(entry);
};
exports.approveLoan = async (req, res) => res.json(await loans.approve(id(req), req.user));
exports.returnLoan = async (req, res) => res.json(await loans.finish(id(req), parse(schemas.returnLoan, req.body), req.user));
exports.cancelLoan = async (req, res) => res.json(await loans.cancel(id(req), req.user));
