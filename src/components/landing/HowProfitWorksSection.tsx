import React from 'react';
import { BarChart3, Info, Package, SlidersHorizontal } from 'lucide-react';
import { calculateMarketplaceGrossMargin } from '../../lib/profitEngine';

function formatNaira(amount: number): string {
  return `₦${amount.toLocaleString('en-NG')}`;
}

const PROFIT_BENEFITS = [
  {
    id: 'set-prices',
    title: 'Set your own prices',
    description: "Choose your selling price within the platform's applicable rules.",
    icon: SlidersHorizontal,
  },
  {
    id: 'no-physical-stock',
    title: 'No need to hold physical stock',
    description: 'Offer eligible digital products without managing physical inventory.',
    icon: Package,
  },
  {
    id: 'track-sales',
    title: 'Track your sales',
    description: 'Monitor orders and available profit information through your reseller dashboard.',
    icon: BarChart3,
  },
];

export function HowProfitWorksSection() {
  const example = calculateMarketplaceGrossMargin({
    customerPaymentNaira: 3000,
    supplierProductCostNaira: 2000,
  });
  const costSharePercent = Math.round(
    (example.supplierProductCostNaira / example.customerPaymentNaira) * 100,
  );
  const marginSharePercent = 100 - costSharePercent;

  return (
    <section
      id="how-you-make-money"
      className="scroll-mt-20 py-16 lg:py-24 bg-[linear-gradient(135deg,#F0FDF4_0%,#DCFCE7_100%)] border-y border-[#BBF7D0]/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Heading */}
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-bold tracking-wider uppercase text-[#166534]">
            HOW YOU MAKE MONEY
          </p>
          <h2 className="font-heading text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold text-[#0D0F12] leading-[1.16] tracking-tight">
            You choose your selling price. The difference is your gross profit.
          </h2>
          <p className="text-base sm:text-lg text-[#1F3A2C] leading-relaxed max-w-2xl">
            Set your selling price above the supplier cost. When a successful order is completed,
            the difference represents your gross margin before applicable fees.
          </p>
        </div>

        {/* Prominent Financial Illustration */}
        <div className="rounded-[22px] bg-white border border-[#BBF7D0] shadow-[0_12px_32px_-16px_rgba(22,101,52,0.16)] p-6 sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Customer Pays Headline Figure */}
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-bold tracking-wider uppercase text-[#166534]">
                Illustrative Example
              </p>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#525866]">
                  Customer Pays
                </p>
                <p className="font-heading text-5xl sm:text-6xl font-extrabold text-[#0D0F12] tabular-nums tracking-tight">
                  {formatNaira(example.customerPaymentNaira)}
                </p>
              </div>

              {/* Clean Proportion Bar */}
              <div className="space-y-2 pt-2">
                <div
                  aria-label="Cost and gross margin proportion"
                  className="h-3.5 w-full rounded-full overflow-hidden flex bg-[#F1F5F9]"
                >
                  <div
                    className="h-full bg-[#0D0F12]"
                    style={{ width: `${costSharePercent}%` }}
                  />
                  <div
                    className="h-full bg-[#16A34A]"
                    style={{ width: `${marginSharePercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-[#525866]">
                  <span className="font-medium">
                    Supplier cost · {costSharePercent}%
                  </span>
                  <span className="font-semibold text-[#166534]">
                    Gross margin · {marginSharePercent}%
                  </span>
                </div>
              </div>
            </div>

            {/* Clean Financial Breakdown */}
            <div className="lg:col-span-7 space-y-4">
              <div className="divide-y divide-[#E5E5E0] border-y border-[#E5E5E0]">
                <div className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#0D0F12]">Supplier / product cost</p>
                    <p className="text-xs text-[#525866]">
                      Illustrative wholesale cost of the eligible digital product
                    </p>
                  </div>
                  <span className="font-mono text-xl sm:text-2xl font-bold text-[#0D0F12] tabular-nums shrink-0">
                    {formatNaira(example.supplierProductCostNaira)}
                  </span>
                </div>

                <div className="py-4 flex items-center justify-between gap-4 bg-[#F0FDF4] px-4 -mx-4 sm:mx-0 sm:rounded-[12px]">
                  <div>
                    <p className="text-sm font-bold text-[#14532D]">Reseller gross margin</p>
                    <p className="text-xs text-[#166534]">
                      Before the 2.5% platform fee and any applicable charges
                    </p>
                  </div>
                  <span className="font-mono text-2xl sm:text-3xl font-extrabold text-[#15803D] tabular-nums shrink-0">
                    {formatNaira(example.resellerGrossMarginNaira)}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-xs text-[#475569] pt-1">
                <Info className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">
                  This is an illustrative example, not a guaranteed earning. Your actual margin
                  depends on your selling price, product cost and applicable fees (the current
                  platform fee rate is 2.5%).
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Three Supporting Benefit Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {PROFIT_BENEFITS.map((benefit) => {
            const Icon = benefit.icon;
            return (
              <div
                key={benefit.id}
                className="rounded-[18px] bg-white border border-[#BBF7D0]/90 p-6 space-y-3 shadow-[0_2px_10px_rgba(22,101,52,0.04)]"
              >
                <div className="w-10 h-10 rounded-[12px] bg-[#DCFCE7] text-[#166534] flex items-center justify-center">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="font-heading text-lg font-bold text-[#0D0F12]">
                  {benefit.title}
                </h3>
                <p className="text-sm text-[#525866] leading-relaxed">{benefit.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
