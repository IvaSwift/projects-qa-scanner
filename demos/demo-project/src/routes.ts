import express from 'express';

const router = express.Router();

// TODO: add input validation middleware
// TODO: add rate limiting
// FIXME: no authentication on /admin route
// HACK: temporarily disabled auth check for demo
router.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

router.get('/api/users', (_req, res) => {
  // TODO: paginate results
  // FIXME: no authorisation check
  res.json([{ id: 1, name: 'Alice' }, { id: 2, name: 'Bob' }]);
});

router.post('/api/users', (_req, res) => {
  // TODO: validate request body with Zod
  // TODO: hash password before storing
  res.status(201).json({ id: 3, name: 'Charlie' });
});

router.get('/admin', (_req, res) => {
  // FIXME: this endpoint should require admin auth
  res.json({ secret: 'admin data' });
});

export default router;
