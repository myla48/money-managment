import { Router } from 'express';
import accountRoutes from './accountRoutes.js';
import authRoutes from './authRoutes.js';
import categoryRoutes from './categoryRoutes.js';
import healthRoutes from './healthRoutes.js';
import transactionRoutes from './transactionRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/accounts', accountRoutes);
router.use('/categories', categoryRoutes);
router.use('/transactions', transactionRoutes);

// Future phases will mount feature routers here:
// router.use('/savings-goals', savingsGoalRoutes);
// router.use('/analytics', analyticsRoutes);

export default router;
