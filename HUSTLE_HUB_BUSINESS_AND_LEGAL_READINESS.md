# HUSTLE HUB — Business & Legal Readiness Tracker (Workstream B)

**Programme:** Phase 5.5 — Controlled Pre-Launch Readiness Programme  
**Date:** 24 December 2026  
**Cross-Reference:** `HUSTLE_HUB_LAUNCH_DEPENDENCY_REGISTER.md` (§A), `PHASE_5_4_OWNER_APPROVAL_RECORD.md` (`D1`, `D1c`, `D5`)  
**Policy:** Do **not** invent registration numbers, tax IDs, addresses, or legal approvals. Every item remains **Blocked / Pending** until documentary proof is provided.

---

## 1. Current Legal & Corporate Baseline (Verified from Codebase)

Source: `src/data/legalPolicies.ts:1–21`:
- Published contact email: `abdullahimoyo66@gmail.com` (interim approved in Phase 5.4).
- Published support target: `24–48 business hours (excluding weekends and public holidays)` *(unconfirmed operationally; tracked in `OD-1`)*.
- Published refund target: `5–10 business days after approval (subject to payment-provider and bank processing)`.
- All four policy versions are **`2026-12-22-draft-v1`** (`22 December 2026 (Draft — pending legal review)`).
- `LEGAL_OPERATOR_IDENTITY_NOTE` explicitly states the project is currently **unregistered** and must not be treated as a notice of corporate registration.

---

## 2. Business & Legal Tracking Register

| ID | Requirement | Current Status | Required Documentary Evidence | Responsible Party | Gate Impact |
| --- | --- | --- | --- | --- | --- |
| **BL-1** | **Nigerian business registration (CAC)** | **Blocked — Unregistered** | CAC Certificate of Incorporation / Business Name registration, RC/BN number, legal entity name, registered office address, and status extract. | Platform Owner + Corporate Filing Advisor | Blocks **Gate 3**, `PO-1`, and live commercial launch |
| **BL-2** | **Tax & financial registration review** | **Blocked — Pending** | FIRS TIN confirmation; written Nigerian tax advisor guidance on VAT/withholding tax for SaaS subscriptions (`Starter`/`Pro`) and digital-goods reselling; verified dedicated business settlement bank account details. | Platform Owner + Qualified Nigerian Tax Advisor | Blocks **Gate 3**, `PO-1`, and live commercial launch |
| **BL-3a** | **Legal review — Terms of Service** (`2026-12-22-draft-v1`) | **Blocked — Draft only** | Written sign-off from qualified Nigerian legal counsel covering governing law, operator identity, Starter/Pro renewal & promo pricing (`₦5,000`/`₦4,250`, `₦18,000`/`₦15,300`), `2.5%` platform fee, liability caps, and account termination. | Qualified Nigerian Legal Counsel | Blocks **Gate 3** and live commercial launch |
| **BL-3b** | **Legal review — Privacy Policy (NDPA 2023)** (`2026-12-22-draft-v1`) | **Blocked — Draft only** | Written legal sign-off confirming data controller identity, lawful basis, cross-border transfers (Firebase/Google Cloud), retention schedule, data-subject request/deletion SLA (`DATA_DELETION_WORKFLOW_STEPS`), and NDPA compliance obligations. | Qualified Nigerian Legal Counsel | Blocks **Gate 3** and live commercial launch |
| **BL-3c** | **Legal review — Refund Policy** (`2026-12-22-draft-v1`) | **Blocked — Draft only** | Written legal sign-off covering irreversible digital goods/telecom disclosures, non-delivery disputes, chargeback handling, and `5–10 business days` refund target. | Qualified Nigerian Legal Counsel | Blocks **Gate 3** and live commercial launch |
| **BL-3d** | **Legal review — Acceptable Use Policy** (`2026-12-22-draft-v1`) | **Blocked — Draft only** | Written legal sign-off covering prohibited goods (gambling/betting, bots, stolen/cracked items), enforcement powers, and disputed-earnings hold authority *(note: automated holds are not yet active in code)*. | Qualified Nigerian Legal Counsel | Blocks **Gate 3** and live commercial launch |
| **BL-4** | **Operator identity disclosures** | **Blocked — Pending `BL-1` & `BL-3`** | Final legal entity name, registration number, physical Nigerian service address, and legal notice copy approved for publication replacing draft notices. | Platform Owner + Legal Counsel | Blocks **Gate 3** and live commercial launch |
| **BL-5** | **Published support & legal contact arrangements** | **Open — Interim approved (`abdullahimoyo66@gmail.com`)** | Owner decisions on `OD-1` (SLA achievability) and `OD-2` (domain mailbox vs. Gmail), plus documented inbox owner, backup responder, and NDPA deletion request workflow ownership. | Platform Owner + Support Lead | Blocks **Gate 3** |

---

## 3. Workstream B Status Report

- **Work completed:** Structured all business, registration, tax, policy-review, operator-identity, and contact-arrangement items with explicit evidence criteria. No legal claims or registration data fabricated.
- **Evidence produced:** Current draft status verified directly against `src/data/legalPolicies.ts:1–21`.
- **Outstanding dependencies:** `BL-1`, `BL-2`, `BL-3a`–`BL-3d`, `BL-4`, `BL-5`, `OD-1`, `OD-2`.
- **Blockers:** Business remains unregistered; no tax advisor or qualified Nigerian legal counsel engagement/sign-off recorded.
- **Responsible party:** Platform Owner, Corporate Filing Advisor, Qualified Nigerian Tax Advisor, Qualified Nigerian Legal Counsel.
- **Recommended next action:** Complete CAC filing and engage qualified Nigerian legal/tax counsel in parallel with Gate 1.
