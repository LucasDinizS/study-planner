import { Router, type CookieOptions, type RequestHandler, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { loginSchema, registerSchema } from '@study-planner/shared';
import { SESSION_MS, type createAccountService, type CurrentUser, type SignedIn } from './accounts.ts';
import { HttpError } from './errors.ts';

type Accounts = ReturnType<typeof createAccountService>;

const COOKIE = 'session';
const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

const readToken = (header = '') => /(?:^|;\s*)session=([\w-]+)/.exec(header)?.[1];
const setCookie = (res: Response, token: string) =>
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: SESSION_MS });

export const currentUser = (res: Response): CurrentUser | null => res.locals.user ?? null;

export const requireUser: RequestHandler = (_req, res, next) => {
  if (!currentUser(res)) throw new HttpError(401, 'Sign in to continue');
  next();
};

/** SameSite cookies stop most cross-site requests. Browsers also label them, so refuse the rest. */
export const rejectCrossSite: RequestHandler = (req, _res, next) => {
  const site = req.get('sec-fetch-site');
  const isRead = req.method === 'GET' || req.method === 'HEAD';
  if (!isRead && site && site !== 'same-origin' && site !== 'none') throw new HttpError(403, 'Cross-site request refused');
  next();
};

export const loadUser = (accounts: Accounts): RequestHandler => async (req, res, next) => {
  const token = readToken(req.headers.cookie);
  const session = token ? await accounts.authenticate(token) : null;
  if (session) {
    res.locals.user = session.user;
    res.locals.token = token;
    if (session.extended) setCookie(res, token!);
  }
  next();
};

export function authRoutes(accounts: Accounts) {
  const router = Router();
  const limit = (max: number, minutes: number, options = {}) =>
    rateLimit({
      windowMs: minutes * 60_000,
      limit: max,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Too many attempts. Try again in a few minutes.' },
      ...options,
    });
  const signIn = (res: Response, { user, token }: SignedIn) => {
    setCookie(res, token);
    res.json({ email: user.email });
  };

  router.get('/me', (_req, res) => {
    const user = currentUser(res);
    res.json(user && { email: user.email });
  });
  router.post('/guest', limit(20, 60), async (_req, res) => {
    const user = currentUser(res);
    if (user) res.json({ email: user.email });
    else signIn(res, await accounts.createGuest());
  });
  router.post('/register', limit(10, 60), async (req, res) => {
    signIn(res, await accounts.register(registerSchema.parse(req.body), currentUser(res), res.locals.token));
  });
  router.post('/login', limit(10, 15, { skipSuccessfulRequests: true }), async (req, res) => {
    signIn(res, await accounts.login(loginSchema.parse(req.body), currentUser(res), res.locals.token));
  });
  router.post('/logout', async (_req, res) => {
    if (res.locals.token) await accounts.logout(res.locals.token);
    res.clearCookie(COOKIE, cookieOptions).status(204).end();
  });
  return router;
}
