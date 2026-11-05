/**
 * Versions of the legal texts users accept. Bump when the wording of the Terms/Privacy Policy
 * or the Contributor Agreement changes materially (frontend/src/lib/policies.ts → `updated`),
 * so every acceptance record says exactly which text was agreed to.
 */
export const TERMS_VERSION = "2026-11-04-account-controls";
export const CONTRIBUTOR_AGREEMENT_VERSION = "2026-11-03";

/** Public editorial policy; not an account acceptance agreement. */
export const EDITORIAL_POLICY_VERSION = "2026-11-04";

/** Essential browser preferences and versioned optional consent; no change to the Contributor Agreement. */
export {COOKIE_POLICY_VERSION} from "../../../shared/consent-policy";

/** Correction-note presentation; accepted contributor terms are unchanged. */
export const CORRECTIONS_POLICY_VERSION = "2026-11-03";
