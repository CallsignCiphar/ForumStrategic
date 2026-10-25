/** Shape checks only; current account, expiry and single-use checks remain on the server. */
const URL_TOKEN = /^[A-Za-z0-9_-]+$/;
export const resetLinkUnavailable = 'This reset link is invalid, has expired or has already been used. Request a new link.';
export const invitationLinkUnavailable = 'This invitation link is invalid or has expired. Request a new invitation from PSF.';
export function isPasswordResetLinkToken(value: string): boolean {
  return value.length >= 20 && value.length <= 100 && URL_TOKEN.test(value);
}
export function isInvitationLinkToken(value: string): boolean {
  return value.length >= 40 && value.length <= 100 && URL_TOKEN.test(value);
}
