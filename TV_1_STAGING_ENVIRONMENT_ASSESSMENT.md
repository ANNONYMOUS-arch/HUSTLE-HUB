# HUSTLE HUB — TV-1 Isolated Staging Environment Assessment

**Programme:** Phase 5.5 — Controlled Pre-Launch Readiness Programme  
**Task:** TV-1 — Firebase Emulator Provisioning & Verification (Option B Approved 24 December 2026)  
**Date:** 24 December 2026  
**Provisioning Status:** **BLOCKED — Mandatory Stop Condition Hit (External JRE-enabled runner unavailable; Java missing locally). Zero provisioning performed.**  
**Gate 1 / TV-1 Status:** **BLOCKED / NOT PASSED**

> **Safety Boundary:** This assessment is read-only. Zero Firebase projects were created, zero billing was enabled, zero software was installed globally, zero application/rules/auth files were modified, zero secrets or credential values were printed, and zero tests were executed against `gen-lang-client-0833096926` / `ai-studio-hustlehub-58b3e2b2-4cb0-4393-a4b2-f7e6096e7fc4`.

---

## 1. Read-Only Environment Assessment (24 December 2026)

*(All statuses reported strictly as `PRESENT`, `MISSING`, or `UNKNOWN`. No secrets, API keys, private keys, or tokens printed.)*

### A. Runtimes, CLIs & Host Constraints
| Component | Status | Verified Details |
| --- | --- | --- |
| **Java / JRE (`java`)** | `MISSING` | Not installed in current container; prevents starting Firestore / Auth Emulators locally here. |
| **Node.js (`node`)** | `PRESENT` | `v22.24.0` |
| **npm (`npm`)** | `PRESENT` | `10.9.9` |
| **Firebase CLI (`firebase`)** | `PRESENT` | `15.39.0` (global binary at `/usr/local/bin/firebase`). |
| **Google Cloud CLI (`gcloud`)** | `MISSING` | Not installed. |
| **System package manager (`apt-get`)** | `PRESENT` | Present; current container user is non-root (`UID=1000`). |
| **Firebase Emulator binary cache** | `MISSING` | No cached Emulator JARs in `$HOME/.cache/firebase/emulators`. |

### B. Firebase, Emulator & Project Configuration Files
| File / Package | Status | Notes |
| --- | --- | --- |
| `firebase.json` | `MISSING` | No Emulator ports or rules/indexes wiring configured. |
| `.firebaserc` | `MISSING` | No project alias mapping (staging vs. production). |
| `firestore.indexes.json` | `MISSING` | Required composite indexes not codified for deployment/testing. |
| `firebase-applet-config.json` | `PRESENT` | Points to `projectId = gen-lang-client-0833096926`, `firestoreDatabaseId = ai-studio-hustlehub-58b3e2b2-4cb0-4393-a4b2-f7e6096e7fc4` (`apiKey`/`appId` redacted). **Must NOT be used for synthetic test writes.** |
| `firebase-blueprint.json` | `PRESENT` | Existing schema blueprint. |
| `firestore.rules` | `PRESENT` | Existing security rules file (static ESLint passes; runtime evaluation untested). |
| `.env` / `.env.local` / `.env.staging` | `MISSING` | No local or staging env files present. |
| `.env.example` | `PRESENT` | Keys only (no secret values). |
| `firebase` / `firebase-admin` / `tsx` | `PRESENT` | `firebase ^13.5.1`, `firebase-admin ^14.7.0`, `tsx ^4.21.0`. |
| `@firebase/eslint-plugin-security-rules` | `PRESENT` | `^0.0.2` (static lint only). |
| `firebase-tools` (local devDep) | `MISSING` | Only global CLI present. |
| `@firebase/rules-unit-testing` | `MISSING` | Not installed; recommended if writing Emulator rules tests. |

### C. Relevant Environment Variables (Presence Only — No Values Inspected/Printed)
| Variable | Status |
| --- | --- |
| `FIRESTORE_EMULATOR_HOST` | `MISSING` |
| `FIREBASE_AUTH_EMULATOR_HOST` | `MISSING` |
| `GOOGLE_APPLICATION_CREDENTIALS` | `MISSING` |
| `FIREBASE_PROJECT_ID` | `MISSING` |
| `FIREBASE_FIRESTORE_DATABASE_ID` | `MISSING` |
| `VITE_FIREBASE_PROJECT_ID` | `MISSING` |
| `VITE_FIREBASE_FIRESTORE_DATABASE_ID` | `MISSING` |
| `PAYMENT_SANDBOX_MODE` | `MISSING` |
| `PAYSTACK_SECRET_KEY` | `MISSING` |
| `PAYSTACK_WEBHOOK_SECRET` | `MISSING` |
| `VIRTUAL_NUMBERS_LIVE_ENABLED` | `MISSING` |

