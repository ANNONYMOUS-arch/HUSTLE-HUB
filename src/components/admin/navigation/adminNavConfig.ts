import type React from 'react';
import type { AppRoutePath } from '../../../lib/router';
import {
  ArrowLeftRight,
  Banknote,
  CreditCard,
  Gift,
  LayoutDashboard,
  LifeBuoy,
  Package,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Store,
  Users,
  Wallet,
} from 'lucide-react';

export type AdminSectionId =
  | 'overview'
  | 'users'
  | 'suppliers'
  | 'products'
  | 'orders'
  | 'refunds'
  | 'finance'
  | 'transactions'
  | 'wallets'
  | 'withdrawals'
  | 'subscriptions'
  | 'referrals'
  | 'support'
  | 'security';

export interface AdminNavItem {
  id: AdminSectionId;
  label: string;
  breadcrumbLabel: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  availability: 'live' | 'planned';
  plannedPhase?: string;
  route?: AppRoutePath;
  anchorId?: string;
}

export interface AdminNavGroup {
  id: string;
  label: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: 'workspace',
    label: 'Control Centre',
    items: [
      {
        id: 'overview',
        label: 'Overview',
        breadcrumbLabel: 'Overview',
        description: 'Platform metrics, recorded ledger revenue, operational queues, and audit activity.',
        icon: LayoutDashboard,
        availability: 'live',
        route: '/admin',
        anchorId: 'admin-overview',
      },
    ],
  },
  {
    id: 'operations',
    label: 'Operations',
    items: [
      {
        id: 'users',
        label: 'Users',
        breadcrumbLabel: 'Users',
        description: 'Read-only directory of registered users, subscriptions, orders, and policy acceptances.',
        icon: Users,
        availability: 'live',
        route: '/admin/users',
      },
      {
        id: 'suppliers',
        label: 'Suppliers',
        breadcrumbLabel: 'Suppliers',
        description: 'Approve, reject, suspend, or re-approve suppliers with cascading listing pause.',
        icon: Store,
        availability: 'live',
        route: '/admin/suppliers',
      },
      {
        id: 'products',
        label: 'Products',
        breadcrumbLabel: 'Products',
        description: 'Moderate digital catalog listings and review virtual number supplier offerings.',
        icon: Package,
        availability: 'live',
        route: '/admin/products',
      },
      {
        id: 'orders',
        label: 'Orders',
        breadcrumbLabel: 'Orders',
        description: 'Dedicated order search and fulfillment audit directory (deferred past Phase 4.7).',
        icon: ShoppingCart,
        availability: 'planned',
        plannedPhase: 'Post-4.7 (Deferred)',
      },
      {
        id: 'refunds',
        label: 'Refunds',
        breadcrumbLabel: 'Refunds',
        description: 'Review sandbox refund requests and record balanced ledger reversals.',
        icon: RotateCcw,
        availability: 'live',
        route: '/admin',
        anchorId: 'admin-refunds',
      },
      {
        id: 'support',
        label: 'Customer Support',
        breadcrumbLabel: 'Customer Support',
        description: 'Current email support channel, ticket schema gap disclosure, and related queues.',
        icon: LifeBuoy,
        availability: 'live',
        route: '/admin/support',
      },
    ],
  },
  {
    id: 'finance',
    label: 'Finance',
    items: [
      {
        id: 'finance',
        label: 'Financial Overview',
        breadcrumbLabel: 'Financial Overview',
        description: 'Read-only platform revenue, order volume, recorded fees, and sandbox payout summary.',
        icon: Banknote,
        availability: 'live',
        route: '/admin/finance',
      },
      {
        id: 'transactions',
        label: 'Transactions',
        breadcrumbLabel: 'Transactions',
        description: 'Read-only unified transaction directory preserving stored historical fee snapshots.',
        icon: ArrowLeftRight,
        availability: 'live',
        route: '/admin/transactions',
      },
      {
        id: 'wallets',
        label: 'Wallets',
        breadcrumbLabel: 'Wallets',
        description: 'Read-only ledger-derived reseller balances and informational reconciliation report.',
        icon: Wallet,
        availability: 'live',
        route: '/admin/wallets',
      },
      {
        id: 'withdrawals',
        label: 'Withdrawals',
        breadcrumbLabel: 'Withdrawals',
        description: 'Read-only withdrawal request directory with masked payout details and ledger links.',
        icon: RotateCcw,
        availability: 'live',
        route: '/admin/withdrawals',
      },
      {
        id: 'subscriptions',
        label: 'Subscriptions',
        breadcrumbLabel: 'Subscriptions',
        description: 'Read-only Starter and Pro rosters, sandbox payment history, and promo redemptions.',
        icon: CreditCard,
        availability: 'live',
        route: '/admin/subscriptions',
      },
    ],
  },
  {
    id: 'governance',
    label: 'Governance & Security',
    items: [
      {
        id: 'referrals',
        label: 'Referrals',
        breadcrumbLabel: 'Referrals',
        description: 'Review referral attributions and flag abusive claims.',
        icon: Gift,
        availability: 'live',
        route: '/admin',
        anchorId: 'admin-referrals',
      },
      {
        id: 'security',
        label: 'Audit & Security',
        breadcrumbLabel: 'Audit & Security',
        description: 'Immutable sandbox audit logs and admin access status.',
        icon: ShieldCheck,
        availability: 'live',
        route: '/admin',
        anchorId: 'admin-security',
      },
    ],
  },
];

export const ALL_ADMIN_NAV_ITEMS: AdminNavItem[] = ADMIN_NAV_GROUPS.flatMap((group) => group.items);

export function findAdminNavItem(id: AdminSectionId): AdminNavItem {
  return ALL_ADMIN_NAV_ITEMS.find((item) => item.id === id) ?? ALL_ADMIN_NAV_ITEMS[0];
}
