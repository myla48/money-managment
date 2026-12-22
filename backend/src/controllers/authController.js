import { env } from '../config/env.js';
import { loginUser, registerUser } from '../services/authService.js';
import { getSessionCookieOptions, signSessionToken } from '../utils/session.js';

function attachSessionCookie(res, userId) {
  const token = signSessionToken(userId);
  res.cookie(env.sessionCookieName, token, getSessionCookieOptions());
}

export async function register(req, res, next) {
  try {
    const user = await registerUser(req.body ?? {});
    attachSessionCookie(res, user.id);
    res.status(201).json({ user });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const user = await loginUser(req.body ?? {});
    attachSessionCookie(res, user.id);
    res.status(200).json({ user });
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
