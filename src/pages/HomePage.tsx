import React from 'react';
import { MarketingHeader } from '../components/layout/MarketingHeader';
import { MarketingFooter } from '../components/layout/MarketingFooter';
import { HeroDemoShowcase } from '../components/landing/HeroDemoShowcase';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { YouDoWeDoSection } from '../components/landing/YouDoWeDoSection';
import { CustomerNeedsSection } from '../components/landing/CustomerNeedsSection';
import { HowProfitWorksSection } from '../components/landing/HowProfitWorksSection';
import { SupplierMarketplaceSection } from '../components/landing/SupplierMarketplaceSection';
import { ProductCatalogueSection } from '../components/landing/ProductCatalogueSection';
import { StorefrontPreviewSection } from '../components/landing/StorefrontPreviewSection';
import { PricingPreviewSection } from '../components/landing/PricingPreviewSection';
import { SmartProfitShowcase } from '../components/landing/SmartProfitShowcase';
import { FaqSection } from '../components/landing/FaqSection';

export function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F6] text-[#0D0F12]">
      {/* 1. Navigation */}
      <MarketingHeader />

      <main className="flex-1">
        {/* 2–3. Hero section with Dark Graphite gradient and connected Storefront ↔ Dashboard demo */}
        <HeroDemoShowcase />

        {/* One-line explanation strip */}
        <section
          aria-label="In one line explanation"
          className="bg-[#0D0F12] text-white py-10 border-t border-white/10 border-b border-b-white/10"
        >
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center gap-4 md:gap-8">
            <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#FDE047] text-[#0D0F12] text-xs font-extrabold tracking-wider uppercase whitespace-nowrap self-start md:self-center shrink-0">
              IN ONE LINE
            </span>
            <p className="font-heading text-lg sm:text-xl font-semibold text-white leading-snug">
              It works like selling airtime recharge cards. You sell the product, and the platform
              handles the product supply and order process.
            </p>
          </div>
        </section>

        {/* 4. How It Works */}
        <HowItWorksSection />

        {/* 5. You Do vs We Do */}
        <YouDoWeDoSection />

        {/* 6. Products (#products): Customer Needs + Starter vs Pro Category Catalogue (Warm Cream gradient) */}
        <div
          id="products"
          className="scroll-mt-20 bg-[linear-gradient(135deg,#FFFFFF_0%,#FFF7E6_100%)] border-y border-[#F3E5C2]"
        >
          <CustomerNeedsSection />
          <ProductCatalogueSection />
        </div>

        {/* 7. How Resellers Make Profit (Soft Mint gradient + gross margin illustration) */}
        <HowProfitWorksSection />

        {/* 8. The Supplier Marketplace (Soft Lavender gradient) */}
        <SupplierMarketplaceSection />

        {/* 10. Storefront Preview (Soft Blue gradient) */}
        <StorefrontPreviewSection />

        {/* 11. Starter vs Pro Pricing (Warm Yellow gradient) */}
        <PricingPreviewSection />

        {/* 12. Smart Profit Engine */}
        <SmartProfitShowcase />

        {/* 13–14. FAQ + Final CTA (Dark Graphite gradient) */}
        <FaqSection />
      </main>

      {/* Footer */}
      <MarketingFooter />
    </div>
  );
}
