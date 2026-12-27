import React, { useState } from 'react';
import { ArrowDown, ArrowRight, Check, Lock, ShoppingBag, TrendingUp } from 'lucide-react';
import { HERO_DASHBOARD_DEMO_STATS, HERO_DEMO_PRODUCTS } from '../../data/landingContent';
import { useRouter } from '../../lib/RouterContext';

function formatNaira(amount: number): string {
  return `₦${amount.toLocaleString('en-NG')}`;
}

export function HeroDemoShowcase() {
  const { navigate } = useRouter();
  const [selectedProductId, setSelectedProductId] = useState<string>(HERO_DEMO_PRODUCTS[1].id);

  const selectedProduct =
    HERO_DEMO_PRODUCTS.find((item) => item.id === selectedProductId) ?? HERO_DEMO_PRODUCTS[0];

  const scrollToHowItWorks = () => {
    const el = document.getElementById('how-it-works');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate('/#how-it-works');
    }
  };

  return (
    <section className="relative overflow-hidden bg-[linear-gradient(135deg,#102A56_0%,#1D4ED8_55%,#2563EB_100%)] text-white border-b border-white/10">
      {/* Subtle ambient lighting complementing the deep-blue gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[min(920px,100vw)] h-[360px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(147,197,253,0.22),transparent_68%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-[-6%] w-[420px] h-[320px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(253,224,71,0.10),transparent_70%)]"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-16 lg:pb-20">
        {/* Centered Commercial Hero Header */}
        <div className="max-w-3xl mx-auto text-center space-y-6">
          <h1 className="font-heading text-[2.25rem] sm:text-5xl lg:text-[3.5rem] font-extrabold text-white leading-[1.15] tracking-tight">
            <span>Start your own digital shop.</span>{' '}
            <span className="inline-block bg-[#FDE047] text-[#0D0F12] px-3.5 py-1 rounded-[12px] mt-2 leading-[1.12]">
              We stock what you sell.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-blue-50/90 leading-relaxed max-w-2xl mx-auto">
            Create your own digital store, choose the products you want to sell, set your selling
            prices and build your business with HUSTLE HUB.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-1">
            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FDE047] text-[#0D0F12] hover:bg-[#FACC15] px-7 py-3.5 text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE047]"
            >
              <span>Open Your Store</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={scrollToHowItWorks}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/90 hover:text-[#FDE047] transition-colors py-2 px-3 cursor-pointer"
            >
              <span>Explore how it works</span>
              <ArrowDown className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Connected Product Demonstration: Customer Storefront <-> Reseller Dashboard */}
        <div className="mt-14 lg:mt-16">
          <div className="flex items-center justify-center mb-5">
            <span className="text-xs font-medium text-blue-100 text-center">
              Interactive product demonstration · Select a storefront item below to preview the connected order &amp; profit flow (demonstration data only)
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-4 items-center">
            {/* LEFT — CUSTOMER STOREFRONT (Mobile Store UI) */}
            <div className="lg:col-span-5">
              <div className="max-w-md mx-auto bg-white text-[#0D0F12] rounded-[20px] border border-white/25 shadow-[0_24px_60px_-20px_rgba(16,42,86,0.5)] overflow-hidden">
                {/* Mobile Storefront Chrome */}
                <div className="px-5 py-3.5 bg-[#0D0F12] text-white flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#FDE047] truncate">
                      Kemi Digital Store
                    </p>
                    <p className="text-[11px] text-[#A1A7B3] font-mono truncate">
                      kemi.hustlehub.app · Storefront Preview
                    </p>
                  </div>
                  <span className="text-[11px] font-medium text-[#D1D5DB] whitespace-nowrap shrink-0">
                    Customer View
                  </span>
                </div>

                {/* Storefront Product Selection */}
                <div className="p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#0D0F12]">
                      Digital Products (Demo)
                    </span>
                    <span className="text-[11px] text-[#525866]">Tap item to preview</span>
                  </div>

                  <div className="divide-y divide-[#E5E5E0] border-y border-[#E5E5E0]">
                    {HERO_DEMO_PRODUCTS.map((product) => {
                      const isSelected = product.id === selectedProduct.id;
                      return (
                        <button
                          key={product.id}
                          type="button"
                          onClick={() => setSelectedProductId(product.id)}
                          aria-pressed={isSelected}
                          className={`w-full py-3 px-2.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                            isSelected ? 'bg-[#FEF9C3]/80' : 'hover:bg-[#F8F8F6]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0D0F12] truncate">
                              {product.name}
                            </p>
                            <p className="text-xs text-[#525866] truncate">
                              {product.category} · {product.delivery}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="font-mono text-sm font-bold text-[#0D0F12] tabular-nums block">
                              {formatNaira(product.retailNaira)}
                            </span>
                            {isSelected && (
                              <span className="text-[11px] font-semibold text-[#0D0F12] inline-flex items-center gap-1">
                                <Check className="w-3 h-3" aria-hidden="true" /> Selected
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Realistic Checkout Preview */}
                  <div className="rounded-[14px] bg-[#F8F8F6] p-4 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0D0F12] inline-flex items-center gap-1.5">
                        <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                        Checkout Preview
                      </span>
                      <span className="text-[11px] text-[#525866]">Demo only</span>
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[#525866] truncate pr-2">{selectedProduct.name}</span>
                      <span className="font-mono font-bold text-[#0D0F12] tabular-nums shrink-0">
                        {formatNaira(selectedProduct.retailNaira)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#525866]">
                      <span className="truncate">Delivery contact: ada.okafor@example.com</span>
                    </div>

                    <div className="w-full rounded-full bg-[#0D0F12] text-white py-2.5 px-4 text-xs font-semibold flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-[#FDE047]" aria-hidden="true" />
                        Sample Order Checkout
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatNaira(selectedProduct.retailNaira)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* VISUAL CONNECTOR */}
            <div className="lg:col-span-2 flex flex-col items-center justify-center py-1 lg:py-0">
              <div className="flex lg:flex-col items-center gap-2.5 text-center">
                <span className="hidden lg:block w-8 h-[1.5px] bg-white/25" aria-hidden="true" />
                <div className="rounded-full bg-[#FDE047] text-[#0D0F12] px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 shadow-sm whitespace-nowrap">
                  <span>Becomes Order</span>
                  <ArrowRight className="w-3.5 h-3.5 hidden lg:inline" aria-hidden="true" />
                  <ArrowDown className="w-3.5 h-3.5 lg:hidden" aria-hidden="true" />
                </div>
                <span className="text-[11px] font-medium text-blue-100 max-w-[140px] leading-snug">
                  Platform handles supply &amp; tracks your profit
                </span>
              </div>
            </div>

            {/* RIGHT — RESELLER DASHBOARD */}
            <div className="lg:col-span-5">
              <div className="bg-white text-[#0D0F12] rounded-[20px] border border-white/25 shadow-[0_24px_60px_-20px_rgba(16,42,86,0.5)] overflow-hidden">
                {/* Dashboard Header */}
                <div className="px-5 py-4 border-b border-[#E5E5E0] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-heading text-sm font-bold text-[#0D0F12]">
                      Reseller Dashboard
                    </p>
                    <p className="text-xs text-[#525866]">
                      Demonstration Data · Non-operational preview
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-[#525866]">
                    Sample Metrics
                  </span>
                </div>

                <div className="p-5 space-y-5">
                  {/* Revenue & Profit Summary */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-[14px] bg-[#F8F8F6] p-4">
                      <p className="text-xs text-[#525866]">Revenue Summary (Demo)</p>
                      <p className="font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums mt-1">
                        {formatNaira(HERO_DASHBOARD_DEMO_STATS.demoRevenueNaira)}
                      </p>
                      <p className="text-[11px] text-[#525866] mt-1">
                        {HERO_DASHBOARD_DEMO_STATS.demoOrdersCount} sample orders
                      </p>
                    </div>

                    <div className="rounded-[14px] bg-[#0D0F12] text-white p-4">
                      <p className="text-xs text-[#A1A7B3]">Profit Summary (Demo)</p>
                      <p className="font-heading text-2xl font-extrabold text-[#FDE047] tabular-nums mt-1">
                        {formatNaira(HERO_DASHBOARD_DEMO_STATS.demoProfitNaira)}
                      </p>
                      <p className="text-[11px] text-[#D1D5DB] mt-1 inline-flex items-center gap-1">
                        <TrendingUp className="w-3 h-3 text-[#FDE047]" aria-hidden="true" />
                        Illustrative margin
                      </p>
                    </div>
                  </div>

                  {/* Connected Recent Order */}
                  <div className="rounded-[14px] bg-[#FEF9C3]/75 p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#0D0F12]">
                        Recent Order (Linked Preview)
                      </span>
                      <span className="font-mono text-[#525866]">#HH-4092 · Demo</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0D0F12] truncate">
                          {selectedProduct.name}
                        </p>
                        <p className="text-xs text-[#525866] truncate">
                          Wholesale {formatNaira(selectedProduct.wholesaleNaira)} → Retail{' '}
                          {formatNaira(selectedProduct.retailNaira)}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono text-sm font-bold text-[#0D0F12] tabular-nums block">
                          +{formatNaira(selectedProduct.estimatedProfitNaira)}
                        </span>
                        <span className="text-[11px] font-medium text-[#525866]">
                          Demo profit
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Product Sales Breakdown */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0D0F12]">Product Sales (Demo)</span>
                      <span className="text-[#525866]">Sample volume share</span>
                    </div>
                    <div className="space-y-2.5">
                      {HERO_DASHBOARD_DEMO_STATS.productSales.map((row) => (
                        <div key={row.name} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#0D0F12] font-medium">{row.name}</span>
                            <span className="font-mono text-[#525866] tabular-nums">
                              {formatNaira(row.demoSalesNaira)}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[#F1F1EC] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#0D0F12]"
                              style={{ width: `${row.sharePercent}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
