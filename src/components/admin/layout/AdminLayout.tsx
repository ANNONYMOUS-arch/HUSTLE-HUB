import React, { useState } from 'react';
import { Menu } from 'lucide-react';
import { useAuth } from '../../../lib/AuthContext';
import { useRouter } from '../../../lib/RouterContext';
import { AdminSidebar, findAdminNavItem, type AdminSectionId } from '../navigation';

export interface AdminLayoutProps {
  activeSection: AdminSectionId;
  onSelectSection?: (section: AdminSectionId) => void;
  adminAuthority?: 'admin_marker' | 'bootstrap_email' | 'none';
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export const ADMIN_SCROLL_ANCHOR_STORAGE_KEY = 'hh_admin_scroll_anchor';

export function AdminLayout({
  activeSection,
  onSelectSection,
  adminAuthority = 'none',
  headerAction,
  children,
}: AdminLayoutProps) {
  const { pathname, navigate } = useRouter();
  const { firebaseUser, userProfile, signOutUser } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentItem = findAdminNavItem(activeSection);
  const adminEmail = userProfile?.email || firebaseUser?.email || '';

  const handleSelectSection = (section: AdminSectionId) => {
    const item = findAdminNavItem(section);
    if (item.route && item.route !== '/admin') {
      navigate(item.route);
      return;
    }
    if (item.route === '/admin' && pathname !== '/admin') {
      if (item.anchorId) {
        try {
          window.sessionStorage.setItem(ADMIN_SCROLL_ANCHOR_STORAGE_KEY, item.anchorId);
        } catch {
          // ignore storage errors
        }
      }
      navigate('/admin');
      return;
    }
    if (onSelectSection) {
      onSelectSection(section);
      return;
    }
    navigate('/admin');
  };

  const handleSignOut = () => {
    void signOutUser().then(() => {
      navigate('/login');
    });
  };

  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#0D0F12]">
      <AdminSidebar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        onNavigateReseller={() => navigate('/dashboard')}
        onSignOut={handleSignOut}
        adminEmail={adminEmail}
        adminAuthority={adminAuthority}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-[248px] flex flex-col min-h-screen">
        {/* Compact top operations bar */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-[#E5E5E0] px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open admin navigation"
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 -ml-2 rounded-lg text-[#0D0F12] hover:bg-[#F8F8F6] transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#525866] whitespace-nowrap shrink-0">Admin</span>
              <span className="text-[#525866]/60" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#0D0F12] truncate whitespace-nowrap">
                {currentItem.breadcrumbLabel}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="sm:hidden inline-flex items-center px-2 py-0.5 rounded bg-[#FEF9C3] border border-[#FDE047] text-[10px] font-semibold tracking-wide text-[#0D0F12] whitespace-nowrap">
              SANDBOX
            </span>
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded bg-[#FEF9C3] border border-[#FDE047] text-[11px] font-semibold tracking-wide text-[#0D0F12] whitespace-nowrap">
              SANDBOX ENVIRONMENT
            </span>
            {headerAction}
          </div>
        </header>

        {/* Main workspace content */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
