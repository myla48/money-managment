import {
  createCategory,
  deleteCategory,
  listCategories,
} from '../services/categoryService.js';

export async function getCategories(req, res, next) {
  try {
    const categories = await listCategories(req.user.id, {
      type: req.query.type,
    });
    res.status(200).json({ categories });
  } catch (error) {
    next(error);
  }
}

export async function postCategory(req, res, next) {
  try {
    const category = await createCategory(req.user.id, req.body ?? {});
    res.status(201).json({ category });
  } catch (error) {
    next(error);
  }
}

export async function removeCategory(req, res, next) {
  try {
    await deleteCategory(req.user.id, req.params.id);
    res.status(200).json({ message: 'Category deleted.' });
  } catch (error) {
    next(error);
  }
}
