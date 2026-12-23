import { Router } from 'express';
import {
  getAccounts,
  patchAccount,
  postAccount,
  postSetupAccounts,
  removeAccount,
} from '../controllers/accountController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/', getAccounts);
router.post('/setup', postSetupAccounts);
router.post('/', postAccount);
router.patch('/:id', patchAccount);
router.delete('/:id', removeAccount);

export default router;
