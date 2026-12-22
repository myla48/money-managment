import { Router } from 'express';
import { getOverview } from '../controllers/analyticsController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/overview', getOverview);

export default router;
