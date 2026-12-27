export type AdminImplementationStatus = 'implemented' | 'partial' | 'not_implemented';
export type AdminOperationalReadiness =
  | 'sandbox_only'
  | 'pending_verification'
  | 'not_connected'
  | 'deferred';

export interface AdminReadinessItem {
  key: string;
  label: string;
  implementationStatus: AdminImplementationStatus;
  operationalReadiness: AdminOperationalReadiness;
  summary: string;
  detailRoute?: '/admin/users' | '/admin/subscriptions' | '/admin/suppliers' | '/admin/products' | '/admin/finance' | '/admin/support';
}

export type AdminLaunchCheckStatus = 'outstanding' | 'sandbox_only' | 'pending_review';

export interface AdminLaunchChecklistItem {
  key: string;
  title: string;
  status: AdminLaunchCheckStatus;
  evidence: string;
  outstanding: string;
}

export interface AdminReadinessSummarySnapshot {
  productionReady: false;
  implementedModuleCount: number;
  deferredModuleCount: number;
  items: readonly AdminReadinessItem[];
  launchChecklist: readonly AdminLaunchChecklistItem[];
}

export const ADMIN_READINESS_ITEMS: readonly AdminReadinessItem[] = [
  {
    key: 'admin_modules',
    label: 'Admin modules implemented',
    implementationStatus: 'implemented',
    operationalReadiness: 'sandbox_only',
    summary:
      'Overview, Users, Subscriptions, Suppliers, Products, Financial Overview, Transactions, Wallets, Withdrawals, and Customer Support are wired into AdminLayout. Dedicated /admin/orders directory remains deferred.',
    detailRoute: '/admin/users',
  },
  {
    key: 'email_support',
    label: 'Email-only customer support',
    implementationStatus: 'implemented',
    operationalReadiness: 'sandbox_only',
    summary:
      'Public /contact email intake categories and static /help FAQs are live. No outbound email relay is connected in sandbox mode.',
    detailRoute: '/admin/support',
  },
  {
    key: 'in_app_ticketing',
    label: 'In-app ticketing',
    implementationStatus: 'not_implemented',
    operationalReadiness: 'deferred',
    summary:
      'No ticket collection, message thread, assignment workflow, or isolated internal-notes subcollection exists yet. Proposed schema is documented on /admin/support.',
    detailRoute: '/admin/support',
  },
  {
    key: 'supplier_integrations',
    label: 'Supplier integrations',
    implementationStatus: 'not_implemented',
    operationalReadiness: 'not_connected',
    summary:
      'No external supplier APIs are connected. Canonical demo products and static virtual number reference countries are labelled separately from Firestore listings, and Social Media Services remain deferred.',
    detailRoute: '/admin/products',
  },
  {
    key: 'live_payments',
    label: 'Live payment & settlement verification',
    implementationStatus: 'not_implemented',
    operationalReadiness: 'pending_verification',
    summary:
      'All charges, refunds, and payouts operate in sandbox mode. Gateway fee allocations reflect Paystack Nigeria estimates (1.5% + ₦100 waived below ₦2,500, capped at ₦2,000), not settled live webhooks.',
    detailRoute: '/admin/finance',
  },
  {
    key: 'firestore_verification',
    label: 'Firestore emulator / staging verification',
    implementationStatus: 'partial',
    operationalReadiness: 'pending_verification',
    summary:
      'Automated API and accounting tests run against an in-memory mock Firestore store. Local Firestore Emulator and staging rules/index verification remain outstanding.',
  },
];

export const ADMIN_LAUNCH_CHECKLIST: readonly AdminLaunchChecklistItem[] = [
  {
    key: 'emulator_staging',
    title: 'Firestore emulator and staging verification',
    status: 'outstanding',
    evidence: 'In-memory mocked tests and static ESLint checks on firestore.rules pass.',
    outstanding:
      'Run security rules, composite indexes, and pagination queries against a real Firestore Emulator (Java required) and a staging Firebase project.',
  },
  {
    key: 'financial_integrity',
    title: 'Financial integrity blockers from earlier phases',
    status: 'sandbox_only',
    evidence:
      'Double-entry ledger derivation, Option A frozen fee snapshots, legacy single-fee preservation, and read-only reconciliation diagnostics are implemented.',
    outstanding:
      'Add a dedicated processedAt timestamp to withdrawals if exact payout processing dates are required, and resolve any reconciliation discrepancies flagged on staging data before launch.',
  },
  {
    key: 'live_payments_settlement',
    title: 'Live payment and settlement verification',
    status: 'outstanding',
    evidence:
      'Sandbox Paystack flow and server-side verification proofs exist; live charges and payouts are disabled.',
    outstanding:
      'Connect live Paystack keys via server environment secrets, verify settlement webhooks end-to-end, reconcile actual gateway fees, and test live refund/reversal flows.',
  },
  {
    key: 'supplier_onboarding_inventory',
    title: 'Supplier onboarding and inventory confirmation',
    status: 'outstanding',
    evidence:
      'Supplier moderation, suspension cascade barrier, and deferred-category guards (including Social Media Services) are implemented.',
    outstanding:
      'Onboard and vet real suppliers, confirm live inventory APIs and fulfilment SLAs, and explicitly approve any future activation of Social Media Services.',
  },
  {
    key: 'admin_provisioning',
    title: 'Admin provisioning and access hygiene',
    status: 'pending_review',
    evidence:
      'Protected admin endpoints enforce sign-in, revoked-token checks, verified email, and assertAdmin authority.',
    outstanding:
      'Review admins/{uid} markers before launch, confirm least-privilege operational roles, and audit bootstrap-email reliance in production.',
  },
  {
    key: 'legal_policy_review',
    title: 'Nigeria-first legal and policy review',
    status: 'pending_review',
    evidence:
      'Draft Terms, Privacy (NDPA framework), Refund Policy, and Acceptable Use Policy pages exist with explicit draft notices.',
    outstanding:
      'Complete qualified Nigerian legal review, insert formal corporate registration and service address details, and publish finalized versions before accepting live funds.',
  },
  {
    key: 'support_model_decision',
    title: 'Email-only support vs. future in-app ticketing',
    status: 'pending_review',
    evidence:
      'Official email channel (abdullahimoyo66@gmail.com) and /help FAQs operate; minimal 3-collection ticket schema is proposed on /admin/support.',
    outstanding:
      'Decide whether to launch with email-only support or approve the proposed supportTickets, messages, and admin-only internalNotes schema and firestore.rules.',
  },
];

export function buildAdminReadinessSummary(): AdminReadinessSummarySnapshot {
  return {
    productionReady: false,
    implementedModuleCount: 10,
    deferredModuleCount: 1,
    items: ADMIN_READINESS_ITEMS,
    launchChecklist: ADMIN_LAUNCH_CHECKLIST,
  };
}
