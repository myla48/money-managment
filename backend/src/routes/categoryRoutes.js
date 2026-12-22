import { Router } from 'express';
import {
  getCategories,
  postCategory,
  removeCategory,
} from '../controllers/categoryController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/', getCategories);
router.post('/', postCategory);
router.delete('/:id', removeCategory);

export default router;
