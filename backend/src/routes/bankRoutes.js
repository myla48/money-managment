import { Router } from 'express';
import {
  getBankPresets,
  getBanks,
  patchBank,
  postBank,
  postBankAccount,
  postBankDeposit,
  postBankTransfer,
  postBankWithdraw,
  removeBank,
} from '../controllers/bankController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/presets', getBankPresets);
router.get('/', getBanks);
router.post('/', postBank);
router.post('/deposit', postBankDeposit);
router.post('/withdraw', postBankWithdraw);
router.post('/transfer', postBankTransfer);
router.patch('/:id', patchBank);
router.delete('/:id', removeBank);
router.post('/:id/accounts', postBankAccount);

export default router;
