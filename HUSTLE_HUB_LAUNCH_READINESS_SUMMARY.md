# HUSTLE HUB — Launch Readiness Summary

**Phase:** 5.4 — Owner Approval Recording & Launch Dependency Planning  
**Date:** 24 December 2026  
**Overall Readiness Status:** **NOT READY FOR LIVE COMMERCIAL LAUNCH OR LIVE PAYOUTS** (documentation & owner approvals recorded; technical, legal, payment, supplier, and staging blockers remain open).

---

## 1. Owner-Approved Decisions *(Approved Operating Decisions — 24 December 2026)*

*(Full historical traceability vs. Phase 5.3 preserved in `PHASE_5_4_OWNER_APPROVAL_RECORD.md`.)*

- **D1 — Customer Support:** Email-only support via `abdullahimoyo66@gmail.com` and existing `/help` and `/contact` pages.
- **D1b — In-App Ticketing:** Deferred from initial launch scope.
- **Support Email (Interim):** Retain `abdullahimoyo66@gmail.com` for now (revisit custom business-domain mailbox before launch).
- **D2 — Payout Operating Model:** Manual payouts approved as the initial operating model. *(Does **not** authorize executing live payouts.)*
- **D3 — Exact `processedAt` Timestamp:** Required on `withdrawals` before enabling live payouts.
- **D4 — Supplier Readiness Policy:** All product categories remain sandbox-only until signed supplier agreements, inventory, pricing, and fulfilment commitments are confirmed.
- **D4b — Social Media Services:** Remains deferred from launch.
- **D7 — Commercial Baseline:**
  - **Starter:** `₦5,000/month` (`₦4,250` eligible introductory first-month price).
  - **Pro:** `₦18,000/month` (`₦15,300` eligible introductory first-month price).
  - **Platform Fee:** `2.5%` (`250 bps`).

### Phase 5.5 Policy Decisions Approved (24 December 2026 — Documentation Only)
*(Historical Phase 5.4 snapshot above preserved. These approvals set policy only; no code, auth, rules, or configuration was modified.)*
- **OD-1 — Customer Support SLA:** Keep `24–48 business hours` unconfirmed; do not publish it as a guaranteed commitment until inbox ownership, staffing, backup coverage, and public-holiday handling are established.
- **OD-2 — Business-Domain Support Email:** Retain `abdullahimoyo66@gmail.com` temporarily; revisit a business-domain mailbox before commercial launch (existing config unchanged).
- **OD-3 — Authorized Administrator Accounts:** Only explicitly identified, identity-verified administrator accounts may receive authorization; no UIDs invented or accounts added *(final UID list remains outstanding)*.
- **OD-4 — Bootstrap Email Retirement:** Retire the temporary bootstrap email fallback before launch **after** establishing and independently verifying permanent admin authorization *(not yet implemented)*.
- **OD-5 — 500-Document Scan Cap:** Never present capped/incomplete scan results as complete totals; label partial totals clearly or implement and verify reliable aggregation before launch *(no code modified)*.

---

## 2. Decisions & Factual Inputs Still Outstanding

- **Admin UID list (`OD-3` / `D8`):** Owner has not yet supplied and confirmed the exact Firebase Auth UIDs authorized for `/admins/{uid}` marker provisioning.
- **Support staffing & coverage confirmation (`OD-1` / `D1c`):** Named primary inbox owner, backup responder, and public-holiday handling rules remain outstanding before any SLA can be guaranteed.
- **Pre-launch business-domain email decision (`OD-2`):** Final pre-launch choice to retain `abdullahimoyo66@gmail.com` vs. migrate to a custom domain mailbox remains deferred until pre-launch review.

---

## 3. Business / Legal Blockers *(Blocked Launch Requirements)*

