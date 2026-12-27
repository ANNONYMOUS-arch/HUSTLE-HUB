# HUSTLE HUB — Engineering Readiness Tracker (Workstream A)

**Programme:** Phase 5.5 — Controlled Pre-Launch Readiness Programme  
**Date:** 24 December 2026  
**Cross-Reference:** `HUSTLE_HUB_LAUNCH_DEPENDENCY_REGISTER.md` (§B), `PHASE_5_4_OWNER_APPROVAL_RECORD.md` (`D2b`, `D3`, `D8`)  
**Current Gate:** **Gate 1 — BLOCKED (Environment readiness not met)**

> **Governance Rule:** Security-sensitive engineering work must be performed and reviewed under **qualified backend/security engineering oversight**. No technical issue is marked resolved without verifiable staging/Emulator evidence and independent sign-off. Production data and the app's own Firestore DB (`gen-lang-client-0833096926` / `ai-studio-hustlehub-58b3e2b2-4cb0-4393-a4b2-f7e6096e7fc4`) are strictly excluded from testing.

---

## 1. Current Environment Probe Evidence (24 December 2026)

Read-only check executed in workspace root:

| Check | Result | Implication |
| --- | --- | --- |
| `command -v java` | `MISSING` | Local Firebase Firestore Emulator **cannot start** |
| `command -v firebase` | `/usr/local/bin/firebase` | CLI installed, blocked on missing JRE for Emulator |
| `command -v gcloud` | `MISSING` | Cannot manage or verify GCP/staging projects from container |
| `FIRESTORE_EMULATOR_HOST` | `UNSET` | No external Emulator host configured |
| `GOOGLE_APPLICATION_CREDENTIALS` | `UNSET` | No staging service account configured |
| `.env` file | `ABSENT` | No local environment overrides configured (`.env.example` keys only) |
| `firebase.json` / `.firebaserc` / `firestore.indexes.json` | `MISSING` | Verified in `TV_1_STAGING_ENVIRONMENT_ASSESSMENT.md` (no Emulator/index config present) |
| Emulator wiring in `src/` | `MISSING` | `src/server/firestoreRest.ts:146, 250, 384` hardcodes `firestore.googleapis.com`; `src/lib/firebase.ts:4–10` and `src/server/firebaseAuth.ts:34–55` read `firebase-applet-config.json` directly |

---

## 2. Engineering Tracking Register

