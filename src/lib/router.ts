export type AppRoutePath =
  | '/'
  | '/pricing'
  | '/about'
  | '/help'
  | '/terms'
  | '/privacy'
  | '/refund-policy'
  | '/acceptable-use'
  | '/contact'
  | '/virtual-numbers'
  | '/airtime-data'
  | '/gift-cards'
  | '/gaming'
  | '/usa-esim'
  | '/login'
  | '/signup'
  | '/verify-email'
  | '/forgot-password'
  | '/reset-password'
  | '/onboarding'
  | '/checkout'
  | '/dashboard'
  | '/store-builder'
  | '/marketplace'
  | '/orders'
  | '/admin'
  | '/admin/users'
  | '/admin/subscriptions'
  | '/admin/suppliers'
  | '/admin/products'
  | '/admin/finance'
  | '/admin/transactions'
  | '/admin/wallets'
  | '/admin/withdrawals'
  | '/admin/support';

export type RouteRobotsDirective = 'index, follow' | 'noindex, follow' | 'noindex, nofollow';

export interface RouteDefinition {
  path: AppRoutePath;
  title: string;
  environment: 'marketing' | 'auth' | 'reseller' | 'admin';
  description: string;
  robots: RouteRobotsDirective;
}

export const APP_ROUTES: Record<AppRoutePath, RouteDefinition> = {
  '/': {
    path: '/',
    title: 'HUSTLE HUB — Digital Commerce SaaS Platform',
    environment: 'marketing',
    description: 'Public marketing website',
    robots: 'index, follow',
  },
  '/pricing': {
    path: '/pricing',
    title: 'Pricing & Fees — HUSTLE HUB',
    environment: 'marketing',
    description:
      'Compare HUSTLE HUB Starter (₦5,000/mo) and Pro (₦18,000/mo) plans, 15% first-month offer, 2.5% platform fee, and billing cycle discounts.',
    robots: 'index, follow',
  },
  '/about': {
    path: '/about',
    title: 'About HUSTLE HUB — Reseller Commerce Platform',
    environment: 'marketing',
    description:
      'Learn how HUSTLE HUB helps entrepreneurs launch digital reseller storefronts, our Starter and Pro model, supplier vetting, and compliance standards.',
    robots: 'index, follow',
  },
  '/help': {
    path: '/help',
    title: 'Help Centre — HUSTLE HUB',
    environment: 'marketing',
    description:
      'Find clear answers on getting started, Starter vs Pro plans, storefront setup, virtual numbers, airtime and data, orders, fees, and sandbox mode.',
    robots: 'index, follow',
  },
  '/terms': {
    path: '/terms',
    title: 'Terms of Service (Draft) — HUSTLE HUB',
    environment: 'marketing',
    description:
      'Draft Terms of Service for HUSTLE HUB covering subscriptions, 2.5% platform fee, sandbox mode, cancellation, reseller and supplier duties, and Nigerian jurisdiction.',
    robots: 'noindex, follow',
  },
  '/privacy': {
    path: '/privacy',
    title: 'Privacy Policy (NDPA Draft) — HUSTLE HUB',
    environment: 'marketing',
    description:
      'Draft Privacy Policy aligned with the proposed Nigeria Data Protection Act 2023 framework, covering data processing, local storage, third-party services, and email-based deletion requests.',
    robots: 'noindex, follow',
  },
  '/refund-policy': {
    path: '/refund-policy',
    title: 'Refund Policy (Draft) — HUSTLE HUB',
    environment: 'marketing',
    description:
      'Draft Refund Policy explaining sandbox vs future live payments, individual review for failed deliveries, category considerations, and cancellation rules.',
    robots: 'noindex, follow',
  },
  '/acceptable-use': {
    path: '/acceptable-use',
    title: 'Acceptable Use Policy (Draft) — HUSTLE HUB',
    environment: 'marketing',
    description:
      'Draft Acceptable Use Policy outlining prohibited digital products and activities, proportional enforcement steps, notice procedures, and email appeals.',
    robots: 'noindex, follow',
  },
  '/contact': {
    path: '/contact',
    title: 'Contact — HUSTLE HUB',
    environment: 'marketing',
    description:
      'Contact HUSTLE HUB via official email for customer support, general enquiries, privacy and data requests, account deletion, and supplier or reseller appeals.',
    robots: 'index, follow',
  },
  '/virtual-numbers': {
    path: '/virtual-numbers',
    title: 'Virtual Numbers for Resellers — HUSTLE HUB',
    environment: 'marketing',
    description:
      'Explore HUSTLE HUB virtual numbers included on Starter (₦5,000/mo) and Pro (₦18,000/mo). Review supported use cases, demo corridor availability, and sandbox status.',
    robots: 'index, follow',
  },
  '/airtime-data': {
    path: '/airtime-data',
    title: 'Airtime & Data Bundles for Resellers — HUSTLE HUB',
    environment: 'marketing',
    description:
      'Resell mobile airtime and data bundles across Nigeria on HUSTLE HUB Starter and Pro plans. View product preview, 2.5% platform fee details, and pending supplier status.',
    robots: 'index, follow',
  },
  '/gift-cards': {
    path: '/gift-cards',
    title: 'Digital Gift Cards (Pro) — HUSTLE HUB',
    environment: 'marketing',
    description:
      'Explore digital gift cards in the HUSTLE HUB Pro catalogue (₦18,000/mo). Review sandbox demo listing, regional restriction notes, 2.5% platform fee, and pending supplier status.',
    robots: 'index, follow',
  },
  '/gaming': {
    path: '/gaming',
    title: 'Gaming Products & Top-Ups (Pro) — HUSTLE HUB',
    environment: 'marketing',
    description:
      'Review gaming credits and the CODM CP Top-Up demo listing in HUSTLE HUB Pro (₦18,000/mo). Sandbox preview only pending approved live gaming suppliers.',
    robots: 'index, follow',
  },
  '/usa-esim': {
    path: '/usa-esim',
    title: 'USA Travel Data eSIM (Pro) — HUSTLE HUB',
    environment: 'marketing',
    description:
      'Explore the USA 10GB travel data eSIM demo listing on HUSTLE HUB Pro (₦18,000/mo). Review activation flow preview, device compatibility notes, and pending supplier status.',
    robots: 'index, follow',
  },
  '/login': {
    path: '/login',
    title: 'Sign In — HUSTLE HUB',
    environment: 'auth',
    description: 'Sign in to your reseller or admin workspace',
    robots: 'noindex, nofollow',
  },
  '/signup': {
    path: '/signup',
    title: 'Create Account — HUSTLE HUB',
    environment: 'auth',
    description: 'Register a new entrepreneur workspace',
    robots: 'noindex, nofollow',
  },
  '/verify-email': {
    path: '/verify-email',
    title: 'Verify Your Email — HUSTLE HUB',
    environment: 'auth',
    description: 'Confirm your email address before launching store setup',
    robots: 'noindex, nofollow',
  },
  '/forgot-password': {
    path: '/forgot-password',
    title: 'Reset Password — HUSTLE HUB',
    environment: 'auth',
    description: 'Request a password recovery link',
    robots: 'noindex, nofollow',
  },
  '/reset-password': {
    path: '/reset-password',
    title: 'Choose New Password — HUSTLE HUB',
    environment: 'auth',
    description: 'Set a new password for your HUSTLE HUB account',
    robots: 'noindex, nofollow',
  },
  '/onboarding': {
    path: '/onboarding',
    title: 'Store Setup Wizard — HUSTLE HUB',
    environment: 'reseller',
    description: 'Create, customise, price, and privately preview your digital store',
    robots: 'noindex, nofollow',
  },
  '/checkout': {
    path: '/checkout',
    title: 'Subscription Checkout (Sandbox) — HUSTLE HUB',
    environment: 'reseller',
    description: 'Sandbox subscription checkout and server-side payment verification',
    robots: 'noindex, nofollow',
  },
  '/dashboard': {
    path: '/dashboard',
    title: 'Reseller Dashboard — HUSTLE HUB',
    environment: 'reseller',
    description: 'Reseller operations and storefront overview',
    robots: 'noindex, nofollow',
  },
  '/store-builder': {
    path: '/store-builder',
    title: 'Store Builder — HUSTLE HUB',
    environment: 'reseller',
    description: 'Configure branded storefront layout and domain',
    robots: 'noindex, nofollow',
  },
  '/marketplace': {
    path: '/marketplace',
    title: 'Product Marketplace — HUSTLE HUB',
    environment: 'reseller',
    description: 'Browse legitimate digital products and authorised services',
    robots: 'noindex, nofollow',
  },
  '/orders': {
    path: '/orders',
    title: 'Storefront Checkout & Orders — HUSTLE HUB',
    environment: 'reseller',
    description: 'Place sandbox orders, confirm payments, track fulfilment, and request refunds',
    robots: 'noindex, nofollow',
  },
  '/admin': {
    path: '/admin',
    title: 'Super Admin Console — HUSTLE HUB',
    environment: 'admin',
    description: 'Platform governance and multi-tenant oversight',
    robots: 'noindex, nofollow',
  },
  '/admin/users': {
    path: '/admin/users',
    title: 'User Directory — Super Admin — HUSTLE HUB',
    environment: 'admin',
    description: 'Read-only platform user directory and account inspection',
    robots: 'noindex, nofollow',
  },
  '/admin/subscriptions': {
    path: '/admin/subscriptions',
    title: 'Subscriptions — Super Admin — HUSTLE HUB',
    environment: 'admin',
    description: 'Read-only subscription roster, sandbox payment history, and promo tracking',
    robots: 'noindex, nofollow',
  },
  '/admin/suppliers': {
    path: '/admin/suppliers',
    title: 'Suppliers — Super Admin — HUSTLE HUB',
    environment: 'admin',
    description: 'Supplier directory, approval moderation, suspension cascades, and activity history',
    robots: 'noindex, nofollow',
  },
  '/admin/products': {
    path: '/admin/products',
    title: 'Products — Super Admin — HUSTLE HUB',
    environment: 'admin',
    description: 'Catalog moderation, deferred category enforcement, and virtual number offerings review',
    robots: 'noindex, nofollow',
  },
  '/admin/finance': {
    path: '/admin/finance',
    title: 'Financial Overview — Super Admin — HUSTLE HUB',
    environment: 'admin',
    description: 'Read-only platform revenue, recorded fees, order volume, and sandbox withdrawal overview',
    robots: 'noindex, nofollow',
  },
  '/admin/transactions': {
    path: '/admin/transactions',
    title: 'Transactions — Super Admin — HUSTLE HUB',
    environment: 'admin',
    description: 'Read-only transaction directory with stored fee snapshots and linked ledger records',
    robots: 'noindex, nofollow',
  },
  '/admin/wallets': {
    path: '/admin/wallets',
    title: 'Wallets — Super Admin — HUSTLE HUB',
    environment: 'admin',
    description: 'Read-only reseller wallet balances derived from immutable double-entry ledger records',
    robots: 'noindex, nofollow',
  },
  '/admin/withdrawals': {
    path: '/admin/withdrawals',
    title: 'Withdrawals — Super Admin — HUSTLE HUB',
    environment: 'admin',
    description: 'Read-only withdrawal requests directory with masked payout details and ledger links',
    robots: 'noindex, nofollow',
  },
  '/admin/support': {
    path: '/admin/support',
    title: 'Customer Support — Super Admin — HUSTLE HUB',
    environment: 'admin',
    description: 'Support workflow overview, email intake summary, schema gap disclosure, and related queues',
    robots: 'noindex, nofollow',
  },
};

