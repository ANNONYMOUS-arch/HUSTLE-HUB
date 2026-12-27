# HUSTLE HUB — Launch Dependency Register

**Phase:** 5.4 — Owner Approval Recording & Launch Dependency Planning  
**Date:** 24 December 2026  
**Basis:** Phase 5.1 Verification Report, Phase 5.2 Launch Planning & Handoff, Phase 5.3 Decision Record, and Phase 5.4 Owner Approval Record.  
**Policy:** No completion dates, suppliers, agreements, registrations, or verification evidence have been invented. Every item requiring live, staging, legal, or third-party proof remains **Open / Blocked / Unresolved** until documented evidence is provided.

---

## A. Business and Legal Dependencies

| ID | Dependency | Current Status | Required Evidence | Responsible Party / Role | Blocks Launch? | Requires Owner Approval? |
| --- | --- | --- | --- | --- | --- | --- |
| **BL-1** | **Nigerian business registration (CAC)** | **Blocked — Not started / Unregistered** (`src/data/legalPolicies.ts:17–21`) | CAC Certificate of Incorporation / Business Name registration, RC/BN number, legal operator name, and physical Nigerian service address ready for policy insertion. | Platform Owner + Legal/Corporate Filing Advisor | **Yes** (live commercial launch) | **Yes** |
| **BL-2** | **Tax and financial registration review** | **Blocked — Pending** | FIRS TIN confirmation, qualified tax guidance on VAT/withholding tax for SaaS subscriptions (`Starter`/`Pro`) and digital-goods reselling, and dedicated business bank settlement account. | Platform Owner + Qualified Nigerian Tax/Accounting Advisor | **Yes** (live commercial launch) | **Yes** |
| **BL-3** | **Qualified Nigerian legal review of all four draft policies** | **Blocked — Draft v1 (`2026-12-22-draft-v1`)** | Written legal sign-off and final publishable text for: (1) Terms of Service, (2) Privacy Policy (NDPA 2023), (3) Refund Policy (including `5–10 business days` target & irreversible digital goods disclosures), and (4) Acceptable Use Policy (including gambling/bot bans & disputed-earnings hold authority). | Qualified Nigerian Legal Counsel | **Yes** (live commercial launch) | **Yes** |
| **BL-4** | **Published support & legal contact arrangement** | **Open — Interim approved** (`abdullahimoyo66@gmail.com`) | Confirmation of final published legal, privacy, NDPA data-request, and customer-support contact email (retain `abdullahimoyo66@gmail.com` or migrate to a custom business-domain mailbox) plus verified monitoring procedure for data-deletion requests (`DATA_DELETION_WORKFLOW_STEPS`). | Platform Owner | **Yes** (before live public launch) | **Yes** |

---

## B. Technical Verification Dependencies

