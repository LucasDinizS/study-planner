import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, isNull, lt, notExists } from 'drizzle-orm';
import type { Credentials, UserView } from '@study-planner/shared';
import type { Db } from './db/client.ts';
import { authSessions, plans, users } from './db/schema.ts';
import { HttpError } from './errors.ts';
import { hashPassword, verifyPassword } from './passwords.ts';

const DAY_MS = 86_400_000;
export const SESSION_MS = 30 * DAY_MS;

export interface CurrentUser extends UserView {
  id: string;
}

export interface SignedIn {
  user: CurrentUser;
  token: string;
}

/** Only the hash is stored, so a leaked database does not leak usable sessions. */
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

// Verified when an email is unknown, so response time does not reveal who has an account.
const decoyHash = hashPassword(randomBytes(16).toString('hex'));

export function createAccountService(db: Db, now: () => Date = () => new Date()) {
  async function startSession(tx: Db, userId: string, replacing?: string): Promise<string> {
    if (replacing) await tx.delete(authSessions).where(eq(authSessions.tokenHash, hashToken(replacing)));
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(now().getTime() + SESSION_MS);
    await tx.insert(authSessions).values({ tokenHash: hashToken(token), userId, expiresAt });
    return token;
  }

  return {
    /** Returns the user, and whether the session was extended and needs a fresh cookie. */
    async authenticate(token: string): Promise<{ user: CurrentUser; extended: boolean } | null> {
      const tokenHash = hashToken(token);
      const [row] = await db
        .select({ id: users.id, email: users.email, expiresAt: authSessions.expiresAt })
        .from(authSessions)
        .innerJoin(users, eq(users.id, authSessions.userId))
        .where(and(eq(authSessions.tokenHash, tokenHash), gt(authSessions.expiresAt, now())));
      if (!row) return null;
      const extended = row.expiresAt.getTime() - now().getTime() < SESSION_MS / 2;
      if (extended) {
        const expiresAt = new Date(now().getTime() + SESSION_MS);
        await db.update(authSessions).set({ expiresAt }).where(eq(authSessions.tokenHash, tokenHash));
      }
      return { user: { id: row.id, email: row.email }, extended };
    },

    createGuest: (): Promise<SignedIn> =>
      db.transaction(async (tx) => {
        const [user] = await tx.insert(users).values({}).returning({ id: users.id, email: users.email });
        return { user: user!, token: await startSession(tx, user!.id) };
      }),

    /** A guest who registers keeps the same user row, and with it every plan. */
    async register({ email, password }: Credentials, current: CurrentUser | null, token?: string): Promise<SignedIn> {
      const passwordHash = await hashPassword(password);
      return db.transaction(async (tx) => {
        const [taken] = await tx.select({ id: users.id }).from(users).where(eq(users.email, email));
        if (taken) throw new HttpError(409, 'This email already has an account. Sign in instead.');
        const [upgraded] =
          current && current.email === null
            ? await tx
                .update(users)
                .set({ email, passwordHash })
                .where(and(eq(users.id, current.id), isNull(users.email)))
                .returning({ id: users.id })
            : [];
        // The unique index settles two simultaneous sign-ups with one email.
        const [created] = upgraded
          ? [upgraded]
          : await tx.insert(users).values({ email, passwordHash }).onConflictDoNothing().returning({ id: users.id });
        if (!created) throw new HttpError(409, 'This email already has an account. Sign in instead.');
        return { user: { id: created.id, email }, token: await startSession(tx, created.id, token) };
      });
    },

    /** Signing in as a guest moves the guest's plans into the account. */
    async login({ email, password }: Credentials, current: CurrentUser | null, token?: string): Promise<SignedIn> {
      const [user] = await db.select().from(users).where(eq(users.email, email));
      const valid = await verifyPassword(password, user?.passwordHash ?? (await decoyHash));
      if (!user || !valid) throw new HttpError(401, 'Wrong email or password');
      return db.transaction(async (tx) => {
        if (current && current.email === null) {
          await tx.update(plans).set({ userId: user.id }).where(eq(plans.userId, current.id));
          await tx.delete(users).where(and(eq(users.id, current.id), isNull(users.email)));
        }
        return { user: { id: user.id, email: user.email }, token: await startSession(tx, user.id, token) };
      });
    },

    logout: async (token: string): Promise<void> => {
      await db.delete(authSessions).where(eq(authSessions.tokenHash, hashToken(token)));
    },

    /** Drops expired sessions, then guests nobody can sign in to anymore. */
    async cleanUp(): Promise<void> {
      await db.delete(authSessions).where(lt(authSessions.expiresAt, now()));
      const sessionsOfUser = db.select().from(authSessions).where(eq(authSessions.userId, users.id));
      await db.delete(users).where(and(isNull(users.email), notExists(sessionsOfUser)));
    },
  };
}
