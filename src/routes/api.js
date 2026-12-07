const express = require('express');
const { rateLimit } = require('express-rate-limit');
const multer = require('multer');
const api = require('../controllers/api');
const { authenticate, requireUser, requireRole } = require('../middleware/auth');
const { notFound } = require('../middleware/errors');

const router = express.Router();
const admin = requireRole('ADMIN');
const staff = requireRole('ADMIN', 'STAFF');
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1, parts: 2 } });
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 25, standardHeaders: 'draft-8', legacyHeaders: false,
  message: { error: 'Слишком много попыток входа. Повторите позже.' }
});

router.get('/health', api.health);
router.get('/settings', api.settings);
router.post('/auth/register', authLimit, api.register);
router.post('/auth/login', authLimit, api.login);
router.post('/auth/demo', authLimit, api.demo);
router.use(authenticate);
router.get('/auth/me', requireUser, api.me);
router.post('/auth/logout', requireUser, api.logout);
router.get('/overview', api.overview);
router.get('/users', staff, api.users);
router.patch('/users/:id/role', admin, api.role);
router.route('/equipment').get(api.equipment).post(admin, api.addItem);
router.route('/equipment/:id').get(api.item).patch(admin, api.editItem).delete(admin, api.archiveItem);
router.route('/equipment/:id/image').get(api.getImage).put(admin, upload.single('image'), api.setImage);
router.route('/loans').get(requireUser, api.loans).post(requireUser, api.newLoan);
router.get('/loans/:id', requireUser, api.loan);
router.post('/loans/:id/approve', staff, api.approveLoan);
router.post('/loans/:id/return', staff, api.returnLoan);
router.post('/loans/:id/cancel', requireUser, api.cancelLoan);
router.use(notFound);

module.exports = router;
