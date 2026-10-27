import { z } from 'zod';
import { api } from '@/server/route';
import { body, clientIp, ok } from '@/server/http';
import { limit } from '@/server/rate-limit';
import { passwordResetCandidate } from '@/server/password-reset';
import { isPasswordResetLinkToken, resetLinkUnavailable } from '../../../../../../../shared/auth-links';

/** POST keeps tokens out of API URLs; CSRF and private no-store headers still apply. */
export const POST = api(async req => {
  await limit('reset-inspect:ip:' + clientIp(req), 30, 900);
  const { token } = await body(req, z.object({
    token: z.string().refine(isPasswordResetLinkToken, resetLinkUnavailable),
  }).strict(), 2048);
  await passwordResetCandidate(token);
  return ok({ valid: true });
});
