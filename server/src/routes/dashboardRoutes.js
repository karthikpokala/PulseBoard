import { Router } from 'express';
import { getDashboardSummary, getPublicStatus } from '../controllers/dashboardController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/public/status', getPublicStatus);
router.get('/dashboard/summary', requireAuth, getDashboardSummary);

export default router;