- **Nigerian business registration (CAC):** Entity currently unregistered (`src/data/legalPolicies.ts:17–21`).
- **Tax & financial registration review:** FIRS TIN, VAT/withholding tax review, and dedicated business settlement account pending.
- **Qualified Nigerian legal review of all four draft policies (`2026-12-22-draft-v1`):** Terms of Service, Privacy Policy (NDPA 2023), Refund Policy, and Acceptable Use Policy await qualified legal review and finalization.
- **Published legal/privacy contact & deletion workflow verification:** Final contact mailbox and staffed NDPA/data-deletion request handling pending confirmation.

---

## 4. Technical Verification Blockers *(Blocked Launch Requirements & Planned Activities)*

- **Withdrawal integrity remediation & independent review (`TV-2` — Highest Priority):** Replace the `limit: 100` in-memory `idempotencyKey` filter (`src/server/apiRouter.ts:7433–7446`) and process-local `withdrawalUserLocks` (`apiRouter.ts:7424`) with indexed/direct lookup and multi-instance atomic concurrency safety; verify independently on real Firestore/Emulator.
- **Isolated staging / Emulator environment (`TV-1`):** Neither an isolated staging Firebase project nor a JRE-enabled Emulator runner exists (`java` missing; `FIRESTORE_EMULATOR_HOST` unset). Production app DB (`gen-lang-client-0833096926` / `ai-studio-hustlehub-58b3e2b2-4cb0-4393-a4b2-f7e6096e7fc4`) is excluded from test writes.
- **Unverified Firestore-dependent checks (`TV-4`):** Real `firestore.rules` runtime enforcement, composite indexes (`subscriptionPayments` on `uid` + `idempotencyKey`), supplier suspension/re-approval cascade >500 products with 503 recovery, optimistic concurrency (`updateTime`), and `__name__ ASC` pagination remain **Untested** outside in-memory mocks.
- **Admin provisioning & `grantedAt` timestamp contract (`TV-5`):** Provision real `/admins/{uid}` marker docs (Firestore `timestamp`) and verify compatibility with both `firestore.rules:41` and `src/server/apiRouter.ts:628–630`.
- **Exact `processedAt` timestamp implementation (`TV-3`):** Approved as a launch requirement (`D3`); implementation and staging verification remain planned/not started.

---

## 5. External Provider Dependencies *(Blocked Launch Requirements)*

- **Paystack merchant onboarding & KYC (`PO-1`):** Pending registered business entity and bank account.
- **Live Paystack server keys, webhook verification & live test run (`PO-2`):** Not yet provisioned or verified.
- **Settled gateway fee reconciliation (`PO-3`):** Current calculation is a sandbox estimate; live settled fee ingestion and reconciliation controls are not active.
- **Dedicated staging / CI runner with Java (`TV-1`):** External infrastructure dependency to unblock Emulator/staging verification.
- **Qualified Nigerian legal & tax counsel (`BL-2`, `BL-3`):** External professional sign-off dependency.

---

## 6. Supplier Onboarding Dependencies *(Blocked Launch Requirements)*

- **Zero product categories are confirmed live.** All 7 non-deferred categories (`Virtual numbers`, `Mobile airtime and data`, `Gaming products`, `Digital gift cards`, `USA eSIM services`, `Email addresses`, `Proxy services`) require:
  - Signed supplier agreements with compliance/acceptable-use warranties (`SO-1`).
  - Confirmed wholesale inventory, live pricing sheets, and `2.5%` platform-fee margin validation (`SO-2`).
  - Documented fulfilment SLAs and non-delivery/irreversible-delivery rules (`SO-3`).
  - Named escalation contacts and suspension/recovery procedures (`SO-4`).
- **Social Media Services** remains **Deferred** (`D4b`) and excluded from launch.

---

## 7. Conditions Required Before Accepting Live Commercial Payments

*All items below must be completed and evidenced before disabling `PAYMENT_SANDBOX_MODE`:*