| ID | Dependency | Current Status | Required Evidence | Responsible Party / Role | Blocks Launch? | Requires Owner Approval? |
| --- | --- | --- | --- | --- | --- | --- |
| **TV-1** | **Isolated staging Firebase project or JRE-enabled Emulator environment** | **Blocked — Not provided** (`java` absent; `FIRESTORE_EMULATOR_HOST` unset; production app DB `gen-lang-client-0833096926` / `ai-studio-hustlehub-58b3e2b2-4cb0-4393-a4b2-f7e6096e7fc4` excluded from test writes) | Provisioned isolated staging Firebase project and/or CI/local runner with Java + Firestore Emulator reachable via `FIRESTORE_EMULATOR_HOST`, plus documented separation from production credentials. | DevOps / Platform Engineer | **Yes** | **Yes** (environment/cost authorization) |
| **TV-2** | **Independent technical review & remediation of withdrawal integrity and payment controls** | **Blocked — High Priority (Live payouts disabled)** (`src/server/apiRouter.ts:7424, 7433–7446`: `limit: 100` in-memory `idempotencyKey` filter + process-local `withdrawalUserLocks`) | Remediation replacing the 100-doc `idempotencyKey` scan with a direct/indexed lookup (or deterministic key doc) and enforcing multi-instance atomic concurrency control via Firestore transaction/precondition; independent verification on real Firestore/Emulator with >100 historical withdrawals and concurrent multi-instance replays; written engineering sign-off. | Qualified Backend / Security Engineer *(independent review required)* | **Yes** (especially live payouts & live financial flows) | **Yes** (final go/no-go after technical sign-off) |
| **TV-3** | **Exact `processedAt` timestamp implementation on `withdrawals`** | **Open — Requirement owner-approved (`D3`); not yet implemented** | Code/schema/rules update writing an exact `processedAt` timestamp on payout completion/rejection transitions, reflected in admin finance UI/exports, and verified on staging. | Backend / Full-Stack Engineer + QA | **Yes** (for live payouts per `D3`) | **Yes** (sign-off on staging proof) |
| **TV-4** | **Verification of Firestore rules, composite indexes, supplier cascade & pagination** | **Blocked / Untested on real Firestore** (Phase 5.1 ran 122/122 **in-memory mocked** tests and static `eslint firestore.rules` only) | Staging/Emulator test logs confirming: (a) `firestore.rules` runtime allow/deny enforcement (incl. client ledger write denial & `admins/{uid}` read/write rules), (b) composite indexes deployed (incl. `subscriptionPayments` on `uid` + `idempotencyKey` at `apiRouter.ts:2956–2960`), (c) supplier suspension/re-approval cascade across >500 products with middle-chunk 503 recovery, (d) deterministic `__name__ ASC` cursor pagination and partial-total labels past `ADMIN_DEFAULT_SCAN_CAP = 500`, and (e) decision on scaling beyond 500-doc scans via aggregation queries/counters. | Backend / QA Engineer | **Yes** | **No** (technical gate; owner reviews final report) |
| **TV-5** | **Verification of admin provisioning & authorized administrator identities** | **Blocked / Unresolved (`D8`)** (hardcoded bootstrap email `abdullahimoyo66@gmail.com` active in `apiRouter.ts:619, 646–648` and `firestore.rules:44–49`; `grantedAt` format check between `firestore.rules:41` timestamp and `apiRouter.ts:628–630` string) | Confirmed owner list of authorized admin UIDs; real `/admins/{uid}` marker docs provisioned with Firestore `timestamp` `grantedAt`; staging test proving both rules evaluation and REST decoding succeed; written decision on retiring (or time-boxing) the bootstrap email fallback. | Platform Owner + Security / Backend Engineer | **Yes** | **Yes** (`D8` admin UID list & fallback retirement) |
| **TV-6** | **Non-fatal maintenance items (optional pre-launch)** | **Low / Non-blocking** (`express-rate-limit` deprecation warning `WRN_ERL_DEPRECATED_DEFAULT_EXPORT`; legacy inline queues on `AdminPage.tsx` alongside Phase 4.3–4.5 pages) | Updated import/cleanup verified by test suite and build if scheduled. | Frontend / Backend Engineer | **No** | **No** |

---

## C. Payment Operations Dependencies

| ID | Dependency | Current Status | Required Evidence | Responsible Party / Role | Blocks Launch? | Requires Owner Approval? |
| --- | --- | --- | --- | --- | --- | --- |
| **PO-1** | **Paystack merchant onboarding** | **Blocked — Not completed** | Approved Paystack merchant account linked to registered Nigerian business entity/bank account, KYC cleared, and confirmed supported payment channels (`card`, `bank_transfer`, etc.). | Platform Owner + Finance | **Yes** (live commercial payments) | **Yes** |
| **PO-2** | **Live payment configuration and webhook verification** | **Blocked — Sandbox only** (`PAYMENT_SANDBOX_MODE`, no live keys or webhook endpoint verified) | Server-side provisioning of `PAYSTACK_SECRET_KEY` and `PAYSTACK_WEBHOOK_SECRET` (never exposed to client), signed webhook verification tested end-to-end (including duplicate/replayed webhooks and failed/expired charges), and server-side plan/promo price enforcement (`Starter ₦5,000`/`₦4,250`, `Pro ₦18,000`/`₦15,300`) verified. | Backend Engineer + DevOps | **Yes** (live commercial payments) | **Yes** |
| **PO-3** | **Fee reconciliation and settlement controls** | **Blocked — Sandbox estimate only** (Paystack Nigeria 1.5% + ₦100 formula capped at ₦2,000; `unallocatedGatewayFeeShortfallKobo` tracks shortfalls in `src/lib/ledger.ts`) | Verified ingestion/reconciliation of actual settled Paystack gateway fees against ledger entries alongside the preserved `2.5%` (`250 bps`) platform fee; written daily/weekly reconciliation SOP and discrepancy escalation owner. | Finance / Operations + Backend Engineer | **Yes** (live commercial payments & payouts) | **Yes** |
| **PO-4** | **Independent approval before live payment activation** | **Blocked — Pending PO-1, PO-2, PO-3, TV-1, TV-2** | Formal written sign-off from independent technical/security reviewer + platform owner authorizing transition out of sandbox mode for (a) subscription/order collections and, separately, (b) manual live payouts (`D2`/`D2b`/`D3`). | Independent Technical Reviewer + Platform Owner | **Yes** | **Yes** |

---

## D. Supplier Operations Dependencies

*(Applies to all 7 non-deferred categories: `Virtual numbers`, `Mobile airtime and data`, `Gaming products`, `Digital gift cards`, `USA eSIM services`, `Email addresses`, `Proxy services`. `Social media services` remains **Deferred** per `D4b`.)*

