# Authentication source alignment

The real two-factor challenge is a protected state of `/sign-in` after a correct existing password. It maps the supplied `/sign-in/two-factor` frame without adding an independent way around the password step. Existing return-path validation, lock/challenge handling, server MFA checks, recovery-code format and session limits remain authoritative.

Use the shared six-cell keyboard/paste/autofill control for normal authenticator verification. Recovery retains the existing four groups of five hex characters; the optional locked-account code fallback keeps its original semantics. The first code input receives focus, incomplete values cannot submit, and recovery navigation clears code values.

Device trust starts with the owner-approved two-day preference, subject to server policy. An explicit opt-out survives mode changes. Reader session remembering remains opt-in under the retained security policy. The native QA sign-in deliberately keeps device trust off; its independent DB proof records no new trusted credential.

The small-phone OTP layout uses the actual content container, minimum44px input widths and real gaps. Recovery actions retain deliberate spacing around their divider. Card space is reserved only for content actually displayed.

The scoped native receipt covers one disposable owner sign-in, safe invalid input and responsive samples. Full role/state/provider, remembered-device issuance/skip, actual recovery-code consumption, assistive/cross-browser, current-sourceCI and staging acceptance remain separate. Production stays Coming soon; indexing/preview/automatic deployment stay off.
