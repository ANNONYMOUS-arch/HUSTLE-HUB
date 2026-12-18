import React, { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import {
  BILLING_PERIOD_OPTIONS,
  BillingPeriod,
  calculatePlanPricing,
  PLAN_DEFINITIONS,
} from '../../data/pricing';
import { useRouter } from '../../lib/RouterContext';

export function PricingPreviewSection() {
  const { navigate } = useRouter();
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('monthly');

  const starterPlan = PLAN_DEFINITIONS.starter;
  const proPlan = PLAN_DEFINITIONS.pro;
  const starterPricing = calculatePlanPricing('starter', billingPeriod);
  const proPricing = calculatePlanPricing('pro', billingPeriod);

  return (
    <section
      id="pricing"
      className="scroll-mt-20 py-16 lg:py-24 bg-[#F8F8F6] border-y border-[#E5E5E0]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center space-y-4 mb-10">
          <p className="text-xs font-bold tracking-wider uppercase text-[#525866]">
            Starter vs Pro Pricing
          </p>
          <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0D0F12]">
            Simple, transparent subscription plans
          </h2>
          <p className="text-base text-[#525866] leading-relaxed">
            Choose a billing period below to see the exact total amount payable, duration, and
            savings across Starter and Pro.
          </p>
        </div>

        {/* Interactive Billing Period Selector */}
        <div className="flex flex-col items-center gap-3 mb-10">
          <div
            role="radiogroup"
            aria-label="Subscription billing period"
            className="inline-flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-2xl sm:rounded-full bg-white border border-[#E5E5E0] shadow-xs"
          >
            {BILLING_PERIOD_OPTIONS.map((option) => {
              const isSelected = billingPeriod === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setBillingPeriod(option.id)}
                  className={[
                    'px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-2',
                    isSelected
                      ? 'bg-[#0D0F12] text-white shadow-xs'
                      : 'text-[#525866] hover:text-[#0D0F12] hover:bg-[#F8F8F6]',
                  ].join(' ')}
                >
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[#525866] text-center">
            Displayed figures show the actual total payable for the selected duration (pricing preview only).
          </p>
        </div>

        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* STARTER CARD */}
          <div className="rounded-[20px] bg-white border border-[#E5E5E0] p-8 flex flex-col justify-between shadow-[0_2px_10px_rgba(13,15,18,0.03)]">
            <div>
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-heading text-2xl font-extrabold text-[#0D0F12]">
                  {starterPlan.name}
                </h3>
                <span className="px-3 py-1 rounded-full bg-[#F8F8F6] text-xs font-semibold text-[#525866]">
                  Essential Plan
                </span>
              </div>

              <p className="text-sm font-medium text-[#0D0F12] mt-2">{starterPlan.positioning}</p>

              <div className="mt-6 pb-6 border-b border-[#E5E5E0] space-y-2">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <p
                    data-testid="starter-price-total"
                    className="font-heading text-4xl font-extrabold text-[#0D0F12] tabular-nums"
                  >
                    {starterPricing.formattedTotal}
                  </p>
                  <span className="text-sm font-medium text-[#525866]">
                    for {starterPricing.durationLabel}
                  </span>
                </div>

                {starterPricing.savingsNote ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FEF08A] text-[#0D0F12] font-bold">
                      {starterPricing.savingsNote}
                    </span>
                    <span className="text-[#525866] line-through tabular-nums">
                      {starterPricing.formattedRegularTotal}
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-[#525866]">
                    Total payable per 1 Month billing cycle
                  </p>
                )}
              </div>

              <ul className="mt-6 space-y-3">
                {starterPlan.features.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-[#0D0F12]">
                    <Check className="w-4 h-4 text-[#0D0F12] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-8">
              <button
                type="button"
                onClick={() => navigate(`/signup?plan=starter&billing=${billingPeriod}`)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-[#0D0F12] bg-white text-[#0D0F12] hover:bg-[#F8F8F6] px-6 py-3.5 text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>{starterPlan.ctaLabel}</span>
              </button>
            </div>
          </div>

          {/* PRO CARD — Premium Visual Distinction */}
          <div className="rounded-[20px] bg-[#0D0F12] text-white border-2 border-[#0D0F12] p-8 flex flex-col justify-between shadow-[0_18px_40px_-14px_rgba(13,15,18,0.35)]">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-heading text-2xl font-extrabold text-white">
                  {proPlan.name}
                </h3>
                {proPlan.badgeText && (
                  <span className="px-3 py-1 rounded-full bg-[#FDE047] text-[#0D0F12] text-xs font-extrabold tracking-wide">
                    {proPlan.badgeText}
                  </span>
                )}
              </div>

              <p className="text-sm font-medium text-[#E5E7EB] mt-2">{proPlan.positioning}</p>

              <div className="mt-6 pb-6 border-b border-white/15 space-y-2">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <p
                    data-testid="pro-price-total"
                    className="font-heading text-4xl font-extrabold text-[#FDE047] tabular-nums"
                  >
                    {proPricing.formattedTotal}
                  </p>
                  <span className="text-sm font-medium text-[#D1D5DB]">
                    for {proPricing.durationLabel}
                  </span>
                </div>

                {proPricing.savingsNote ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FDE047] text-[#0D0F12] font-bold">
                      {proPricing.savingsNote}
                    </span>
                    <span className="text-[#A1A7B3] line-through tabular-nums">
                      {proPricing.formattedRegularTotal}
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-[#A1A7B3]">
                    Total payable per 1 Month billing cycle
                  </p>
                )}
              </div>

              {proPlan.featuresPrefix && (
                <p className="text-xs font-bold uppercase tracking-wider text-[#FDE047] mt-6 mb-3">
                  {proPlan.featuresPrefix}
                </p>
              )}

              <ul className="space-y-3">
                {proPlan.features.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-white">
                    <span className="w-4 h-4 rounded-full bg-[#FDE047] text-[#0D0F12] flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3" aria-hidden="true" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-8">
              <button
                type="button"
                onClick={() => navigate(`/signup?plan=pro&billing=${billingPeriod}`)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#FDE047] text-[#0D0F12] hover:bg-[#FACC15] px-6 py-3.5 text-sm font-bold transition-colors cursor-pointer"
              >
                <span>{proPlan.ctaLabel}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