### D. Codebase Wiring Gaps Discovered (Read-Only Findings — Not Modified)
1. **`src/lib/firebase.ts:4–10`** imports `../../firebase-applet-config.json` directly with no `VITE_FIREBASE_*` override and no `connectFirestoreEmulator` / `connectAuthEmulator` wiring.
2. **`src/server/firebaseAuth.ts:34–55`** reads `firebase-applet-config.json` directly from `process.cwd()`.
3. **`src/server/firestoreRest.ts:146, 250, 384`** hardcodes `https://firestore.googleapis.com/v1/${dbRoot}` and does **not** currently redirect requests to `FIRESTORE_EMULATOR_HOST`.
4. **Implication:** Whichever option is chosen, **a small, separately approved environment-configuration change** will be required so tests/staging never touch `firebase-applet-config.json`'s database. No code was modified during this assessment.

### E. Cloud Account / Billing Access
- **Firebase CLI / GCP authentication state:** `UNKNOWN` (intentionally not queried for tokens/credentials to avoid exposing secrets).

---

## 2. Option Comparison — Dedicated Staging Project vs. Firebase Emulator Suite

| Criterion | Option A — Dedicated Firebase Staging Project | Option B — Firebase Emulator Suite (Auth + Firestore) |
| --- | --- | --- |
| **Setup complexity** | **High** — create GCP/Firebase project, enable Auth/Firestore, configure IAM/service account, manage separate `.env.staging`, deploy rules & composite indexes, avoid accidental prod crossover. | **Medium** — requires JRE (Java 17/21+) on test runner (local machine or CI), `firebase.json` emulator config, optional `@firebase/rules-unit-testing`, and env-gated emulator host wiring. |
| **Cost** | **Variable / Potentially Paid** — Spark tier has tight quotas; real cloud tests/named DBs/external webhooks often require Blaze pay-as-you-go *(exact billing unverified from this container)*. | **$0 cloud cost** — runs locally or in standard CI runner minutes (free on many private/public tiers, unverified for owner's CI account). |
| **Isolation from production** | **High** (separate project & IAM), though human error in credentials/env switching remains a risk. | **Very High (air-gapped)** — zero network calls to Google Cloud production databases, zero production credentials required, deterministic synthetic state. |
| **Maintainability** | **Medium–Low** — requires ongoing cleanup of seeded data, quota monitoring, credential rotation, and keeping staging config in sync. | **High** — reproducible clean slate per test run (`firebase emulators:exec`), version-controlled `firebase.json` & test fixtures. |
| **Firestore security rules testing** | **Good** — real rules engine, but slower feedback loop and risk of leaving stale test rules deployed. | **Excellent** — official local rules engine, instant feedback, supports full allow/deny matrix via `@firebase/rules-unit-testing`. |
| **Authentication testing** | **Good** — tests real Google/email flows (risk of sending real emails if not sandboxed). | **Excellent for automated tests** — zero real emails sent, instant synthetic verified/unverified users (note: does not test real Google OAuth UI consent screen). |
| **Concurrency testing (`TV-2`)** | **Good** — tests real network latency & distributed preconditions, though harder to reset deterministically. | **Very Good** — tests real Firestore transaction/precondition semantics deterministically with concurrent workers; pair with cloud check before live money. |
| **Supplier cascade testing (>500 docs)** | **Good** — tests real batch limits & quotas (consumes read/write quota). | **Excellent** — tests real 500-op batch limits & 503 retry logic at zero cost and fast reset. |
| **Composite index & REST decoding fidelity** | **Excellent** — validates real deployed `firestore.indexes.json`, exact Firestore REST timestamp serialization (`TV-5a`), and GCP IAM. | **Partial** — Emulator does **not** enforce missing composite indexes the same way production Firestore does, and does not test live cloud IAM or external Paystack webhooks. |
| **Suitability for independent verification (`TV-5`)** | **Good** (requires granting reviewer scoped staging access). | **Excellent** — any qualified engineer can clone/run exact suite reproducibly with zero cloud secrets. |

---

## 3. Recommended Option & Justification

**Primary Recommendation for TV-1 (Gate 1): Option B — Firebase Emulator Suite (Auth + Firestore), run on a JRE-enabled local engineering machine or CI runner (NOT modifying global production container until approved).**

**Why Option B first:**
1. **Strictest safety & isolation:** Physically impossible to read/write production Firestore data or reuse production credentials, sends zero real emails, costs **$0** in cloud billing.
2. **Best fit for independent engineering verification (`TV-5`):** A qualified backend/security engineer can execute deterministic, repeatable tests for `firestore.rules`, `TV-2` withdrawal idempotency & concurrency, `TV-3` `processedAt`, and >500-product supplier cascades without needing cloud IAM access.
3. **Unblocks Gate 1 fastest** without waiting on GCP billing/project governance.

**Companion Pre-Launch Requirement (Later, Before Gate 3/4 Live Cutover — Option A):**
- Once Option B tests pass **and** prior to connecting live Paystack webhooks or moving live money, run a **short smoke test on an isolated Option A Dedicated Firebase Staging Project** specifically to verify real deployed composite indexes (`firestore.indexes.json`), real REST `grantedAt` timestamp decoding (`TV-5a`), and Paystack test-mode webhook delivery.

*No project IDs, service accounts, or credentials are invented or provisioned here.*

---

## 4. Provisioning Approval Gate (Required Before Any Action)

### 1. Recommended Option
- **Option B (Firebase Emulator Suite: Firestore + Auth)** on a JRE-enabled runner (owner's engineering workstation / CI runner — or container if Java installation is separately approved).

### 2. Required Accounts & Permissions
- **Option B:** No GCP/Firebase billing or production account needed. Only an environment where Java (OpenJDK 17 or 21) can be installed and outbound access exists once to download Firebase Emulator JARs (cached thereafter).
- **If Option A is approved instead/later:** Owner Google Cloud / Firebase account with `Project Creator` & `Firebase Admin` permissions to create a separate non-production project (never sharing credentials with `gen-lang-client-0833096926`).

### 3. Expected Costs
- **Option B:** **$0** Firebase/GCP cloud cost (runs locally or within existing CI runner allowances; exact CI billing outside this container is **unverifiable**).
- **Option A:** **Unverifiable from this container** (depends on Firebase Spark vs. Blaze plan, database region, reads/writes, and external egress).

### 4. Required Configuration (To Be Authorized Separately After Approval)
- Create `firebase.json` defining Emulator ports (`auth`, `firestore`, optional `ui`) and pointing to `firestore.rules` (and `firestore.indexes.json`).
- Create `.firebaserc` with **placeholder/non-production demo project ID** (e.g., `demo-hustlehub-test` — Firebase's built-in offline demo prefix that cannot connect to real GCP projects).
- Install `@firebase/rules-unit-testing` (dev dependency only) if rules test suite is authorized.
- **Minimal env-gated app wiring (separate engineering approval required):** allow `src/server/firestoreRest.ts`, `src/server/firebaseAuth.ts`, and `src/lib/firebase.ts` to target `FIRESTORE_EMULATOR_HOST` / `FIREBASE_AUTH_EMULATOR_HOST` (or explicit staging env config) **only** when explicitly enabled, keeping production defaults untouched.

### 5. Exact Resources to Be Created
- **Option B (preferred):** Zero cloud resources. Local/CI config files only (`firebase.json`, `.firebaserc` using `demo-*` prefix, `firestore.indexes.json`, optional test harness) + OpenJDK 17/21 runtime on the approved test runner.
- **Option A (not started):** One separate Firebase project + one separate Firestore DB + separate Auth config + separate service account + separate Paystack **test-mode** keys (no names/IDs invented prior to approval).

### 6. Risks & Isolation Safeguards
- **Risk — Accidental write to production DB:** Mitigated by using Firebase's `demo-*` offline project ID prefix for Emulator runs, failing fast in test scripts if `FIRESTORE_EMULATOR_HOST` or `FIREBASE_AUTH_EMULATOR_HOST` is unset, and never setting `GOOGLE_APPLICATION_CREDENTIALS` in Emulator runs.
- **Risk — False confidence on composite indexes / cloud REST quirks:** Mitigated by tracking Option A cloud smoke testing explicitly as a follow-up check before live launch (Gate 3/4).
- **Risk — Email/payment leakage:** Emulator Auth sends zero real emails; Paystack & supplier flags remain strictly sandboxed/disabled.

### 7. Rollback Approach
- **Option B:** Remove `firebase.json`, `.firebaserc`, test fixtures, dev dependency, and Emulator cache; zero cloud resources or production state to unwind.
- **Option A:** Delete the isolated staging project in GCP/Firebase Console and revoke its staging-only service account & Paystack test keys; production project untouched.

---

## 5. Gate 1 Acceptance Criteria Status

| Criterion | Status |
| --- | --- |
| Selected environment exists | **Not Met** |
| Required services start successfully | **Not Met** (`JAVA=MISSING`, no `firebase.json`) |
| Authentication and Firestore accessible in isolation | **Not Met** |
| Environment separation demonstrated | **Not Met** (config files currently hardcode `firebase-applet-config.json` / `firestore.googleapis.com`) |
| No production credentials or data used | **Met (read-only phase only)** |
| Required evidence documented | **Not Met (assessment only; no runtime evidence yet)** |
| Owner authorizes Gate 1 exit | **Not Met — Awaiting Approval** |

**TV-1 Status: NOT PASSED. Gate 1 remains BLOCKED.**

---

## 6. Explicit Approvals Requested from Platform Owner

1. **Select approach:** Approve **Option B (Firebase Emulator Suite)** as the primary `TV-1` environment (and confirm whether to also schedule **Option A** as a later pre-launch smoke test)? — **APPROVED by owner on 24 December 2026 (no Option A cloud project or billing).**
2. **Runner / Java provisioning:** Authorize running the Emulator on an external JRE-enabled engineering/CI runner. — **APPROVED by owner on 24 December 2026; external runner NOT yet accessible from this container.**
3. **Config & test-wiring authorization:** Authorize adding `firebase.json`, `demo-*` `.firebaserc`, `firestore.indexes.json`, optional `@firebase/rules-unit-testing`, and minimal env-gated Emulator host wiring in `firestoreRest.ts` / `firebaseAuth.ts` / `firebase.ts` (preserving production defaults). — **APPROVED by owner on 24 December 2026; deferred until JRE-enabled runner is available so changes can be verified end-to-end.**
4. **Confirm no Option A cloud resource creation / billing** at this time? — **CONFIRMED by owner on 24 December 2026.**

---

## 7. Execution Environment Verification & Mandatory Stop (24 December 2026)

Per TV-1 §2 & §8, **before modifying any project files**, the current container was re-checked:

| Check | Result |
| --- | --- |
| External JRE-enabled runner / CI indicators (`CI`, `GITHUB_ACTIONS`, `GITLAB_CI`, `CIRCLECI`, `BUILD_ID`, `EXTERNAL_RUNNER_HOST`, `SSH_CONNECTION`) | **ALL `MISSING`** (no access to approved external runner from this container) |
| Emulator host env vars (`FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`) | **ALL `MISSING`** |
| Java / JRE (`java`) | **`MISSING`** |
| Node.js / npm | `v22.24.0` / `10.9.9` |
| Firebase CLI (`firebase`) | `15.39.0` |
| Disk space (`df -h .`) | `504G` available (`657M` used, `1%` on `/`) |
| Permissions (`id`, workspace write) | `UID=1000:1000 (appuser)`, non-root; workspace writable (`YES`) |

### Mandatory Stop Conditions Triggered
1. **External JRE-enabled runner is unavailable** from this environment.
2. **Java / JRE is missing** locally.

**Action taken:** Stopped immediately before modifying any code, config, rules, or dependencies. Zero provisioning occurred locally and nothing was claimed as passed. **Independent engineering review remains outstanding.**

---

## 8. Execution Checklist for Qualified Engineer (External JRE-Enabled Runner)

Run on an isolated engineering workstation or CI runner with **OpenJDK 17 or 21+**, **Node 22+**, **npm 10+**, and **Firebase CLI 15+** — **never** with production `GOOGLE_APPLICATION_CREDENTIALS`:

### Pre-flight Checks
- [ ] Confirm `java -version` shows OpenJDK 17/21+, `node -v`, `npm -v`, `firebase --version`, and sufficient disk space (>2 GB free).
- [ ] Confirm `GOOGLE_APPLICATION_CREDENTIALS`, `PAYSTACK_SECRET_KEY`, `PAYSTACK_WEBHOOK_SECRET`, and `VIRTUAL_NUMBERS_LIVE_ENABLED` are **unset**.
- [ ] Confirm `PAYMENT_SANDBOX_MODE=true` (or unset, keeping sandbox defaults).

### Minimal Configuration Scope (Verify Production Defaults Untouched)
- [ ] Create `firebase.json` defining `emulators.auth` (e.g., `127.0.0.1:9099`), `emulators.firestore` (e.g., `127.0.0.1:8080`), `emulators.ui` (`enabled: false` in CI), and `firestore.rules` (plus `firestore.indexes.json` if needed).
- [ ] Create `.firebaserc` using a **demo-only project ID** (e.g., `demo-hustlehub-test` — Firebase's offline prefix that refuses real GCP calls).
- [ ] Add devDependency `@firebase/rules-unit-testing` only if writing rules tests.
- [ ] Add **strict, fail-closed, env-gated emulator wiring** only when explicit emulator mode is enabled (e.g., `FIREBASE_EMULATOR_MODE=true` + explicit `FIRESTORE_EMULATOR_HOST` / `FIREBASE_AUTH_EMULATOR_HOST` + `demo-*` project ID validation that **rejects** `gen-lang-client-0833096926` and any non-`demo-` ID):
  - `src/server/firestoreRest.ts` (route base URL to `http://${FIRESTORE_EMULATOR_HOST}/v1/${dbRoot}` only in validated emulator mode; reject non-loopback / missing `demo-` ID).
  - `src/server/firebaseAuth.ts` (use demo project ID and Auth Emulator only in validated emulator mode; never silently alter production verification).
  - `src/lib/firebase.ts` (call `connectAuthEmulator` / `connectFirestoreEmulator` only in explicit emulator mode with `demo-*` validation).
- [ ] Confirm `git diff` touches **zero** business logic, withdrawal logic, payment logic, supplier fulfilment logic, `firestore.rules`, or `firebase-applet-config.json`.

### Startup, Smoke Verification & Shutdown
- [ ] Start both emulators:
  ```bash
  npx firebase emulators:start --only auth,firestore --project demo-hustlehub-test
  ```
  *(Or run reproducibly in CI via `firebase emulators:exec --only auth,firestore --project demo-hustlehub-test "<smoke-command>"`.)*
- [ ] Verify **Auth Emulator**: create synthetic test user (`@example.test`), sign in, confirm verified/unverified token claims, delete test user. Confirm zero real emails sent.
- [ ] Verify **Firestore Emulator**: create, read, update, and delete synthetic test doc in isolated `demo-hustlehub-test` DB; confirm production `gen-lang-client-0833096926` receives zero traffic.
- [ ] Verify **negative isolation guard**: confirm emulator startup/test harness **fails closed** when given `gen-lang-client-0833096926` or when `FIRESTORE_EMULATOR_HOST` / `FIREBASE_AUTH_EMULATOR_HOST` is missing while `FIREBASE_EMULATOR_MODE=true`.
- [ ] Verify clean shutdown (Ctrl+C or `emulators:exec` exit) with zero lingering processes or exported prod data.
- [ ] Run existing checks (`npx tsx --test src/lib/*.test.ts src/server/*.test.ts`, `npx eslint firestore.rules`, `npm run lint`, `npm run build`) to confirm production defaults remain intact.

### Evidence Required to Mark TV-1 PASSED
- [ ] Exact runner specs (`java -version`, `node -v`, `npm -v`, `firebase --version`, OS).
- [ ] Redacted Emulator startup logs showing Auth & Firestore bound to loopback with `demo-hustlehub-test`.
- [ ] Synthetic Auth test output + synthetic Firestore CRUD output.
- [ ] Negative isolation test output (rejects production project ID `gen-lang-client-0833096926`).
- [ ] `git diff --stat` confirming production defaults/rules/business logic unchanged.
- [ ] Independent qualified engineer review sign-off + owner authorization to exit Gate 1 (do **not** start `TV-2`–`TV-5` until authorized).

