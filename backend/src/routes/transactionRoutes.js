import { Router } from 'express';
import {
  getTransactions,
  postTransaction,
  removeTransaction,
} from '../controllers/transactionController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/', getTransactions);
router.post('/', postTransaction);
router.delete('/:id', removeTransaction);

export default router;
