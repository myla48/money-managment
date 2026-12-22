import { Router } from 'express';
import healthRoutes from './healthRoutes.js';

const router = Router();

router.use('/health', healthRoutes);

// Future phases will mount feature routers here:
// router.use('/auth', authRoutes);
// router.use('/accounts', accountRoutes);
// router.use('/categories', categoryRoutes);
// router.use('/transactions', transactionRoutes);
// router.use('/savings-goals', savingsGoalRoutes);
// router.use('/analytics', analyticsRoutes);

export default router;
