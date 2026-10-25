# Notification coverage —19 October2026

Source: FRD section19, N1–N34. This table records local implementation and the corresponding acceptance suites. Provider delivery is a separate Q05 release gate. Notifications resolve current access again before listing, following their target and sending email; recipient preferences cannot disable mandatory account/security mail.

| Events | Current implementation and recipient rule | Local acceptance |
|---|---|---|
| N1 signup OTP | signup.ts; pending applicant, email only, hashed expiring code and resend limits | signup/security and lifecycle suites |
| N2–N6 applications | me/applications/[track], admin/contributor-applications/[id]; applicant receipt/decision; applications.decide staff bell/digest. Permanent refusal uses private account email | role-applications, application-review, lifecycle |
| N7 invitation | invitations.ts; named verified setup recipient,72h single-use link; resend revokes prior queue | invitations146 |
| N8 reset | auth/forgot and reset; neutral enumeration response, expiring single-use link | account-security, login, lifecycle |
| N9 security changes/new device | security-notice.ts, email-change.ts and MFA/password routes; mandatory private email, account-bound browser recognition | security-notices113; email-delivery104 |
| N10 failed-sign-in lock | auth/login; deduplicated mandatory lock notice | account-security and login |
| N11–N16 editorial decisions | workflow.ts, publication editing/corrections and CMS services; owner and accepted coauthors, current-family permissions for staff queues | editorial, publication-editing185, scheduling130, publication-updates147 |
| N17 coauthor consent | coauthors.ts; named invitation recipient, primary author response notice; current own-contribution access | coauthors and scheduling suites |
| N18 screening | workflow.ts; author-only wording and identity-safe research staff task | lifecycle and research review acceptance |
| N19–N23 review lifecycle | research-rounds.ts, review-reminders.ts, assignment/review routes; only eligible assigned reviewers; five-day invitation expiry and7d/2d/due/overdue boundaries; anonymous version/response links | research-review acceptance, lifecycle454, notifications86 |
| N24 editorial final decision | research-rounds.ts and workflow.ts; current research.screen/final_decide access; immediate or08:00PKT digest | research-review/lifecycle and notifications86 |
| N25 research publication/rejection | workflow.ts/publication guards; consenting author/coauthor recipients and genuine final state | publication93, retraction81 and research review acceptance |
| N26 availability | user availability/admin status services; mandatory account-status email, no access widening | user-management and user-administration suites |
| N27 permanent restriction | account-ban.ts; explicit staff notify toggle; no outgoing message when unchecked | account-ban104 |
| N28 inbox message | inbox services; source-specific inbox permissions, source email preference and assignment notices | inbox252 |
| N29 public form receipt | inbox receipt/outbox; sender-only acknowledgement with configured category sender | inbox252; delivery104 |
| N30 featured expiry | queueEditorialReminders; current featured.manage, daily dedupe and bell-only notice | notifications86 |
| N31 campaigns | ad-reminders.ts; current ads.manage plus view access, bell only, start/ending/ended boundary keys, one-day restart catch-up | advertising267, including ending/ended/repeat/recipient restrictions |
| N32 live update request | publication-updates.ts; family-scoped staff bell, private author attachments/identity rules | publication-updates147 |
| N33 export ready | account-exports.ts; account-only signed download and mandatory private mail | account-data171 |
| N34 overdue status layer | queueEditorialReminders; current globe.manage, daily dedupe and bell-only notice | notifications86 |

The persistent centre, filters, preferences, unread controls, conflict/retry states and responsive bell are retained in notifications-browser-verification.json. Incoming bounce/complaint/suppression is now independently signed and tested; optional preferences and revoked access are rechecked before queued delivery. An API accepting a message is not recorded as inbox delivery.

External acceptance still required: real production OTP/invitation/reset/decision receipt, verified sender/domain and signed provider feedback. No external message was sent by these tests. Q01–Q03 whole-platform visual, accessibility and browser gates remain separate.
