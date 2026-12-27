# HUSTLE HUB — Payment Readiness Tracker (Workstream C)

**Programme:** Phase 5.5 — Controlled Pre-Launch Readiness Programme  
**Date:** 24 December 2026  
**Cross-Reference:** `HUSTLE_HUB_LAUNCH_DEPENDENCY_REGISTER.md` (§C), `PHASE_5_4_OWNER_APPROVAL_RECORD.md` (`D2`, `D2b`, `D3`, `D7`)  
**Current Posture:** **SANDBOX ONLY — LIVE PAYMENTS & LIVE PAYOUTS DISABLED**

> **Approved Commercial Baseline (`D7`, unchanged):** Starter **`₦5,000/month`** (`₦4,250` eligible intro), Pro **`₦18,000/month`** (`₦15,300` eligible intro), Platform Fee **`2.5%` (`250 bps`)**.  
> **Approved Payout Operating Model (`D2`):** Manual payouts only — **NOT** permission to execute live payouts (`D2b` remains **Blocked** until `TV-2`, `TV-3`, and `TV-5` are signed off).

---

## 1. Payment Readiness Register

| ID | Requirement | Current Status | Required Documentary / Technical Evidence | Responsible Party | Gate Impact |
| --- | --- | --- | --- | --- | --- |
| **PO-1** | **Paystack merchant onboarding** | **Blocked — Pending `BL-1`, `BL-2`** | Approved Paystack merchant account tied to the registered Nigerian business entity and dedicated bank settlement account. | Platform Owner + Finance | Blocks **Gate 3** & live payments |
| **PO-2** | **Merchant verification (KYC) requirements** | **Blocked — Not submitted** | Written Paystack KYC/compliance clearance for digital-goods SaaS & marketplace model, plus confirmed enabled payment channels (e.g. card, bank transfer). | Platform Owner + Finance | Blocks **Gate 3** & live payments |
| **PO-3** | **Live payment configuration** | **Blocked — Sandbox only** | Server-side provisioning of `PAYSTACK_SECRET_KEY` and `PAYSTACK_WEBHOOK_SECRET` (zero client exposure); explicit cutover checklist for `PAYMENT_SANDBOX_MODE`; verified pricing & intro-promo enforcement against `D7`. | Backend Engineer + DevOps | Blocks **Gate 3** & live payments |
| **PO-4** | **Webhook verification** | **Blocked — Untested against live/test Paystack** | Verified HMAC signature checking, replay/duplicate webhook idempotency tests, failed/expired payment handling, and end-to-end staging tests using Paystack test mode before any live cutover. | Backend Engineer + QA | Blocks **Gate 3** & live payments |
| **PO-5** | **Fee & settlement reconciliation** | **Blocked — Sandbox formula only** | Current formula estimates Paystack Nigeria fees (1.5% + ₦100 waived < ₦2,500, capped at ₦2,000) and tracks shortfalls via `unallocatedGatewayFeeShortfallKobo` (`src/lib/ledger.ts`). Requires ingestion/reconciliation of actual settled Paystack gateway fees alongside the `2.5%` platform fee plus a written daily/weekly reconciliation SOP and discrepancy escalation owner. | Finance / Operations + Backend Engineer | Blocks **Gate 3**, live payments & live payouts |
| **PO-6** | **Manual payout control readiness (`D2`, `D2b`, `D3`)** | **Blocked — Gated on `TV-2`, `TV-3`, `TV-5`** | Dual-check manual payout SOP, proof-of-transfer logging, disputed-earnings hold workflow, exact `processedAt` timestamp implementation (`TV-3`), and verified withdrawal integrity (`TV-2`). | Operations / Finance + Qualified Backend/Security Engineer | Blocks **live payouts** |
| **PO-7** | **Independent payment operations approval** | **Blocked — Pending `PO-1`–`PO-6`, `TV-1`–`TV-5`** | Separate written sign-offs authorizing: (a) live commercial **collections** (subscriptions/orders), and (b) live **manual payouts** (only after `TV-2`/`TV-3`/`TV-5` complete). | Independent Reviewer + Platform Owner | Blocks **Gate 4** & production cutover |

---

## 2. Workstream C Status Report

- **Work completed:** Established full Paystack onboarding, KYC, live config, webhook, fee-reconciliation, manual-payout, and independent-approval ledger. Zero live keys connected; zero payments or payouts enabled.
- **Evidence produced:** Verified separation between approved commercial/payout *policies* (`D2`, `D3`, `D7`) and *blocked* live activation (`PO-1`–`PO-7`).
- **Outstanding dependencies:** `BL-1`, `BL-2` (for Paystack KYC), `TV-1`–`TV-5` (for verification & payout safety), `PO-1`–`PO-7`.
- **Blockers:** Business unregistered; no live Paystack onboarding/keys/webhooks; sandbox fee formula only; `TV-2` withdrawal integrity open.
- **Responsible party:** Platform Owner, Finance/Operations, Backend Engineer, DevOps, Independent Reviewer.
- **Recommended next action:** Keep all payments in sandbox mode; prepare KYC dossier in parallel with `BL-1`/`BL-2` and verify Paystack test-mode webhooks once `TV-1` staging exists.
