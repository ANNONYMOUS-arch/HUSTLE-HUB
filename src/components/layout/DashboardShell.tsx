import React, { useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Calculator,
  ChevronDown,
  CreditCard,
  ExternalLink,
  Gift,
  Landmark,
  LayoutDashboard,
  Link2,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Receipt,
  Settings,
  Shield,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { Badge, Logo } from '../../design-system';
import { useAuth } from '../../lib/AuthContext';
import { Link, useRouter } from '../../lib/RouterContext';

export type DashboardSectionId =
  | 'overview'
  | 'my-store'
  | 'products'
  | 'orders'
  | 'money'
  | 'transactions'
  | 'withdrawals'
  | 'customers'
  | 'marketing'
  | 'tracking-links'
  | 'referrals'
  | 'store-notice'
  | 'wallet'
  | 'analytics'
  | 'smart-profit-engine'
  | 'settings';

export interface DashboardShellProps {
  pageTitle: string;
  breadcrumb: string;
  activeSection?: DashboardSectionId;
  onSelectSection?: (section: DashboardSectionId) => void;
  environmentMode?: 'reseller' | 'admin';
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

const RESELLER_NAV_GROUPS: Array<{
  groupLabel: string;
  items: Array<{
    id: DashboardSectionId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}> = [
  {
    groupLabel: 'Reseller Workspace',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'my-store', label: 'My Store', icon: Store },
      { id: 'products', label: 'Products', icon: Package },
      { id: 'orders', label: 'Orders', icon: ShoppingCart },
    ],
  },
  {
    groupLabel: 'Finance & Ledger (Sandbox)',
    items: [
      { id: 'money', label: 'Money', icon: Wallet },
      { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
      { id: 'withdrawals', label: 'Withdrawals', icon: Landmark },
    ],
  },
  {
    groupLabel: 'Customers & Growth',
    items: [
      { id: 'customers', label: 'Customers', icon: Users },
      { id: 'marketing', label: 'Marketing', icon: Megaphone },
      { id: 'tracking-links', label: 'Tracking Links', icon: Link2 },
      { id: 'referrals', label: 'Referrals', icon: Gift },
      { id: 'store-notice', label: 'Store Notice', icon: Receipt },
    ],
  },
  {
    groupLabel: 'Tools & Settings',
    items: [
      { id: 'analytics', label: 'Analytics', icon: BarChart3 },
      { id: 'smart-profit-engine', label: 'Smart Profit Engine', icon: Calculator },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function DashboardShell({
  pageTitle,
  breadcrumb,
  activeSection = 'overview',
  onSelectSection,
  environmentMode = 'reseller',
  headerAction,
  children,
}: DashboardShellProps) {
  const { pathname, navigate } = useRouter();
  const { firebaseUser, userProfile, storeDraft, subscriptionEntitlements, signOutUser, isAdminUser } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [dismissedRead, setDismissedRead] = useState(false);

  const notifications = [
    {
      id: 'sandbox-env',
      title: 'Sandbox Ledger & Payments Active',
      detail: 'All orders, analytics, and kobo settlements run in Paystack sandbox mode with tenant isolation.',
      timeLabel: 'System',
      unread: !dismissedRead,
    },
    ...(subscriptionEntitlements?.effectiveStatus === 'active'
      ? [
          {
            id: 'sub-active',
            title: `${subscriptionEntitlements.planId === 'pro' ? 'Pro' : 'Starter'} Sandbox Subscription Active`,
            detail: subscriptionEntitlements.canAccessSmartProfitEngine
              ? 'Smart Profit Engine, CODM Top-Ups, and full CSV exports unlocked.'
              : 'Starter analytics & P&L CSV export active. Upgrade to Pro anytime for Smart Profit Engine.',
            timeLabel: 'Plan',
            unread: false,
          },
        ]
      : [
          {
            id: 'sub-inactive',
            title: 'Storefront is a Private Draft',
            detail: `Activate a sandbox plan to publish ${(storeDraft?.storeSlug || 'your-store')}.hustlehub.app.`,
            timeLabel: 'Action',
            unread: !dismissedRead,
          },
        ]),
  ];

  const unreadCount = notifications.filter((n) => n.unread).length;
  const displayName =
    userProfile?.fullName ||
    firebaseUser?.displayName ||
    firebaseUser?.email?.split('@')[0] ||
    'Reseller';
  const displayEmail = userProfile?.email || firebaseUser?.email || '';
  const displayInitials =
    displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'HH';

  const handleSignOut = async () => {
    setProfileMenuOpen(false);
    await signOutUser();
    navigate('/login');
  };

  const handleSectionClick = (sectionId: DashboardSectionId) => {
    setMobileOpen(false);
    if (onSelectSection && pathname === '/dashboard') {
      onSelectSection(sectionId);
      return;
    }
    navigate(`/dashboard?section=${sectionId}`);
  };

  const handleMarkAllRead = () => {
    setDismissedRead(true);
  };

  const renderSidebarContent = () => (
    <div className="h-full flex flex-col bg-white border-r border-[#E5E5E0]">
      {/* Brand header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#E5E5E0] shrink-0">
        <Link to="/" aria-label="HUSTLE HUB marketing home" className="focus-visible:outline-2 focus-visible:outline-[#0D0F12] rounded-sm">
          <Logo />
        </Link>
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-full text-[#525866] hover:bg-[#F8F8F6] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Main Nav */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {RESELLER_NAV_GROUPS.map((group) => (
          <div key={group.groupLabel}>
            <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#525866]">
              {group.groupLabel}
            </p>
            <nav aria-label={group.groupLabel} className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === '/dashboard' &&
                  (activeSection === item.id ||
                    (item.id === 'money' && activeSection === 'wallet'));
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSectionClick(item.id)}
                    className={[
                      'w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-[10px] transition-colors cursor-pointer text-left',
                      'focus-visible:outline-2 focus-visible:outline-[#0D0F12]',
                      isActive
                        ? 'bg-[#0D0F12] text-white'
                        : 'text-[#525866] hover:bg-[#F8F8F6] hover:text-[#0D0F12]',
                    ].join(' ')}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#FDE047]' : 'text-[#525866]'}`}
                    />
                    <span className="truncate flex-1">{item.label}</span>
                    {item.id === 'smart-profit-engine' && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isActive
                            ? 'bg-[#FDE047] text-[#0D0F12]'
                            : 'bg-[#FEF08A] text-[#0D0F12]'
                        }`}
                      >
                        Pro
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        ))}

        {/* Dedicated Environment Routes */}
        <div className="pt-4 border-t border-[#E5E5E0]">
          <p className="px-3 mb-2 text-xs font-semibold text-[#525866]">
            Platform Environments
          </p>
          <nav aria-label="Environment routes" className="space-y-1">
            <Link
              to="/onboarding"
              onClick={() => setMobileOpen(false)}
              className={[
                'flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-[10px] transition-colors',
                pathname === '/onboarding'
                  ? 'bg-[#0D0F12] text-white'
                  : 'text-[#525866] hover:bg-[#F8F8F6] hover:text-[#0D0F12]',
              ].join(' ')}
            >
              <Sparkles
                className={`w-4 h-4 shrink-0 ${
                  pathname === '/onboarding' ? 'text-[#FDE047]' : 'text-[#525866]'
                }`}
              />
              <span className="truncate">Store Setup Wizard</span>
            </Link>
            <Link
              to="/store-builder"
              onClick={() => setMobileOpen(false)}
              className={[
                'flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-[10px] transition-colors',
                pathname === '/store-builder'
                  ? 'bg-[#0D0F12] text-white'
                  : 'text-[#525866] hover:bg-[#F8F8F6] hover:text-[#0D0F12]',
              ].join(' ')}
            >
              <Store
                className={`w-4 h-4 shrink-0 ${
                  pathname === '/store-builder' ? 'text-[#FDE047]' : 'text-[#525866]'
                }`}
              />
              <span className="truncate">Store Builder</span>
            </Link>
            <Link
              to="/marketplace"
              onClick={() => setMobileOpen(false)}
              className={[
                'flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-[10px] transition-colors',
                pathname === '/marketplace'
                  ? 'bg-[#0D0F12] text-white'
                  : 'text-[#525866] hover:bg-[#F8F8F6] hover:text-[#0D0F12]',
              ].join(' ')}
            >
              <ShoppingBag
                className={`w-4 h-4 shrink-0 ${
                  pathname === '/marketplace' ? 'text-[#FDE047]' : 'text-[#525866]'
                }`}
              />
              <span className="truncate">Marketplace</span>
            </Link>
            <Link
              to="/orders"
              onClick={() => setMobileOpen(false)}
              className={[
                'flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-[10px] transition-colors',
                pathname === '/orders'
                  ? 'bg-[#0D0F12] text-white'
                  : 'text-[#525866] hover:bg-[#F8F8F6] hover:text-[#0D0F12]',
              ].join(' ')}
            >
              <ShoppingCart
                className={`w-4 h-4 shrink-0 ${
                  pathname === '/orders' ? 'text-[#FDE047]' : 'text-[#525866]'
                }`}
              />
              <span className="truncate">Customer Checkout</span>
            </Link>
            <Link
              to="/checkout"
              onClick={() => setMobileOpen(false)}
              className={[
                'flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-[10px] transition-colors',
                pathname === '/checkout'
                  ? 'bg-[#0D0F12] text-white'
                  : 'text-[#525866] hover:bg-[#F8F8F6] hover:text-[#0D0F12]',
              ].join(' ')}
            >
              <CreditCard
                className={`w-4 h-4 shrink-0 ${
                  pathname === '/checkout' ? 'text-[#FDE047]' : 'text-[#525866]'
                }`}
              />
              <span className="truncate">Billing &amp; Checkout</span>
            </Link>
            {isAdminUser && (
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className={[
                  'flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-[10px] transition-colors',
                  pathname === '/admin'
                    ? 'bg-[#0D0F12] text-white'
                    : 'text-[#525866] hover:bg-[#F8F8F6] hover:text-[#0D0F12]',
                ].join(' ')}
              >
                <Shield
                  className={`w-4 h-4 shrink-0 ${
                    pathname === '/admin' ? 'text-[#FDE047]' : 'text-[#525866]'
                  }`}
                />
                <span className="truncate">Super Admin</span>
              </Link>
            )}
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium rounded-[10px] text-[#525866] hover:bg-[#F8F8F6] hover:text-[#0D0F12] transition-colors"
            >
              <span>Public Website</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#525866]" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </div>

      {/* Profile Section in Sidebar Footer */}
      <div className="p-4 border-t border-[#E5E5E0] bg-[#F8F8F6]">
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="w-9 h-9 rounded-[10px] bg-[#0D0F12] text-[#FDE047] flex items-center justify-center text-xs font-bold font-heading shrink-0"
          >
            {displayInitials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[#0D0F12] truncate">
              {displayName}
            </p>
            <p className="text-xs text-[#525866] truncate">
              {environmentMode === 'admin' ? 'Platform Admin' : displayEmail || 'Reseller Account'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#0D0F12] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0D0F12]/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-xs border-b border-[#E5E5E0] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              aria-label="Open workspace navigation"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-[10px] border border-[#E5E5E0] text-[#0D0F12] hover:bg-[#F8F8F6] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-[#525866] truncate">{breadcrumb}</p>
              <h1 className="font-heading text-base sm:text-lg font-bold text-[#0D0F12] truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="hidden md:block">
              <Badge tone="yellow">Sandbox Mode</Badge>
            </div>

            {headerAction && <div className="hidden sm:block">{headerAction}</div>}

            {/* Notification Bell + Popover */}
            <div className="relative">
              <button
                type="button"
                aria-label={`Notifications (${unreadCount} unread)`}
                aria-expanded={notificationsOpen}
                onClick={() => {
                  setNotificationsOpen((prev) => !prev);
                  setProfileMenuOpen(false);
                }}
                className="relative inline-flex items-center justify-center w-10 h-10 rounded-full border border-[#E5E5E0] bg-white text-[#525866] hover:text-[#0D0F12] hover:bg-[#F8F8F6] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0D0F12]"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FDE047] text-[#0D0F12] border border-[#0D0F12]/15 text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div
                  role="region"
                  aria-label="Workspace notifications"
                  className="absolute right-0 mt-2 w-80 bg-white rounded-[16px] border border-[#E5E5E0] shadow-[0_12px_30px_-8px_rgba(13,15,18,0.12)] z-50 overflow-hidden"
                >
                  <div className="px-4 py-3 border-b border-[#E5E5E0] flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#0D0F12] font-heading">
                      Notifications
                    </span>
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-xs font-semibold text-[#0D0F12] hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="divide-y divide-[#E5E5E0] max-h-72 overflow-y-auto">
                    {notifications.map((item) => (
                      <div
                        key={item.id}
                        className={`px-4 py-3 space-y-1 ${item.unread ? 'bg-[#FEFCE8]/60' : 'bg-white'}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-[#0D0F12]">{item.title}</p>
                          <span className="text-[11px] text-[#525866] shrink-0">{item.timeLabel}</span>
                        </div>
                        <p className="text-xs text-[#525866] leading-relaxed">{item.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-label="Account menu"
                aria-expanded={profileMenuOpen}
                onClick={() => {
                  setProfileMenuOpen((prev) => !prev);
                  setNotificationsOpen(false);
                }}
                className="inline-flex items-center gap-2 h-10 px-2.5 rounded-full border border-[#E5E5E0] bg-white text-sm font-medium text-[#0D0F12] hover:bg-[#F8F8F6] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0D0F12]"
              >
                <span className="w-6 h-6 rounded-full bg-[#0D0F12] text-[#FDE047] text-xs font-bold flex items-center justify-center">
                  {displayInitials}
                </span>
                <span className="hidden md:inline max-w-[120px] truncate">
                  {displayName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#525866]" />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 bg-white rounded-[16px] border border-[#E5E5E0] shadow-[0_12px_30px_-8px_rgba(13,15,18,0.12)] z-50 py-1.5"
                >
                  <div className="px-4 py-2.5 border-b border-[#E5E5E0]">
                    <p className="text-xs font-semibold text-[#0D0F12]">
                      {displayName}
                    </p>
                    <p className="text-xs text-[#525866] truncate">
                      {displayEmail}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate('/onboarding');
                    }}
                    className="w-full px-4 py-2 text-left text-sm text-[#0D0F12] hover:bg-[#F8F8F6] flex items-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-[#525866]" />
                    <span>Store Setup Wizard</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      handleSectionClick('settings');
                    }}
                    className="w-full px-4 py-2 text-left text-sm text-[#0D0F12] hover:bg-[#F8F8F6] flex items-center gap-2 cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-[#525866]" />
                    <span>Workspace Settings</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleSignOut()}
                    className="w-full px-4 py-2 text-left text-sm text-[#DC2626] hover:bg-[#FEF2F2] flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
