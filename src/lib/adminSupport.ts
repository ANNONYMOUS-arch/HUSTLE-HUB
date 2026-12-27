import {
  CONTACT_REQUEST_CATEGORIES,
  OFFICIAL_CONTACT_EMAIL,
  SUPPORT_RESPONSE_TARGET,
} from '../data/legalPolicies.ts';

export type AdminSupportCapabilityStatus = 'available' | 'unavailable';

export interface AdminSupportCapabilityGap {
  key: string;
  label: string;
  status: AdminSupportCapabilityStatus;
  reason: string;
}

export interface AdminSupportProposedField {
  name: string;
  type: string;
  note: string;
}

export interface AdminSupportProposedCollection {
  collectionPath: string;
  purpose: string;
  accessBoundary: string;
  fields: AdminSupportProposedField[];
}

export interface AdminSupportRelatedQueueItem {
  key: 'pending_refunds' | 'pending_suppliers';
  label: string;
  count: number;
  truncated: boolean;
  route: '/admin' | '/admin/suppliers';
  anchorId?: string;
  note: string;
}

export interface AdminSupportOverviewResponse {
  environment: 'sandbox';
  readOnly: true;
  ticketSystemAvailable: false;
  generatedAt: string;
  currentChannel: {
    type: 'email_only';
    officialEmail: string;
    responseTargetLabel: string;
    isSlaGuaranteed: false;
    helpCentreRoute: '/help';
    contactPageRoute: '/contact';
    categories: Array<{
      title: string;
      description: string;
      subjectPrefix: string;
    }>;
  };
  metrics: {
    openTickets: null;
    awaitingCustomerReply: null;
    resolvedTickets: null;
    highPriorityTickets: null;
  };
  metricsUnavailableReason: string;
  tickets: [];
  recentActivity: [];
  relatedOperationalQueues: AdminSupportRelatedQueueItem[];
  capabilityGaps: AdminSupportCapabilityGap[];
  proposedDataModel: AdminSupportProposedCollection[];
  excludedFinancialActions: string[];
  meta: {
    scanCapPerCollection: number;
    truncated: boolean;
    truncatedSources: string[];
    firestoreRulesModified: false;
    newCollectionsCreated: false;
  };
}

export const ADMIN_SUPPORT_CAPABILITY_GAPS: readonly AdminSupportCapabilityGap[] = [
  {
    key: 'email_intake',
    label: 'Email intake & Help Centre FAQs',
    status: 'available',
    reason:
      'Customers currently contact HUSTLE HUB via official email categories on /contact and browse static FAQs on /help.',
  },
  {
    key: 'ticket_directory',
    label: 'In-app support ticket directory & filters',
    status: 'unavailable',
    reason:
      'No support ticket collection exists in Firestore or firebase-blueprint.json yet. Status, category, priority, and date filters are deferred until the schema is approved.',
  },
  {
    key: 'customer_ticket_portal',
    label: 'Customer-facing ticket submission & history',
    status: 'unavailable',
    reason:
      'Resellers and customers cannot currently submit or view support tickets and admin replies inside the app.',
  },
  {
    key: 'ticket_assignment',
    label: 'Assign or reassign tickets',
    status: 'unavailable',
    reason:
      'Requires a supportTickets schema with an assignedAdminUid field and server-verified admin validation.',
  },
  {
    key: 'status_priority_updates',
    label: 'Update ticket status or priority',
    status: 'unavailable',
    reason:
      'Requires approved ticket status/priority enums, transition rules, and Firestore security rules.',
  },
  {
    key: 'customer_replies',
    label: 'Send replies to customers',
    status: 'unavailable',
    reason:
      'Requires a messages subcollection (and an approved email relay if outbound email notifications are desired). No real emails are sent in sandbox mode.',
  },
  {
    key: 'internal_admin_notes',
    label: 'Internal admin notes (isolated)',
    status: 'unavailable',
    reason:
      'Requires a separate admin-only internalNotes subcollection so Firestore rules guarantee customers can never read internal notes.',
  },
  {
    key: 'response_time_sla',
    label: 'Response-time & SLA telemetry',
    status: 'unavailable',
    reason:
      'No ticket timestamps exist to compute real first-response or resolution times. The published 24–48 business hour figure is a target only, not a measured SLA.',
  },
];

