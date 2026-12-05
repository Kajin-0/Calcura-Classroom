# Commercial operations and launch gates

This is an operator checklist, not permission to deploy, enable payments, charge a card, change customer records or grant Pro. Current evidence is indexed in `COMMERCIAL_READINESS_M5.md`. Use exact approved source and workspace identity; preserve concurrent customer activity.

## Billing release checklist

- Confirm the production Stripe account is the intended legal merchant, identity/business onboarding is complete, and charges/payouts have their intended availability. A test-key account read is not sufficient proof of the live deployment's account identity.
- Read-only verify `STRIPE_MODE=live`, matching live secret, active Pro Product, active $19 USD/month (1900 cents) and $149 USD/year (14900 cents) Prices, correct product identity and recurrence. Never publish keys or set them in Vite. Digest presence alone cannot prove that a Price exists or that a key works.
- Verify all five deployed billing function bytes against reviewed source. `stripe-webhook` uses raw-body signature verification with JWT disabled; the four authenticated functions retain JWT and workspace authorization. Confirm exact `APP_ORIGIN`, CORS and trusted return paths.
- Inspect the live webhook destination, signing-secret association and six event subscriptions: `checkout.session.completed`, `customer.subscription.created/updated/deleted`, `invoice.paid`, `invoice.payment_failed`. Verify delivery health without viewing unrelated customer payloads. Test-mode resources/deliveries do not prove live configuration.
- Verify the live Customer Portal configuration supports payment-method updates, invoice history and cancellation at period end; confirm its trusted return. Do not create trials, discounts, seats or new prices.
- Preserve canonical reconciliation, durable event deduplication, current-period expiry and non-renewing grace. Reconcile only an authorized workspace through the existing handler. The return URL is display context, never access authority.
- Complete the authorized sandbox lifecycle and note each actual Stripe action versus fixture-only policy tests. Obtain separate authorization before any live-mode change or genuine financial transaction. The first real customer is a separate outcome.

## Support triage

| Issue                          | Bounded operator action                                                                                                                                                                                                                                                                          |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Instructor cannot sign in      | Verify the exact teacher URL and account email through a controlled exchange; check send cooldown, spam and expired-code guidance. Never ask for an OTP. Inspect current Auth/SMTP delivery status only with authorization. Do not substitute admin session creation for proof of email receipt. |
| Student cannot join            | Confirm the student is in the free app's Coursework area and the intended class is active. Authorized staff can retrieve/rotate the join code; do not publish it in logs or support issues. Check existing enrollment before changing it.                                                        |
| Payment confirmation delayed   | Check workspace owner/admin authority and the existing narrow billing summary. Use Check plan status/canonical reconciliation, then inspect relevant signed-event receipts. Never grant Pro from a Checkout URL, screenshot or user metadata. Do not erase ambiguous Checkout reservations.      |
| Cancellation                   | Direct the owner/admin to Manage billing. Confirm canonical cancellation timing. Reconcile before account deletion; do not cancel a shared genuine subscription without explicit scope/authority.                                                                                                |
| Access/export/deletion request | Follow [privacy request](PRIVACY_REQUEST_RUNBOOK.md) and [account deletion](ACCOUNT_DELETION_RUNBOOK.md) runbooks. Verify identity and educational impact, retain minimal restricted case notes, and separate device-only data and external Stripe/Formspree records.                            |
| Educational result missing     | Preserve the device/session/outbox. Check account, enrollment, assignment availability and network; allow existing retry/replay. Advanced diagnostics may be unavailable while the educational result is accepted. Do not invent evidence, overwrite first results or ask for raw answers.       |
| Classroom deployment defect    | Use the exact previously approved Pages artifact/commit rollback boundary in [deployment](PRODUCTION_DEPLOYMENT.md). Preserve additive endpoints already in use, schema and accepted results. Never restore an old data snapshot over subsequent activity.                                       |
| Student version incompatible   | Ask the learner to update through the normal PWA/APK route. Verify client contract 3 and retained m1.1/m2.2 dispatch; preserve assignment identity and local progress. Do not claim old installed clients change without updating.                                                               |

The established contact route is https://calcura.study/contact/ through Formspree. Delivery acceptance and actual monitored-inbox receipt are separate checks. A test message must use an authorized sender, be labeled synthetic and contain no student data. Public operational targets are not legal guarantees.

## Privacy and recovery limits

Keep personal practice outside instructor analytics under every plan. Minimal assigned Guided evidence is covered by the current privacy candidate and [step evidence contract](ASSIGNMENT_STEP_EVIDENCE_M4.md); deletion follows the result, archival does not imply deletion. Update public disclosures only through the reviewed Site release. Owner/legal review remains necessary for under-13 use, school/district agreements, jurisdiction-specific rights, retention and cancellation/refund requirements. No legal/compliance certification is asserted.

Reuse [backup/restore](BACKUP_RESTORE_RUNBOOK.md), existing production closure receipts and exact-source mathematical seals. Managed Auth recovery/PITR, physical retained-progress upgrades and old-to-new update prompt behavior remain limitations unless directly exercised. Do not purchase an upgrade or claim provider recovery from an application-only restore. Review [Auth launch settings](AUTH_SETTINGS_LAUNCH_CHECK.md) for unobserved password/abuse controls.

## Product freeze

After this release-candidate handoff, engineering is frozen until actual instructor feedback and owner authorization establish a justified next requirement. Keep a manual deferred list; do not add another functionality milestone, analytics platform, automated outreach or student telemetry. No marketing message or customer contact is sent by this package.
