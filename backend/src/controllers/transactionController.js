import {
  createTransaction,
  deleteTransaction,
  listTransactions,
} from '../services/transactionService.js';

export async function getTransactions(req, res, next) {
  try {
    const result = await listTransactions(req.user.id, req.query);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function postTransaction(req, res, next) {
  try {
    const transaction = await createTransaction(req.user.id, req.body ?? {});
    res.status(201).json({ transaction });
  } catch (error) {
    next(error);
  }
}

export async function removeTransaction(req, res, next) {
  try {
    await deleteTransaction(req.user.id, req.params.id);
    res.status(200).json({ message: 'Transaction deleted.' });
  } catch (error) {
    next(error);
  }
}
