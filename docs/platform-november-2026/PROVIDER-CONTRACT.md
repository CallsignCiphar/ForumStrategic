# Managed provider integrations

This is an isolated local implementation checkpoint. No provider credentials or accounts were provisioned, no real recipient was contacted, and no production or staging configuration was changed. Native/provider acceptance and release gates are separate.

## API and storage

`GET /v1/admin/integrations` returns public identifiers, credential-presence booleans, revision and check status. `PUT /v1/admin/integrations/:kind` validates a candidate before saving; `POST .../test` checks the current connection; `DELETE` disconnects the managed connection. All require current `settings.manage` and Super Admin identity. Writes additionally consume a session/account/action-bound fresh password/TOTP proof from `/v1/admin/reauth`. Existing trusted-device sign-in cannot replace this proof.

The API enforces current access and optimistic revision checks before and after external I/O. A provider failure never replaces the working candidate. The existing reauthentication limit is five attempts per15minutes; provider operations also have a20-per10minute account limit. The role-management transaction lock is never held across an upstream provider request.

Secrets use dedicated-purpose HKDF and AES256-GCM, a fresh nonce and authenticated provider identity. Values are write-only after saving. Blank secret fields retain the current key; changing newsletter vendors does not inherit the old vendor’s key. Disconnection clears managed ciphertext. Audit and DTO projections omit credentials, and reason text is redacted for current/submitted secrets. Upstream error bodies are never stored or returned.

Only fixed HTTPS provider hosts are reachable. Requests reject redirects, enforce an8second timeout and a256KiB streamed response bound. No user-supplied server URL or production test-transport override exists. Credentialed automated tests use explicitly simulated transport; they do not verify a real provider account.

## Meaning of each check

| Provider | Acceptance performed | Separate remaining acceptance |
|---|---|---|
| YouTube | Key can return the exact configured channel ID | Real key/quota, populated6hour synchronization, consented player |
| Google Analytics | Measurement-ID format only; status is Configured | Owner’s actual property, live event delivery, optional-network/withdrawal acceptance |
| Cloudflare | Active configured zone with its token; a new Turnstile pair must validate a fresh integration-test challenge for an allowed PSF hostname | Actual zone/cache/firewall scopes and operational actions; production/staging widgets stay separate |
| Newsletter | Mailchimp audience or Brevo list can be read with the key | PM question6 leaves public signup undecided; no signup form, subscriber write or mail is enabled by connecting an audience |

`other` newsletter providers fail with a truthful unsupported-adapter response. The code never invents a common subscription API. The existing newsletter intake remains closed.

The managed YouTube connection feeds the existing metadata worker and editor controls. Disconnection overrides the old channel setting so it cannot silently reconnect. The worker serializes against configuration changes and rejects a fetched snapshot if the source/revision changed in flight. Deployment configuration remains available before managed adoption.

Turnstile public forms read the current public key. Deployment build keys remain a compatibility fallback when the API’s existing secret is deployed without its public identifier. Missing/unavailable production configuration fails closed. A managed pair must pass its real widget check before adoption. Removing managed Cloudflare settings never removes deployment bot protection; an active managed widget cannot be disconnected without a complete deployment fallback.

Google’s optional tag runs only on allowlisted public reading paths after the current Analytics choice. The code-managed document receives a canonical path without query/fragment/account/form values, disables advertising storage/signals/personalisation and bounds cookie expiry by consent. Withdrawing or losing current consent, disconnecting, or navigating outside reading routes removes that document. It is a lifecycle boundary, not claimed as origin isolation. No real Google property is configured. Shared cookie and acceptance versions were advanced for the changed disclosure. Owner/counsel C1–C10 acceptance remains open.

## Primary references

- [YouTube channels list](https://developers.google.com/youtube/data/reference/rest/v3/channels/list) documents the fixed channel request and ID response.
- [Cloudflare Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/) documents server-side, hostname/action-aware, single-use challenge validation.
- [Cloudflare zone details](https://developers.cloudflare.com/api/resources/zones/methods/get/) supports the scoped active-zone check.
- [Mailchimp audience details](https://mailchimp.com/developer/marketing/api/lists/get-list-info/) and [Brevo list details](https://developers.brevo.com/reference/get-list) support read-only connection verification.
- [Google consent setup](https://developers.google.com/tag-platform/security/guides/consent) describes the analytics and advertising consent categories.