export const ADMIN_SUPPORT_PROPOSED_DATA_MODEL: readonly AdminSupportProposedCollection[] = [
  {
    collectionPath: 'supportTickets/{ticketId}',
    purpose: 'Core support ticket record with lifecycle status, priority, ownership, and optional reference links.',
    accessBoundary:
      'Owner may create/read own ticket summary; verified admins may read/list and update operational status/priority/assignment via server API.',
    fields: [
      { name: 'ticketRef', type: 'string', note: 'Human-readable reference (e.g. SUP-2026-0001).' },
      { name: 'ownerUid', type: 'string', note: 'Authenticated customer or reseller UID.' },
      { name: 'subject', type: 'string', note: 'Short request summary (max 140 chars).' },
      { name: 'description', type: 'string', note: 'Original request body (max 4,000 chars).' },
      {
        name: 'category',
        type: 'enum',
        note: 'Matches existing approved contact categories (support, enquiry, privacy, data_access, deletion, appeal).',
      },
      {
        name: 'status',
        type: 'enum',
        note: 'open | awaiting_customer | awaiting_admin | resolved | closed',
      },
      { name: 'priority', type: 'enum', note: 'low | normal | high | urgent' },
      { name: 'assignedAdminUid', type: 'string | null', note: 'Optional verified admin UID.' },
      {
        name: 'relatedOrderId',
        type: 'string | null',
        note: 'Optional order/transaction reference (never credentials or bank numbers).',
      },
      { name: 'createdAt', type: 'ISO timestamp', note: 'Immutable creation timestamp.' },
      { name: 'lastActivityAt', type: 'ISO timestamp', note: 'Updated on status change or customer-visible reply.' },
      { name: 'resolvedAt', type: 'ISO timestamp | null', note: 'Set only when moved to resolved.' },
    ],
  },
  {
    collectionPath: 'supportTickets/{ticketId}/messages/{messageId}',
    purpose: 'Customer-visible conversation thread between the ticket owner and administrators.',
    accessBoundary:
      'Readable by ticket owner and verified admins only. Never stores internal admin notes.',
    fields: [
      { name: 'senderUid', type: 'string', note: 'UID of author.' },
      { name: 'senderRole', type: "'customer' | 'reseller' | 'admin'", note: 'Author role verified server-side.' },
      { name: 'body', type: 'string', note: 'Plain-text message body (max 4,000 chars).' },
      { name: 'createdAt', type: 'ISO timestamp', note: 'Immutable creation timestamp.' },
    ],
  },
  {
    collectionPath: 'supportTickets/{ticketId}/internalNotes/{noteId}',
    purpose: 'Private administrator investigation notes strictly separated from customer-visible replies.',
    accessBoundary:
      'Verified admins only (get/list/create). Storing notes in a separate subcollection ensures customer SDK queries can never expose internal notes.',
    fields: [
      { name: 'authorAdminUid', type: 'string', note: 'Verified admin UID.' },
      { name: 'body', type: 'string', note: 'Internal-only note (max 4,000 chars).' },
      { name: 'createdAt', type: 'ISO timestamp', note: 'Immutable creation timestamp.' },
    ],
  },
];

export const ADMIN_SUPPORT_EXCLUDED_FINANCIAL_ACTIONS: readonly string[] = [
  'Refund approval or execution',
  'Payment confirmation or reversal',
  'Wallet balance adjustments',
  'Withdrawal approvals or payouts',
  'Account suspension or deletion execution',
  'Subscription plan overrides',
];

export function buildAdminSupportOverview(params: {
  pendingRefundsCount: number;
  pendingRefundsTruncated: boolean;
  pendingSuppliersCount: number;
  pendingSuppliersTruncated: boolean;
  scanCapPerCollection: number;
  nowMs?: number;
}): AdminSupportOverviewResponse {
  const truncatedSources: string[] = [];
  if (params.pendingRefundsTruncated) truncatedSources.push('refunds');
  if (params.pendingSuppliersTruncated) truncatedSources.push('suppliers');

  return {
    environment: 'sandbox',
    readOnly: true,
    ticketSystemAvailable: false,
    generatedAt: new Date(params.nowMs ?? Date.now()).toISOString(),
    currentChannel: {
      type: 'email_only',
      officialEmail: OFFICIAL_CONTACT_EMAIL,
      responseTargetLabel: SUPPORT_RESPONSE_TARGET,
      isSlaGuaranteed: false,
      helpCentreRoute: '/help',
      contactPageRoute: '/contact',
      categories: CONTACT_REQUEST_CATEGORIES.map((c) => ({
        title: c.title,
        description: c.description,
        subjectPrefix: c.subjectPrefix,
      })),
    },
    metrics: {
      openTickets: null,
      awaitingCustomerReply: null,
      resolvedTickets: null,
      highPriorityTickets: null,
    },
    metricsUnavailableReason:
      'No support ticket collection exists in Firestore yet. These metrics remain unavailable until the proposed ticket schema and security rules are approved.',
    tickets: [],
    recentActivity: [],
    relatedOperationalQueues: [
      {
        key: 'pending_refunds',
        label: 'Pending refund requests',
        count: Math.max(0, Math.trunc(params.pendingRefundsCount)),
        truncated: params.pendingRefundsTruncated,
        route: '/admin',
        anchorId: 'admin-refunds',
        note: 'Separate operational queue — not a support ticket. Refund actions remain outside Customer Support.',
      },
      {
        key: 'pending_suppliers',
        label: 'Pending supplier applications',
        count: Math.max(0, Math.trunc(params.pendingSuppliersCount)),
        truncated: params.pendingSuppliersTruncated,
        route: '/admin/suppliers',
        note: 'Separate governance queue — not a support ticket.',
      },
    ],
    capabilityGaps: [...ADMIN_SUPPORT_CAPABILITY_GAPS],
    proposedDataModel: [...ADMIN_SUPPORT_PROPOSED_DATA_MODEL],
    excludedFinancialActions: [...ADMIN_SUPPORT_EXCLUDED_FINANCIAL_ACTIONS],
    meta: {
      scanCapPerCollection: params.scanCapPerCollection,
      truncated: truncatedSources.length > 0,
      truncatedSources,
      firestoreRulesModified: false,
      newCollectionsCreated: false,
    },
  };
}
