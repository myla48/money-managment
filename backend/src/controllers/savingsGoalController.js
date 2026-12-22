import {
  createSavingsGoal,
  deleteSavingsGoal,
  listSavingsGoals,
  recordSavingsMovement,
  updateSavingsGoal,
} from '../services/savingsGoalService.js';

export async function getSavingsGoals(req, res, next) {
  try {
    const result = await listSavingsGoals(req.user.id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function postSavingsGoal(req, res, next) {
  try {
    const goal = await createSavingsGoal(req.user.id, req.body ?? {});
    res.status(201).json({ goal });
  } catch (error) {
    next(error);
  }
}

export async function patchSavingsGoal(req, res, next) {
  try {
    const goal = await updateSavingsGoal(req.user.id, req.params.id, req.body ?? {});
    res.status(200).json({ goal });
  } catch (error) {
    next(error);
  }
}

export async function removeSavingsGoal(req, res, next) {
  try {
    await deleteSavingsGoal(req.user.id, req.params.id);
    res.status(200).json({ message: 'Savings goal deleted.' });
  } catch (error) {
    next(error);
  }
}

export async function postGoalDeposit(req, res, next) {
  try {
    const result = await recordSavingsMovement(
      req.user.id,
      req.params.id,
      'DEPOSIT',
      req.body ?? {},
    );
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function postGoalWithdraw(req, res, next) {
  try {
    const result = await recordSavingsMovement(
      req.user.id,
      req.params.id,
      'WITHDRAW',
      req.body ?? {},
    );
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}
