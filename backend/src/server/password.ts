import { hash, verify } from "@node-rs/argon2";

// OWASP-recommended argon2id parameters (19 MiB, 2 iterations).
const OPTS = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (pw: string) => hash(pw, OPTS);
export async function verifyPassword(stored: string, pw: string) {
  try { return await verify(stored, pw); } catch { return false; }
}

const COMMON = new Set([
  "password", "password1", "password123", "1234567890", "12345678910", "qwertyuiop", "iloveyou12", "pakistan123", "pakistan1947",
  "letmein123", "welcome123", "admin12345", "abc1234567", "passw0rd12", "football12", "1q2w3e4r5t", "qwerty1234", "zaq12wsxcde",
]);

/** Returns an error message, or null when the password is acceptable. */
export function passwordProblem(pw: string, email?: string, name?: string): string | null {
  if (pw.length < 10) return "Use at least 10 characters.";
  if (pw.length > 128) return "Use at most 128 characters.";
  if (!/\p{L}/u.test(pw) || !/[0-9]/.test(pw)) return "Use at least one letter and one number.";
  const low = pw.toLowerCase();
  if (COMMON.has(low)) return "That password is too common.";
  if (/^(.)\1+$/.test(pw)) return "That password is too easy to guess.";
  if (email && low.includes(email.split("@")[0].toLowerCase()) && email.split("@")[0].length >= 4) return "Don’t include your email in your password.";
  if (name && name.length >= 4 && low.includes(name.toLowerCase().split(" ")[0])) return "Don’t include your name in your password.";
  return null;
}

/** Verifying against a real (throwaway) hash keeps login timing equal when the email does not exist. */
let dummy: Promise<string> | null = null;
export const dummyHash = () => (dummy ??= hash("not-a-real-password-" + Math.random(), OPTS));
