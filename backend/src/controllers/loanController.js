import {
  createLoan,
  deleteLoan,
  listLoans,
  recordLoanRepayment,
} from '../services/loanService.js';

export async function getLoans(req, res, next) {
  try {
    const result = await listLoans(req.user.id, {
      direction: req.query.direction,
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function postLoan(req, res, next) {
  try {
    const loan = await createLoan(req.user.id, req.body ?? {});
    res.status(201).json({ loan });
  } catch (error) {
    next(error);
  }
}

export async function postLoanRepayment(req, res, next) {
  try {
    const loan = await recordLoanRepayment(
      req.user.id,
      req.params.id,
      req.body ?? {},
    );
    res.status(201).json({ loan });
  } catch (error) {
    next(error);
  }
}

export async function removeLoan(req, res, next) {
  try {
    await deleteLoan(req.user.id, req.params.id);
    res.status(200).json({ message: 'Loan record deleted.' });
  } catch (error) {
    next(error);
  }
}
