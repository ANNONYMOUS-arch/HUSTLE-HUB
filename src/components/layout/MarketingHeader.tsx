import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Logo } from '../../design-system';
import { useAuth } from '../../lib/AuthContext';
import { Link, useRouter } from '../../lib/RouterContext';

export function MarketingHeader() {
  const { navigate } = useRouter();
  const { authReady, firebaseUser, userProfile } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (to: string) => {
    setMobileMenuOpen(false);
    navigate(to);
  };

  const isSignedIn = authReady && Boolean(firebaseUser);
  const workspaceRoute = !firebaseUser?.emailVerified
    ? '/verify-email'
    : userProfile?.onboardingCompleted
    ? '/dashboard'
    : '/onboarding';
  const workspaceLabel = !firebaseUser?.emailVerified
    ? 'Verify Email'
    : userProfile?.onboardingCompleted
    ? 'Open Workspace'
    : 'Resume Store Setup';

  return (
    <header className="sticky top-0 z-40 bg-[#F8F8F6]/95 backdrop-blur-xs border-b border-[#E5E5E0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Left: HUSTLE HUB logo */}
        <Link
          to="/"
          aria-label="HUSTLE HUB home"
          className="shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0D0F12] rounded-sm"
        >
          <Logo />
        </Link>

        {/* Centre: How It Works, Products, Pricing, About, Help */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 lg:gap-8 text-sm font-medium text-[#525866]"
        >
          <Link
            to="/#how-it-works"
            className="hover:text-[#0D0F12] transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </Link>
          <Link
            to="/#products"
            className="hover:text-[#0D0F12] transition-colors whitespace-nowrap shrink-0"
          >
            Products
          </Link>
          <Link
            to="/pricing"
            className="hover:text-[#0D0F12] transition-colors whitespace-nowrap shrink-0"
          >
            Pricing
          </Link>
          <Link
            to="/about"
            className="hover:text-[#0D0F12] transition-colors whitespace-nowrap shrink-0"
          >
            About
          </Link>
          <Link
            to="/help"
            className="hover:text-[#0D0F12] transition-colors whitespace-nowrap shrink-0"
          >
            Help
          </Link>
        </nav>

        {/* Right: Auth-aware CTAs */}
        <div className="flex items-center gap-5 shrink-0">
          {isSignedIn ? (
            <button
              type="button"
              onClick={() => navigate(workspaceRoute)}
              className="hidden md:inline-flex items-center justify-center rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D0F12]"
            >
              {workspaceLabel}
            </button>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden md:inline-block text-sm font-medium text-[#0D0F12] hover:text-[#525866] transition-colors whitespace-nowrap shrink-0"
              >
                Log in
              </Link>

              <button
                type="button"
                onClick={() => navigate('/signup')}
                className="hidden md:inline-flex items-center justify-center rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D0F12]"
              >
                Open Your Store
              </button>
            </>
          )}

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-full text-[#0D0F12] hover:bg-[#ECECE7] focus-visible:outline-2 focus-visible:outline-[#0D0F12] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Accessible Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E5E5E0] bg-white px-4 py-4 space-y-3 shadow-sm">
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            <button
              type="button"
              onClick={() => handleNavClick('/#how-it-works')}
              className="text-left px-3 py-2.5 text-sm font-medium text-[#0D0F12] rounded-[10px] hover:bg-[#F8F8F6] cursor-pointer"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/#products')}
              className="text-left px-3 py-2.5 text-sm font-medium text-[#0D0F12] rounded-[10px] hover:bg-[#F8F8F6] cursor-pointer"
            >
              Products
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/pricing')}
              className="text-left px-3 py-2.5 text-sm font-medium text-[#0D0F12] rounded-[10px] hover:bg-[#F8F8F6] cursor-pointer"
            >
              Pricing
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/about')}
              className="text-left px-3 py-2.5 text-sm font-medium text-[#0D0F12] rounded-[10px] hover:bg-[#F8F8F6] cursor-pointer"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/help')}
              className="text-left px-3 py-2.5 text-sm font-medium text-[#0D0F12] rounded-[10px] hover:bg-[#F8F8F6] cursor-pointer"
            >
              Help
            </button>
            {!isSignedIn && (
              <button
                type="button"
                onClick={() => handleNavClick('/login')}
                className="text-left px-3 py-2.5 text-sm font-medium text-[#0D0F12] rounded-[10px] hover:bg-[#F8F8F6] cursor-pointer"
              >
                Log in
              </button>
            )}
          </nav>
          <div className="pt-2 border-t border-[#E5E5E0]">
            <button
              type="button"
              onClick={() => handleNavClick(isSignedIn ? workspaceRoute : '/signup')}
              className="w-full inline-flex items-center justify-center rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-5 py-3 text-sm font-semibold transition-colors cursor-pointer"
            >
              {isSignedIn ? workspaceLabel : 'Open Your Store'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
