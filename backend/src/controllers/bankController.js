import {
  BANK_ACCOUNT_TYPES,
  ETHIOPIAN_BANKS,
} from '../constants/ethiopianBanks.js';
import {
  addAccountToBank,
  createBank,
  deleteBank,
  depositToBankAccount,
  listBanksWithAccounts,
  transferBetweenAccounts,
  updateBank,
  withdrawFromBankAccount,
} from '../services/bankService.js';

export function getBankPresets(_req, res) {
  res.status(200).json({
    banks: ETHIOPIAN_BANKS,
    accountTypes: BANK_ACCOUNT_TYPES,
  });
}

export async function getBanks(req, res, next) {
  try {
    const includeArchived = req.query.includeArchived === 'true';
    const search = req.query.search || '';
    const result = await listBanksWithAccounts(req.user.id, {
      includeArchived,
      search,
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function postBank(req, res, next) {
  try {
    const bank = await createBank(req.user.id, req.body ?? {});
    res.status(201).json({ bank });
  } catch (error) {
    next(error);
  }
}

export async function patchBank(req, res, next) {
  try {
    const bank = await updateBank(req.user.id, req.params.id, req.body ?? {});
    res.status(200).json({ bank });
  } catch (error) {
    next(error);
  }
}

export async function removeBank(req, res, next) {
  try {
    await deleteBank(req.user.id, req.params.id);
    res.status(200).json({ message: 'Bank removed.' });
  } catch (error) {
    next(error);
  }
}

export async function postBankAccount(req, res, next) {
  try {
    const account = await addAccountToBank(
      req.user.id,
      req.params.id,
      req.body ?? {},
    );
    res.status(201).json({ account });
  } catch (error) {
    next(error);
  }
}

export async function postBankDeposit(req, res, next) {
  try {
    const result = await depositToBankAccount(req.user.id, req.body ?? {});
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function postBankWithdraw(req, res, next) {
  try {
    const result = await withdrawFromBankAccount(req.user.id, req.body ?? {});
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function postBankTransfer(req, res, next) {
  try {
    const result = await transferBetweenAccounts(req.user.id, req.body ?? {});
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}