export const PUBLIC_INDEXABLE_ROUTES: readonly AppRoutePath[] = (
  Object.values(APP_ROUTES) as RouteDefinition[]
)
  .filter((route) => route.robots === 'index, follow')
  .map((route) => route.path);

export const NON_INDEXABLE_ROUTES: readonly AppRoutePath[] = (
  Object.values(APP_ROUTES) as RouteDefinition[]
)
  .filter((route) => route.robots !== 'index, follow')
  .map((route) => route.path);

// Future public merchant storefront or SEO route prefixes can be registered here
// (e.g. /^\/store\/[a-z0-9]+(?:-[a-z0-9]+)*$/) without weakening 404 detection.
const FUTURE_PUBLIC_ROUTE_PATTERNS: readonly RegExp[] = [];

export function normalizePathname(rawPathname: string): string {
  if (!rawPathname) {
    return '/';
  }
  const withoutQuery = rawPathname.split('?')[0].split('#')[0];
  const trimmed = withoutQuery.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

export function matchAppRoute(pathname: string): RouteDefinition | null {
  const normalized = normalizePathname(pathname);
  if (normalized in APP_ROUTES) {
    return APP_ROUTES[normalized as AppRoutePath];
  }
  return null;
}

export function isKnownRoutePath(pathname: string): boolean {
  if (matchAppRoute(pathname) !== null) {
    return true;
  }
  const normalized = normalizePathname(pathname);
  return FUTURE_PUBLIC_ROUTE_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function isRouteActive(currentPathname: string, targetPath: string): boolean {
  return normalizePathname(currentPathname) === normalizePathname(targetPath);
}
