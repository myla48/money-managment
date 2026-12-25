import { env } from '../config/env.js';
import {
  loginUser,
  registerUser,
  requestPasswordReset,
  resetPassword as resetPasswordService,
  verifyResetCode as verifyResetCodeService,
} from '../services/authService.js';
import { getSessionCookieOptions, signSessionToken } from '../utils/session.js';

function attachSessionCookie(res, userId, tokenVersion = 0) {
  const token = signSessionToken(userId, tokenVersion);
  res.cookie(env.sessionCookieName, token, getSessionCookieOptions());
}

function stripInternalUserFields(user) {
  const { tokenVersion: _ignored, ...safeUser } = user;
  return safeUser;
}

export async function register(req, res, next) {
  try {
    const user = await registerUser(req.body ?? {});
    attachSessionCookie(res, user.id, user.tokenVersion);
    res.status(201).json({ user: stripInternalUserFields(user) });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const user = await loginUser(req.body ?? {});
    attachSessionCookie(res, user.id, user.tokenVersion);
    res.status(200).json({ user: stripInternalUserFields(user) });
  } catch (error) {
    next(error);
  }
}

export function logout(_req, res) {
  res.clearCookie(env.sessionCookieName, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    path: '/',
  });
  res.status(200).json({ message: 'Signed out successfully.' });
}

export function me(req, res) {
  res.status(200).json({ user: req.user });
}

export async function forgotPassword(req, res, next) {
  try {
    const result = await requestPasswordReset(req.body ?? {});
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function verifyResetCode(req, res, next) {
  try {
    const result = await verifyResetCodeService(req.body ?? {});
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const result = await resetPasswordService(req.body ?? {});
    res.clearCookie(env.sessionCookieName, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.nodeEnv === 'production',
      path: '/',
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
