const NAME = 'taventra_token';
const prod = process.env.NODE_ENV === 'production';
const opts = {
  httpOnly: true,
  secure: prod,
  sameSite: process.env.COOKIE_SAMESITE || (prod ? 'none' : 'lax'),
  path: '/',
};

export const setSession = (res, token) => res.cookie(NAME, token, { ...opts, maxAge: 7 * 24 * 60 * 60 * 1000 });
export const clearSession = (res) => res.clearCookie(NAME, opts);
export const readSession = (req) => req.cookies?.[NAME] || '';