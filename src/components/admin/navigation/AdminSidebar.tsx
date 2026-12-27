import { ArrowLeft, LogOut, ShieldCheck, X } from 'lucide-react';
import { ADMIN_NAV_GROUPS, type AdminSectionId } from './adminNavConfig';

export interface AdminSidebarProps {
  activeSection: AdminSectionId;
  onSelectSection: (section: AdminSectionId) => void;
  onNavigateReseller: () => void;
  onSignOut: () => void;
  adminEmail?: string;
  adminAuthority?: 'admin_marker' | 'bootstrap_email' | 'none';
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AdminSidebar({
  activeSection,
  onSelectSection,
  onNavigateReseller,
  onSignOut,
  adminEmail,
  adminAuthority = 'none',
  mobileOpen,
  onCloseMobile,
}: AdminSidebarProps) {
  const authorityLabel =
    adminAuthority === 'admin_marker'
      ? 'Verified marker'
      : adminAuthority === 'bootstrap_email'
        ? 'Bootstrap access'
        : 'Protected session';

  const handleSelect = (id: AdminSectionId) => {
    onSelectSection(id);
    onCloseMobile();
  };

  const renderContent = (isMobile: boolean) => (
    <div className="flex flex-col h-full bg-[#0D0F12] text-white select-none">
      {/* Brand header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-[#FDE047] text-[#0D0F12] shrink-0">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="font-heading text-sm font-bold tracking-tight text-white whitespace-nowrap shrink-0">
              HUSTLE HUB
            </span>
          </div>
          <p className="mt-0.5 pl-9 text-[11px] text-white/60 whitespace-nowrap truncate">
            Admin Console · Sandbox
          </p>
        </div>

        {isMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close admin navigation"
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Navigation groups */}
      <nav
        aria-label="Super Admin navigation"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
      >
        {ADMIN_NAV_GROUPS.map((group) => (
          <div key={group.id} className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-medium tracking-wide text-white/45 whitespace-nowrap">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] transition-colors cursor-pointer min-h-[38px] ${
                        isActive
                          ? 'bg-[#FDE047] text-[#0D0F12] font-semibold'
                          : 'text-white/75 hover:text-white hover:bg-white/[0.07] font-medium'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#0D0F12]' : 'text-white/55'}`}
                          aria-hidden="true"
                        />
                        <span className="truncate whitespace-nowrap">{item.label}</span>
                      </span>
                      {item.availability === 'planned' && item.plannedPhase && (
                        <span
                          className={`text-[10px] shrink-0 whitespace-nowrap ${
                            isActive ? 'text-[#0D0F12]/70' : 'text-white/40'
                          }`}
                        >
                          {item.plannedPhase.replace('Phase ', 'P')}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Admin session footer */}
      <div className="p-3 border-t border-white/10 space-y-2 shrink-0">
        <div className="px-3 py-2 rounded-lg bg-white/[0.04]">
          <p className="text-xs font-medium text-white truncate">
            {adminEmail || 'Administrator'}
          </p>
          <p className="mt-0.5 text-[11px] text-white/55 truncate">
            Platform Admin · {authorityLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onNavigateReseller();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-white/75 hover:text-white hover:bg-white/[0.07] transition-colors cursor-pointer min-h-[38px]"
        >
          <ArrowLeft className="w-4 h-4 text-white/55 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap truncate">Reseller Workspace</span>
        </button>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-white/65 hover:text-[#FDE047] hover:bg-white/[0.07] transition-colors cursor-pointer min-h-[38px]"
        >
          <LogOut className="w-4 h-4 text-white/50 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap truncate">Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[248px] lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 border-r border-white/10">
        {renderContent(false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#0D0F12]/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[268px] max-w-[85vw] h-full shadow-xl">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
