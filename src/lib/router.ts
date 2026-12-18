export type AppRoutePath =
  | '/'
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
  | '/admin';

export interface RouteDefinition {
  path: AppRoutePath;
  title: string;
  environment: 'marketing' | 'auth' | 'reseller' | 'admin';
  description: string;
}

export const APP_ROUTES: Record<AppRoutePath, RouteDefinition> = {
  '/': {
    path: '/',
    title: 'HUSTLE HUB — Digital Commerce SaaS Platform',
    environment: 'marketing',
    description: 'Public marketing website',
  },
  '/login': {
    path: '/login',
    title: 'Sign In — HUSTLE HUB',
    environment: 'auth',
    description: 'Sign in to your reseller or admin workspace',
  },
  '/signup': {
    path: '/signup',
    title: 'Create Account — HUSTLE HUB',
    environment: 'auth',
    description: 'Register a new entrepreneur workspace',
  },
  '/verify-email': {
    path: '/verify-email',
    title: 'Verify Your Email — HUSTLE HUB',
    environment: 'auth',
    description: 'Confirm your email address before launching store setup',
  },
  '/forgot-password': {
    path: '/forgot-password',
    title: 'Reset Password — HUSTLE HUB',
    environment: 'auth',
    description: 'Request a password recovery link',
  },
  '/reset-password': {
    path: '/reset-password',
    title: 'Choose New Password — HUSTLE HUB',
    environment: 'auth',
    description: 'Set a new password for your HUSTLE HUB account',
  },
  '/onboarding': {
    path: '/onboarding',
    title: 'Store Setup Wizard — HUSTLE HUB',
    environment: 'reseller',
    description: 'Create, customise, price, and privately preview your digital store',
  },
  '/checkout': {
    path: '/checkout',
    title: 'Subscription Checkout (Sandbox) — HUSTLE HUB',
    environment: 'reseller',
    description: 'Sandbox subscription checkout and server-side payment verification',
  },
  '/dashboard': {
    path: '/dashboard',
    title: 'Reseller Dashboard — HUSTLE HUB',
    environment: 'reseller',
    description: 'Reseller operations and storefront overview',
  },
  '/store-builder': {
    path: '/store-builder',
    title: 'Store Builder — HUSTLE HUB',
    environment: 'reseller',
    description: 'Configure branded storefront layout and domain',
  },
  '/marketplace': {
    path: '/marketplace',
    title: 'Product Marketplace — HUSTLE HUB',
    environment: 'reseller',
    description: 'Browse legitimate digital products and authorised services',
  },
  '/orders': {
    path: '/orders',
    title: 'Storefront Checkout & Orders — HUSTLE HUB',
    environment: 'reseller',
    description: 'Place sandbox orders, confirm payments, track fulfilment, and request refunds',
  },
  '/admin': {
    path: '/admin',
    title: 'Super Admin Console — HUSTLE HUB',
    environment: 'admin',
    description: 'Platform governance and multi-tenant oversight',
  },
};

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

export function isRouteActive(currentPathname: string, targetPath: string): boolean {
  return normalizePathname(currentPathname) === normalizePathname(targetPath);
}
