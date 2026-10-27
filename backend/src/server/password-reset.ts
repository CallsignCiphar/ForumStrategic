import { and, eq, gt, isNull } from 'drizzle-orm';
import { db, schema } from '@/db/client';
import { sha256 } from './crypto';
import { HttpError } from './http';
import { accountIsAvailable } from './account-state';
import { resetLinkUnavailable } from '../../../shared/auth-links';

export const unavailableResetLink = () => new HttpError(400, 'reset_link_unavailable', resetLinkUnavailable, 'token');
export const currentResetToken = (token: string) => and(
  eq(schema.authTokens.tokenHash, sha256(token)),
  eq(schema.authTokens.kind, 'reset_password'),
  isNull(schema.authTokens.usedAt),
  gt(schema.authTokens.expiresAt, new Date()),
);
/** Inspect without consuming the token, creating a session or disclosing an identity. */
export async function passwordResetCandidate(token: string) {
  const [candidate] = await db.select({ user: schema.users }).from(schema.authTokens)
    .innerJoin(schema.users, eq(schema.users.id, schema.authTokens.userId))
    .where(currentResetToken(token)).limit(1);
  if (!candidate || !accountIsAvailable(candidate.user) || !candidate.user.passwordHash.startsWith('$argon2')) {
    throw unavailableResetLink();
  }
  return candidate.user;
}
