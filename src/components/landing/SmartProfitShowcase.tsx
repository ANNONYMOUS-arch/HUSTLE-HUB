import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Calculator,
  Lightbulb,
  Sparkles,
  Tag,
  TrendingUp,
} from 'lucide-react';
import { SMART_PROFIT_PREVIEW_DATA } from '../../data/landingContent';
import { useRouter } from '../../lib/RouterContext';

export function SmartProfitShowcase() {
  const { navigate } = useRouter();
  const [wholesaleCost, setWholesaleCost] = useState<number>(6100);
  const [sellingPrice, setSellingPrice] = useState<number>(8500);

  const safeCost = Number.isFinite(wholesaleCost) && wholesaleCost >= 0 ? wholesaleCost : 0;
  const safePrice = Number.isFinite(sellingPrice) && sellingPrice >= 0 ? sellingPrice : 0;
  const unitMargin = safePrice - safeCost;
  const marginPercent = safePrice > 0 ? (unitMargin / safePrice) * 100 : 0;

  return (
    <section id="smart-profit-engine" className="scroll-mt-20 py-16 lg:py-24 bg-[#0D0F12] text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Section Heading */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-4">
            <span className="inline-block px-3 py-1 rounded-full bg-[#FDE047] text-[#0D0F12] text-xs font-bold">
              Pro Feature Preview · Smart Profit Engine
            </span>
            <h2 className="font-heading text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold text-white leading-[1.2]">
              Don&apos;t just make sales.{' '}
              <span className="inline-block bg-[#FDE047] text-[#0D0F12] px-2.5 py-0.5 rounded-[8px] mt-1.5 leading-[1.15]">
                Understand your profits.
              </span>
            </h2>
            <p className="text-base text-[#D1D5DB] leading-relaxed">
              Get a clearer picture of your business with tools designed to help you analyse sales,
              understand margins and make smarter pricing decisions.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/dashboard?section=smart-profit-engine')}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-white text-[#0D0F12] hover:bg-[#FDE047] px-6 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto cursor-pointer"
          >
            <span>Open Dashboard Preview</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Explicit Preview Notice */}
        <div className="rounded-[16px] bg-white/[0.06] border border-white/15 px-5 py-3.5 flex items-start sm:items-center gap-3 text-xs text-[#E5E7EB]">
          <AlertCircle className="w-4 h-4 text-[#FDE047] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
          <span>
            <strong className="text-white">Interface Preview Only:</strong> Sample metrics and
            client-side calculator math are shown below for layout review. AI-generated insights and
            live pricing recommendations are not operational in Milestone 1.
          </span>
        </div>

        {/* Premium Dashboard Preview Shell */}
        <div className="rounded-[24px] bg-[#F8F8F6] text-[#0D0F12] p-5 sm:p-8 shadow-2xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E5E0]">
            <div>
              <p className="font-heading text-base font-extrabold text-[#0D0F12]">
                Smart Profit Engine — Preview Workspace
              </p>
              <p className="text-xs text-[#525866]">
                Included on the Pro plan · Demonstration data only
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#0D0F12] text-[#FDE047] text-xs font-bold">
              UI Preview
            </span>
          </div>

          {/* Row 1: Profit calculations + Product profitability comparisons + Sales performance tracking */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* 1. Interactive Profit Calculations Preview */}
            <div className="lg:col-span-5 rounded-[18px] bg-white border border-[#E5E5E0] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-sm font-bold text-[#0D0F12] inline-flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
                  Profit calculations
                </h3>
                <span className="text-[11px] font-medium text-[#525866]">Interactive demo</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="preview-cost"
                    className="block text-xs font-medium text-[#525866] mb-1"
                  >
                    Supply Cost (₦)
                  </label>
                  <input
                    id="preview-cost"
                    type="number"
                    min="0"
                    value={wholesaleCost}
                    onChange={(e) => setWholesaleCost(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F8F8F6] border border-[#E5E5E0] rounded-[10px] text-[#0D0F12] focus:outline-2 focus:outline-[#0D0F12]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="preview-price"
                    className="block text-xs font-medium text-[#525866] mb-1"
                  >
                    Selling Price (₦)
                  </label>
                  <input
                    id="preview-price"
                    type="number"
                    min="0"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F8F8F6] border border-[#E5E5E0] rounded-[10px] text-[#0D0F12] focus:outline-2 focus:outline-[#0D0F12]"
                  />
                </div>
              </div>

              <div className="rounded-[14px] bg-[#FEFCE8] border border-[#FDE047] p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] text-[#525866]">Estimated Unit Profit</p>
                  <p className="font-mono text-lg font-extrabold text-[#0D0F12] tabular-nums">
                    {unitMargin >= 0 ? '+' : ''}₦{unitMargin.toLocaleString('en-NG')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-[#525866]">Margin %</p>
                  <p className="font-mono text-base font-bold text-[#0D0F12] tabular-nums">
                    {marginPercent.toFixed(1)}%
                  </p>
                </div>
              </div>
            </div>

            {/* 2. Product Profitability Comparisons */}
            <div className="lg:col-span-4 rounded-[18px] bg-white border border-[#E5E5E0] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-sm font-bold text-[#0D0F12] inline-flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
                  Product profitability comparisons
                </h3>
                <span className="text-[11px] text-[#525866]">Sample</span>
              </div>

              <div className="divide-y divide-[#E5E5E0]">
                {SMART_PROFIT_PREVIEW_DATA.productProfitability.map((row) => (
                  <div key={row.name} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0D0F12] truncate">{row.name}</p>
                      <p className="text-[#525866]">
                        {row.avgCost} → {row.retail}
                      </p>
                    </div>
                    <span className="font-mono font-bold text-[#0D0F12] bg-[#FDE047] px-2 py-0.5 rounded-[6px] tabular-nums shrink-0">
                      {row.marginPercent}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* 3. Sales Performance Tracking */}
            <div className="lg:col-span-3 rounded-[18px] bg-white border border-[#E5E5E0] p-5 flex flex-col justify-between space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-sm font-bold text-[#0D0F12] inline-flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
                  Sales performance tracking
                </h3>
                <span className="text-[11px] text-[#525866]">7-day demo</span>
              </div>

              <div className="h-28 flex items-end justify-between gap-2 pt-2">
                {SMART_PROFIT_PREVIEW_DATA.salesTrendBars.map((bar) => (
                  <div key={bar.day} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <div
                      className="w-full rounded-t-[6px] bg-[#0D0F12] hover:bg-[#FACC15] transition-colors"
                      style={{ height: `${bar.heightPercent}%` }}
                      title={`${bar.day}: ${bar.value} (demo)`}
                    />
                    <span className="text-[10px] font-medium text-[#525866]">{bar.day}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Row 2: Selling-price recommendations + Best-performing products + Net profit analysis */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* 4. Selling-price recommendations */}
            <div className="rounded-[18px] bg-white border border-[#E5E5E0] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-sm font-bold text-[#0D0F12] inline-flex items-center gap-2">
                  <Tag className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
                  Selling-price recommendations
                </h3>
              </div>
              <div className="space-y-2.5">
                {SMART_PROFIT_PREVIEW_DATA.priceRecommendations.map((item) => (
                  <div key={item.product} className="rounded-[12px] bg-[#F8F8F6] p-3">
                    <p className="text-xs font-semibold text-[#0D0F12]">{item.product}</p>
                    <p className="font-mono text-sm font-bold text-[#0D0F12] mt-0.5 tabular-nums">
                      {item.suggestedRange}
                    </p>
                    <p className="text-[11px] text-[#525866] mt-0.5">{item.note}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* 5. Best-performing products */}
            <div className="rounded-[18px] bg-white border border-[#E5E5E0] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-sm font-bold text-[#0D0F12] inline-flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
                  Best-performing products
                </h3>
                <span className="text-[11px] text-[#525866]">Demo</span>
              </div>
              <div className="divide-y divide-[#E5E5E0]">
                {SMART_PROFIT_PREVIEW_DATA.bestPerformers.map((item, idx) => (
                  <div key={item.title} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0D0F12] truncate">
                        {idx + 1}. {item.title}
                      </p>
                      <p className="text-[#525866]">{item.orders}</p>
                    </div>
                    <span className="font-mono font-bold text-[#0D0F12] tabular-nums shrink-0">
                      {item.profit}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* 6. Net profit analysis */}
            <div className="rounded-[18px] bg-white border border-[#E5E5E0] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-sm font-bold text-[#0D0F12] inline-flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
                  Net profit analysis
                </h3>
                <span className="text-[11px] text-[#525866]">Demo summary</span>
              </div>
              <div className="rounded-[12px] bg-[#FEFCE8] border border-[#FDE047] p-3 flex items-center justify-between">
                <div>
                  <p className="text-[11px] text-[#525866]">Simulated Net Margin</p>
                  <p className="font-mono text-base font-extrabold text-[#0D0F12] tabular-nums">
                    +₦71,700
                  </p>
                </div>
                <span className="text-xs font-bold text-[#0D0F12] bg-[#FDE047] px-2 py-0.5 rounded-full">
                  24.8% net
                </span>
              </div>
              <div className="space-y-2">
                {SMART_PROFIT_PREVIEW_DATA.businessInsights.map((insight) => (
                  <p
                    key={insight}
                    className="rounded-[12px] bg-[#F8F8F6] p-3 text-xs text-[#0D0F12] leading-relaxed"
                  >
                    {insight}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