1. Nigerian business registration (CAC), tax review (TIN/VAT), and business bank settlement account complete (`BL-1`, `BL-2`).
2. Qualified Nigerian legal sign-off and publication of all four policies with real operator identity & contact details (`BL-3`, `BL-4`).
3. Support inbox ownership, backup coverage, and confirmed SLA achievability (`CO-1`, `CO-2`, `CO-3`, `D1c`).
4. Isolated staging/Emulator environment provisioned and all Firestore-dependent checks (`TV-4`) passing (`TV-1`).
5. Authorized admin UID list finalized, `/admins/{uid}` markers provisioned & verified, and bootstrap email decision recorded (`TV-5`, `D8`).
6. Paystack merchant onboarding cleared, live server-side keys and webhook signing configured, duplicate/replay webhook safety verified, and settled gateway fee reconciliation SOP approved (`PO-1`, `PO-2`, `PO-3`).
7. At least one approved product category cleared with signed supplier agreement, confirmed inventory/pricing, SLA, and escalation contact (`SO-1`–`SO-4`) *(for marketplace orders; subscription-only beta still requires items 1–6)*.
8. Independent technical verification sign-off and explicit platform owner go-live approval (`PO-4`).

---

## 8. Conditions Required Before Enabling Live Payouts

*All Section 7 conditions **plus** every item below must be completed before enabling even **manual** live payouts (`D2`, `D2b`, `D3`):*

1. **Withdrawal integrity remediation (`TV-2`) complete:** 100-doc `idempotencyKey` cap eliminated and multi-instance concurrency control verified on real Firestore/Emulator under replay and concurrent load tests.
2. **Independent backend/security engineer sign-off** on withdrawal integrity, ledger reconciliation, and wallet reserve/release/complete transitions.
3. **Exact `processedAt` timestamp implemented and verified (`TV-3`, `D3`)** on payout completion/rejection transitions and surfaced cleanly in admin finance views/exports.
4. **Manual payout SOP finalized:** Dual-check verification before external bank transfer, proof-of-payment recording, discrepancy handling, and disputed-earnings hold procedure.
5. **Explicit separate platform owner approval** authorizing live manual payouts (separate from subscription/order payment launch approval).

---

## 9. Evidence Status Classification Snapshot

| Classification | Current Items |
| --- | --- |
| **Approved operating & policy decisions** | Phase 5.4: `D1`, `D1b` (deferred), interim `Support email`, `D2` (manual model only), `D3` (require `processedAt`), `D4` (sandbox-only policy), `D4b` (deferred), `D7` (pricing & `2.5%` fee). Phase 5.5 (24 Dec 2026): `OD-1`–`OD-5` policy positions (no implementation completed). |
| **Planned activities (not started)** | Implementing `TV-2` withdrawal fix, implementing `TV-3` `processedAt`, retiring bootstrap email after permanent admin auth verification (`OD-4`), provisioning `TV-1` staging/Emulator, running `TV-4` Firestore suite, executing `PO-1`–`PO-4`, completing `SO-1`–`SO-4`, finalizing `BL-1`–`BL-4`. |
| **Outstanding owner inputs / pre-launch reviews** | Final verified admin UID list (`OD-3`), support inbox ownership/staffing/backup/holiday plan (`OD-1`), pre-launch business-domain email review (`OD-2`). |
| **Blocked launch requirements** | Gate 1 staging/Emulator (`TV-1`), live payouts (`D2b`), live supplier fulfilment (`D4`), legal/tax/CAC readiness (`D5`), Paystack onboarding/webhooks/reconciliation (`PO-1`–`PO-3`), independent verification (`TV-2`, `TV-4`, `TV-5`, `PO-4`). |
| **Completed & independently verified (against live/staging Firestore)** | **None.** *(Prior Phase 5.1 automated checks — `122/122` tests, `eslint firestore.rules`, `tsc --noEmit`, and production build — ran locally against **in-memory mocks** and static files only.)* |
