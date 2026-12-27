import React from 'react';
import { Logo } from '../../design-system';
import { useAuth } from '../../lib/AuthContext';
import { Link } from '../../lib/RouterContext';

export function MarketingFooter() {
  const { authReady, firebaseUser } = useAuth();
  const isSignedIn = authReady && Boolean(firebaseUser);

  return (
    <footer className="bg-[#0D0F12] text-white border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10">
          <div className="md:col-span-5 space-y-4">
            <Logo inverted />
            <p className="text-sm font-semibold text-[#FDE047]">
              Your Hustle. Your Business.
            </p>
            <p className="text-sm text-[#A1A7B3] leading-relaxed max-w-md">
              Digital commerce infrastructure helping entrepreneurs open branded storefronts,
              access supported digital products, and manage customer orders in one platform.
            </p>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h4 className="text-sm font-semibold text-white font-heading">Platform</h4>
            <ul className="space-y-2.5 text-sm text-[#A1A7B3]">
              <li>
                <Link to="/#how-it-works" className="hover:text-white transition-colors">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/#customer-needs" className="hover:text-white transition-colors">
                  Customer Needs
                </Link>
              </li>
              <li>
                <Link to="/#supplier-marketplace" className="hover:text-white transition-colors">
                  Supplier Marketplace
                </Link>
              </li>
              <li>
                <Link to="/#products" className="hover:text-white transition-colors">
                  Products
                </Link>
              </li>
              <li>
                <Link to="/#storefront-preview" className="hover:text-white transition-colors">
                  Storefront Preview
                </Link>
              </li>
              <li>
                <Link to="/virtual-numbers" className="hover:text-white transition-colors">
                  Virtual Numbers
                </Link>
              </li>
              <li>
                <Link to="/airtime-data" className="hover:text-white transition-colors">
                  Airtime &amp; Data
                </Link>
              </li>
              <li>
                <Link to="/gift-cards" className="hover:text-white transition-colors">
                  Gift Cards
                </Link>
              </li>
              <li>
                <Link to="/gaming" className="hover:text-white transition-colors">
                  Gaming
                </Link>
              </li>
              <li>
                <Link to="/usa-esim" className="hover:text-white transition-colors">
                  USA eSIM
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="hover:text-white transition-colors">
                  Pricing
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-white transition-colors">
                  About
                </Link>
              </li>
              <li>
                <Link to="/#smart-profit-engine" className="hover:text-white transition-colors">
                  Smart Profit Engine
                </Link>
              </li>
              <li>
                <Link to="/help" className="hover:text-white transition-colors">
                  Help Centre
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h4 className="text-sm font-semibold text-white font-heading">
              {isSignedIn ? 'Workspace' : 'Explore'}
            </h4>
            <ul className="space-y-2.5 text-sm text-[#A1A7B3]">
              {isSignedIn ? (
                <>
                  <li>
                    <Link to="/dashboard" className="hover:text-white transition-colors">
                      Reseller Dashboard
                    </Link>
                  </li>
                  <li>
                    <Link to="/store-builder" className="hover:text-white transition-colors">
                      Store Builder
                    </Link>
                  </li>
                  <li>
                    <Link to="/marketplace" className="hover:text-white transition-colors">
                      Product Marketplace
                    </Link>
                  </li>
                  <li>
                    <Link to="/orders" className="hover:text-white transition-colors">
                      Orders
                    </Link>
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <Link to="/#storefront-preview" className="hover:text-white transition-colors">
                      Storefront Preview
                    </Link>
                  </li>
                  <li>
                    <Link to="/#products" className="hover:text-white transition-colors">
                      Products
                    </Link>
                  </li>
                  <li>
                    <Link to="/pricing" className="hover:text-white transition-colors">
                      Pricing Plans
                    </Link>
                  </li>
                  <li>
                    <Link to="/about" className="hover:text-white transition-colors">
                      About HUSTLE HUB
                    </Link>
                  </li>
                  <li>
                    <Link to="/help" className="hover:text-white transition-colors">
                      Help Centre
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h4 className="text-sm font-semibold text-white font-heading">Legal &amp; Contact</h4>
            <ul className="space-y-2.5 text-sm text-[#A1A7B3]">
              <li>
                <Link to="/terms" className="hover:text-white transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/refund-policy" className="hover:text-white transition-colors">
                  Refund Policy
                </Link>
              </li>
              <li>
                <Link to="/acceptable-use" className="hover:text-white transition-colors">
                  Acceptable Use
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition-colors">
                  Contact
                </Link>
              </li>
            </ul>
            <h4 className="text-sm font-semibold text-white font-heading pt-4">Account</h4>
            <ul className="space-y-2.5 text-sm text-[#A1A7B3]">
              <li>
                <Link to="/login" rel="nofollow" className="hover:text-white transition-colors">
                  Log in
                </Link>
              </li>
              <li>
                <Link to="/signup" rel="nofollow" className="hover:text-white transition-colors">
                  Open Your Store
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#A1A7B3]">
          <p>© {new Date().getFullYear()} HUSTLE HUB. Your Hustle. Your Business.</p>
          <p>Sandbox preview — demonstration metrics, simulated payments, and illustrative supplier listings. Live payments and verified supplier fulfilment are not yet active.</p>
        </div>
      </div>
    </footer>
  );
}
