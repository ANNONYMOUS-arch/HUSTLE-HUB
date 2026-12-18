import React from 'react';
import { Logo } from '../../design-system';
import { Link } from '../../lib/RouterContext';

export function MarketingFooter() {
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
                <Link to="/#pricing" className="hover:text-white transition-colors">
                  Pricing
                </Link>
              </li>
              <li>
                <Link to="/#smart-profit-engine" className="hover:text-white transition-colors">
                  Smart Profit Engine
                </Link>
              </li>
              <li>
                <Link to="/#faq" className="hover:text-white transition-colors">
                  FAQ
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h4 className="text-sm font-semibold text-white font-heading">Environments</h4>
            <ul className="space-y-2.5 text-sm text-[#A1A7B3]">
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
                <Link to="/admin" className="hover:text-white transition-colors">
                  Super Admin Console
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h4 className="text-sm font-semibold text-white font-heading">Account</h4>
            <ul className="space-y-2.5 text-sm text-[#A1A7B3]">
              <li>
                <Link to="/login" className="hover:text-white transition-colors">
                  Log in
                </Link>
              </li>
              <li>
                <Link to="/signup" className="hover:text-white transition-colors">
                  Open Your Store
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#A1A7B3]">
          <p>© {new Date().getFullYear()} HUSTLE HUB. Your Hustle. Your Business.</p>
          <p>Milestone 1.3 foundation preview — demonstration metrics and non-operational checkout only.</p>
        </div>
      </div>
    </footer>
  );
}
