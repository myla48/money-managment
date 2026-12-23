import {
  createAccount,
  deleteAccount,
  listAccountsWithBalances,
  setupInitialAccounts,
  updateAccount,
} from '../services/accountService.js';

export async function getAccounts(req, res, next) {
  try {
    const includeArchived = req.query.includeArchived === 'true';
    const result = await listAccountsWithBalances(req.user.id, { includeArchived });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function postAccount(req, res, next) {
  try {
    const account = await createAccount(req.user.id, req.body ?? {});
    res.status(201).json({ account });
  } catch (error) {
    next(error);
  }
}

export async function patchAccount(req, res, next) {
  try {
    const account = await updateAccount(req.user.id, req.params.id, req.body ?? {});
    res.status(200).json({ account });
  } catch (error) {
    next(error);
  }
}

export async function removeAccount(req, res, next) {
  try {
    await deleteAccount(req.user.id, req.params.id);
    res.status(200).json({ message: 'Account deleted.' });
  } catch (error) {
    next(error);
  }
}

export async function postSetupAccounts(req, res, next) {
  try {
    const result = await setupInitialAccounts(
      req.user.id,
      req.body?.accounts ?? [],
    );
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}
