import { Router } from 'express';
import accountRoutes from './accountRoutes.js';
import analyticsRoutes from './analyticsRoutes.js';
import authRoutes from './authRoutes.js';
import bankRoutes from './bankRoutes.js';
import categoryRoutes from './categoryRoutes.js';
import healthRoutes from './healthRoutes.js';
import loanRoutes from './loanRoutes.js';
import savingsGoalRoutes from './savingsGoalRoutes.js';
import transactionRoutes from './transactionRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/accounts', accountRoutes);
router.use('/banks', bankRoutes);
router.use('/categories', categoryRoutes);
router.use('/transactions', transactionRoutes);
router.use('/savings-goals', savingsGoalRoutes);
router.use('/loans', loanRoutes);
router.use('/analytics', analyticsRoutes);

export default router;
