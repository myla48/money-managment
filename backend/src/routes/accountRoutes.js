import { Router } from 'express';
import {
  getAccounts,
  patchAccount,
  postAccount,
  removeAccount,
} from '../controllers/accountController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/', getAccounts);
router.post('/', postAccount);
router.patch('/:id', patchAccount);
router.delete('/:id', removeAccount);

export default router;