| ID | Item | Current Status | Code / Finding Reference | Required Evidence to Close | Responsible Party | Independent Sign-Off Required? |
| --- | --- | --- | --- | --- | --- | --- |
| **TV-1** | **Isolated staging Firebase project or JRE-enabled Emulator environment** | **Blocked — Approved (Option B), Runner Unavailable (Mandatory Stop Hit)** | Owner approved Option B on **24 Dec 2026** (external JRE-enabled runner, Auth + Firestore Emulators, `demo-*` project ID, no cloud project/billing). Pre-change §2 probe confirmed **no external runner accessible** (`CI`, `GITHUB_ACTIONS`, `EXTERNAL_RUNNER_HOST`, `SSH_CONNECTION`, `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST` all `MISSING`) and **`JAVA=MISSING`** (`504G` disk free, `UID=1000`). **Zero provisioning or code changes performed.** See `TV_1_STAGING_ENVIRONMENT_ASSESSMENT.md` §7–§8 for execution checklist. | Execute checklist on external JRE-enabled runner: Auth + Firestore Emulators start on `demo-*`, synthetic Auth + CRUD pass, negative prod-ID rejection passes, independent review sign-off, owner Gate 1 exit authorization. | Qualified Engineer (external JRE runner) + Platform Owner (Gate 1 exit) | **Yes** (independent review + Gate 1 exit) |
| **TV-2** | **Withdrawal integrity & concurrency concerns** | **Blocked — High Priority (Live payouts disabled per `D2b`)** | `src/server/apiRouter.ts:7424` (process-local `withdrawalUserLocks`), `src/server/apiRouter.ts:7433–7446` (`limit: 100` in-memory `idempotencyKey` filter) | Remediation by qualified engineer eliminating the 100-doc idempotency window (indexed/direct lookup or deterministic doc ID) and enforcing cross-instance atomic concurrency via Firestore transactions/preconditions; verified on real Firestore/Emulator with >100 historical withdrawals and concurrent multi-instance replay tests. | Qualified Backend / Security Engineer | **Yes** (`TV-5`) |
| **TV-3** | **Exact `processedAt` withdrawal timestamp requirement (`D3`)** | **Open — Requirement approved, not implemented** | Currently only `requestedAt` and `updatedAt` exist on `withdrawals`; admin finance views mark exact payout processing dates unavailable | Code/schema/rules change recording an exact `processedAt` timestamp on payout completion/rejection transitions; surfaced in admin finance UI/exports; staging test logs proving persistence and immutability. | Qualified Backend / Full-Stack Engineer + QA | **Yes** (`TV-5`) |
| **TV-4** | **Firestore rules, composite indexes & database-dependent verification** | **Untested — Gated on `TV-1`** *(Policy `OD-5` approved: never show capped results as complete totals)* | Phase 5.1 ran `122/122` **in-memory mocked** tests and static `eslint firestore.rules` only. Key queries include `subscriptionPayments` on `(uid, idempotencyKey)` (`apiRouter.ts:2956–2960`), supplier cascade >500 docs, optimistic concurrency (`updateTime`), and `__name__ ASC` pagination capped at `ADMIN_DEFAULT_SCAN_CAP = 500` (`adminReadService.ts:4–60`). | Real Firestore/Emulator test evidence covering: (a) rules allow/deny matrix (client ledger denial, `admins/{uid}` read/write denial), (b) deployed/verified composite indexes, (c) supplier suspension/re-approval cascade across >500 docs with simulated middle-chunk 503 recovery, (d) wallet/ledger concurrency & reconciliation, and (e) cursor pagination + explicit partial-total labels past 500 docs (or verified aggregation approach per `OD-5`). | Backend / QA Engineer | **Yes** (`TV-5`) |
| **TV-5** | **Independent technical verification & sign-off** | **Blocked — Gated on `TV-1`–`TV-4`** | No independent reviewer engaged or sign-off issued yet | Written review report from an independent qualified backend/security engineer verifying `TV-2`, `TV-3`, `TV-4`, `TV-5a`, test logs, residual risks, and explicit recommendation for Gate 2 exit. | Independent Qualified Backend / Security Engineer | **Yes** (is the sign-off gate) |
| **TV-5a** *(cross-ref Phase 5.4 `TV-5` / `D8`)* | **Admin provisioning, marker `grantedAt` format & bootstrap email retirement** | **Blocked — Policy `OD-3` & `OD-4` approved; UID list & implementation still outstanding** | `src/server/apiRouter.ts:619, 628–630, 646–648` (`typeof grantedAt === 'string'`, hardcoded `BOOTSTRAP_ADMIN_EMAIL = 'abdullahimoyo66@gmail.com'`); `firestore.rules:41, 44–49` (`grantedAt is timestamp`, hardcoded email fallback). **Unchanged in doc-only update.** | Owner-supplied & identity-verified admin UID list (`OD-3`); `/admins/{uid}` markers provisioned with Firestore `timestamp` `grantedAt`; staging test proving both rules evaluation and REST decoding succeed; independent verification of permanent admin auth **before** retiring bootstrap email fallback pre-launch (`OD-4`). | Platform Owner (UID list & identity verification) + Security / Backend Engineer | **Yes** (`TV-5`) |

---

## 3. Baseline Local Test Evidence (NOT Firestore Verification)

Carried forward unchanged from Phase 5.1 (no code modified since):
- `npx tsx --test src/lib/*.test.ts src/server/*.test.ts` — `122/122 passed` (in-memory mocks only).
- `npx eslint firestore.rules` — exit `0` (static lint only).
- `tsc --noEmit` — exit `0`.
- Production build (`compile_applet`) — succeeded.
- Known non-fatal warning: `WRN_ERL_DEPRECATED_DEFAULT_EXPORT` (`express-rate-limit`).

---

## 4. Workstream A Status Report

- **Work completed:** Owner approved **TV-1 (Option B)** on 24 Dec 2026. Re-ran §2 runner check before editing any project files; hit Mandatory Stop Conditions (`external runner unavailable`, `JAVA=MISSING`). Prepared reproducible engineer execution checklist in `TV_1_STAGING_ENVIRONMENT_ASSESSMENT.md` §8. **Zero provisioning, zero package installs, zero code/auth/`firestore.rules`/schema changes performed; `TV-2`–`TV-5` NOT started.**
- **Evidence produced:** Live §2 runner check (`JAVA=MISSING`, `NODE=v22.24.0`, `NPM=10.9.9`, `FIREBASE=15.39.0`, `504G` free, `UID=1000`, all CI/runner/emulator env vars `MISSING`) and engineer execution checklist.
- **Outstanding dependencies:** Access to external JRE-enabled engineering/CI runner to execute `TV-1` checklist; independent review sign-off; then `TV-2`–`TV-5`, `TV-5a`, and owner-supplied verified admin UID list (`OD-3`).
- **Blockers:** External JRE-enabled runner unavailable from this container; `JAVA=MISSING`. Gate 1 remains **BLOCKED / NOT PASSED**.
- **Responsible party:** Qualified Engineer / DevOps (provide & run JRE-enabled runner per checklist), Independent Reviewer, Platform Owner (Gate 1 exit & `OD-3` UID list).
- **Recommended next action:** Execute `TV_1_STAGING_ENVIRONMENT_ASSESSMENT.md` §8 on an external JRE-enabled engineering/CI runner and return verification evidence for owner Gate 1 review.
