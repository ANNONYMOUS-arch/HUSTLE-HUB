import React from 'react';
import { MarketingHeader } from '../components/layout/MarketingHeader';
import { MarketingFooter } from '../components/layout/MarketingFooter';
import { HeroDemoShowcase } from '../components/landing/HeroDemoShowcase';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { YouDoWeDoSection } from '../components/landing/YouDoWeDoSection';
import { CustomerNeedsSection } from '../components/landing/CustomerNeedsSection';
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
        {/* 2–3. Hero section with connected Storefront and Reseller Dashboard demonstration */}
        <HeroDemoShowcase />

        {/* One-line explanation strip */}
        <section
          aria-label="In one line explanation"
          className="bg-[#0D0F12] text-white py-10 border-b border-white/10"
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

        {/* 6. What Your Customers Want */}
        <CustomerNeedsSection />

        {/* 7. The Supplier Marketplace */}
        <SupplierMarketplaceSection />

        {/* 8. Product Catalogue */}
        <ProductCatalogueSection />

        {/* 8. Storefront Preview */}
        <StorefrontPreviewSection />

        {/* 9. Starter vs Pro Pricing */}
        <PricingPreviewSection />

        {/* 10. Smart Profit Engine */}
        <SmartProfitShowcase />

        {/* 11–12. FAQ + Final CTA */}
        <FaqSection />
      </main>

      {/* Footer */}
      <MarketingFooter />
    </div>
  );
}
