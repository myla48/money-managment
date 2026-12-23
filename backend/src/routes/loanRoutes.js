import { Router } from 'express';
import {
  getLoans,
  postLoan,
  postLoanRepayment,
  removeLoan,
} from '../controllers/loanController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/', getLoans);
router.post('/', postLoan);
router.post('/:id/repayments', postLoanRepayment);
router.delete('/:id', removeLoan);

export default router;
