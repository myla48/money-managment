import { Router } from 'express';
import authRoutes from './authRoutes.js';
import healthRoutes from './healthRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);

// Future phases will mount feature routers here:
// router.use('/accounts', accountRoutes);
// router.use('/categories', categoryRoutes);
// router.use('/transactions', transactionRoutes);
// router.use('/savings-goals', savingsGoalRoutes);
// router.use('/analytics', analyticsRoutes);

export default router;
