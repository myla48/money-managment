import { Router } from 'express';
import {
  getSavingsGoals,
  patchSavingsGoal,
  postGoalDeposit,
  postGoalWithdraw,
  postSavingsGoal,
  removeSavingsGoal,
} from '../controllers/savingsGoalController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/', getSavingsGoals);
router.post('/', postSavingsGoal);
router.patch('/:id', patchSavingsGoal);
router.delete('/:id', removeSavingsGoal);
router.post('/:id/deposit', postGoalDeposit);
router.post('/:id/withdraw', postGoalWithdraw);

export default router;