| ID | Dependency | Current Status | Required Evidence | Responsible Party / Role | Blocks Launch? | Requires Owner Approval? |
| --- | --- | --- | --- | --- | --- | --- |
| **SO-1** | **Signed supplier agreements** | **Blocked — None confirmed** | Executed commercial & compliance contracts with vetted suppliers per category, including acceptable-use compliance, anti-fraud clauses, prohibited-goods warranties (no stolen/cracked/gambling/bot items), and data-handling terms. | Platform Owner + Legal / Partnerships | **Yes** (per category leaving sandbox) | **Yes** |
| **SO-2** | **Confirmed inventory and pricing** | **Blocked — Sandbox/demo catalogue only** | Verified wholesale SKU lists, live NGN/FX cost pricing sheets, margin check preserving the `2.5%` platform fee, stock reliability statements, and explicit marking of non-demo records. | Supplier Manager / Operations + Platform Owner | **Yes** (per category leaving sandbox) | **Yes** |
| **SO-3** | **Fulfilment service-level commitments** | **Blocked — None confirmed** | Documented delivery SLA per category/supplier, failure/cancellation handling rules, irreversible-delivery disclosures (e.g., telecom airtime/data, redeemed codes), and verified API/manual fulfilment integration (`VIRTUAL_NUMBERS_*` vars remain unconfigured for production). | Operations + Backend Engineer (for API suppliers) | **Yes** (per category leaving sandbox) | **Yes** |
| **SO-4** | **Supplier support and escalation arrangements** | **Blocked — None confirmed** | Named supplier escalation contacts, incident response times, failed-order refund/credit dispute procedures, and operational playbook covering supplier suspension/re-approval cascades. | Operations / Supplier Support Lead | **Yes** (per category leaving sandbox) | **Yes** |

---

## E. Customer Operations Dependencies

| ID | Dependency | Current Status | Required Evidence | Responsible Party / Role | Blocks Launch? | Requires Owner Approval? |
| --- | --- | --- | --- | --- | --- | --- |
| **CO-1** | **Confirm support inbox ownership** | **Unresolved — Pending operational confirmation** | Named primary owner for `abdullahimoyo66@gmail.com` (or replacement domain mailbox) with documented daily triage hours, categorization (`CONTACT_REQUEST_CATEGORIES`), and escalation path to technical/finance/legal owners. | Platform Owner / Support Lead | **Yes** (pre-launch readiness) | **Yes** |
| **CO-2** | **Establish backup coverage** | **Unresolved — Not established** | Named backup responder, handoff procedure for leave/outages, and documented public-holiday coverage rules so account lockouts, payment inquiries, and NDPA deletion requests are not dropped. | Platform Owner / Operations | **Yes** (pre-launch readiness) | **Yes** |
| **CO-3** | **Confirm `24–48 business hours` response target achievability (`D1c`)** | **Unresolved — Explicitly unconfirmed** (`src/data/legalPolicies.ts:4–5`) | Owner sign-off confirming `24–48 business hours (excluding weekends and public holidays)` is achievable under CO-1/CO-2 staffing, **or** approval of a revised target to update published copy in a future authorized code phase. | Platform Owner | **Yes** (before live public commitments) | **Yes** |
| **CO-4** | **Custom business-domain support email decision** | **Open — Interim approved to retain `abdullahimoyo66@gmail.com`** | Written decision prior to launch confirming whether to retain `abdullahimoyo66@gmail.com` or provision and verify a dedicated business-domain support mailbox (with SPF/DKIM/DMARC deliverability checks). | Platform Owner | **No** (for sandbox) / **Decision required before live launch** | **Yes** |

---

## 6. Product Category Sandbox Status Snapshot

*(No category is cleared for live fulfilment as of 24 December 2026.)*

| Category (`src/data/mockCatalog.ts:159–227`) | Access Tier | Supplier Confirmed? | Launch Mode |
| --- | --- | --- | --- |
| Virtual numbers (`Telecom`) | Starter & Pro | No | Sandbox-only (**Blocked** for live) |
| Mobile airtime and data (`Connectivity`) | Starter & Pro | No | Sandbox-only (**Blocked** for live) |
| Gaming products (`Gaming`) | Pro Only | No | Sandbox-only (**Blocked** for live) |
| Digital gift cards (`Vouchers`) | Pro Only | No | Sandbox-only (**Blocked** for live) |
| USA eSIM services (`Travel Connectivity`) | Pro Only | No | Sandbox-only (**Blocked** for live) |
| Email addresses (`Workspace`) | Pro Only | No | Sandbox-only (**Blocked** for live) |
| Proxy services (`Network & QA`) | Pro Only | No | Sandbox-only (**Blocked** for live) |
| Social media services (`Deferred`) | Pro Only | N/A | **Deferred** (excluded from launch per `D4b`) |
