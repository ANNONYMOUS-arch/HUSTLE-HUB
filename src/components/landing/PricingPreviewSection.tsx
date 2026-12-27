import React, { useState } from 'react';
import { ArrowRight, Check, Sparkles, Tag } from 'lucide-react';
import {
  BILLING_PERIOD_OPTIONS,
  BillingPeriod,
  calculateIntroMonthlyPricing,
  calculatePlanPricing,
  INTRO_MONTHLY_DISCOUNT_PERCENT,
  PLAN_DEFINITIONS,
} from '../../data/pricing';
import { Link, useRouter } from '../../lib/RouterContext';

export function PricingPreviewSection() {
  const { navigate } = useRouter();
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('monthly');

  const starterPlan = PLAN_DEFINITIONS.starter;
  const proPlan = PLAN_DEFINITIONS.pro;
  const starterPricing = calculatePlanPricing('starter', billingPeriod);
  const proPricing = calculatePlanPricing('pro', billingPeriod);
  const starterIntro = calculateIntroMonthlyPricing('starter');
  const proIntro = calculateIntroMonthlyPricing('pro');
  const isMonthly = billingPeriod === 'monthly';

  return (
    <section
      id="pricing"
      className="scroll-mt-20 py-16 lg:py-24 bg-[linear-gradient(135deg,#FFFBEB_0%,#FEF3C7_100%)] border-y border-[#FDE68A]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center space-y-4 mb-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#FDE68A] text-[#0D0F12] text-xs font-extrabold tracking-wide uppercase shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
            <span>New Subscriber Offer: {INTRO_MONTHLY_DISCOUNT_PERCENT}% Off First Month</span>
          </div>
          <p className="text-xs font-bold tracking-wider uppercase text-[#92400E]">
            Starter vs Pro Pricing
          </p>
          <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0D0F12] text-balance">
            Simple, transparent subscription plans
          </h2>
          <p className="text-base text-[#4B5563] leading-relaxed">
            New subscribers automatically get {INTRO_MONTHLY_DISCOUNT_PERCENT}% off their first
            monthly subscription payment. Choose a billing period below to compare total payable and
            savings.
          </p>
        </div>

        {/* Interactive Billing Period Selector */}
        <div className="flex flex-col items-center gap-3 mb-12">
          <div
            role="radiogroup"
            aria-label="Subscription billing period"
            className="inline-flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-2xl sm:rounded-full bg-white border border-[#FDE68A] shadow-xs"
          >
            {BILLING_PERIOD_OPTIONS.map((option) => {
              const isSelected = billingPeriod === option.id;
              const isMonthlyOption = option.id === 'monthly';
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
                      : 'text-[#525866] hover:text-[#0D0F12] hover:bg-[#FFFBEB]',
                  ].join(' ')}
                >
                  <span>{option.label}</span>
                  {isMonthlyOption && (
                    <span
                      data-testid="monthly-promo-badge"
                      className={[
                        'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide uppercase leading-none',
                        isSelected
                          ? 'bg-[#FDE047] text-[#0D0F12]'
                          : 'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]',
                      ].join(' ')}
                    >
                      {INTRO_MONTHLY_DISCOUNT_PERCENT}% OFF
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {isMonthly ? (
            <div className="inline-flex max-w-full items-start sm:items-center justify-center gap-2 text-xs font-semibold text-[#0D0F12] bg-white/90 border border-[#FDE68A] rounded-2xl sm:rounded-full px-4 py-2 sm:py-1.5 text-left sm:text-center">
              <Tag className="w-3.5 h-3.5 shrink-0 mt-0.5 sm:mt-0 text-[#D97706]" aria-hidden="true" />
              <span>
                Intro Offer: {INTRO_MONTHLY_DISCOUNT_PERCENT}% off first monthly payment for
                eligible new subscribers · Subsequent months renew at normal price
              </span>
            </div>
          ) : (
            <p className="text-xs text-[#4B5563] text-center">
              Displayed figures show the actual total payable for the selected duration (pricing
              preview only).
            </p>
          )}
        </div>

        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-6 items-stretch">
          {/* STARTER CARD — Crisp White */}
          <div
            className={[
              'relative rounded-[24px] bg-white p-8 flex flex-col justify-between shadow-[0_8px_24px_-12px_rgba(13,15,18,0.08)] transition-colors',
              isMonthly ? 'border-2 border-[#E5E5E0]' : 'border border-[#E5E5E0]',
            ].join(' ')}
          >
            {isMonthly && (
              <div
                data-testid="starter-intro-promo-badge"
                className="absolute -top-3.5 left-6 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0D0F12] text-[#FDE047] text-[11px] font-extrabold tracking-wide uppercase shadow-sm"
              >
                <Tag className="w-3 h-3" aria-hidden="true" />
                <span>{INTRO_MONTHLY_DISCOUNT_PERCENT}% OFF · 1st Month</span>
              </div>
            )}
            <div>
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-heading text-2xl font-extrabold text-[#0D0F12]">
                  {starterPlan.name}
                </h3>
                <span className="px-3 py-1 rounded-full bg-[#F8F8F6] border border-[#E5E5E0] text-xs font-semibold text-[#525866]">
                  Essential Plan
                </span>
              </div>

              <p className="text-sm font-medium text-[#374151] mt-2">{starterPlan.positioning}</p>

              <div className="mt-6 pb-6 border-b border-[#E5E5E0] space-y-2">
                {isMonthly ? (
                  <>
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <p
                        data-testid="starter-price-total"
                        className="font-heading text-4xl font-extrabold text-[#0D0F12] tabular-nums"
                      >
                        {starterIntro.formattedFirstMonthTotal}
                      </p>
                      <span className="text-sm font-medium text-[#525866]">first month</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FEF08A] text-[#0D0F12] font-bold">
                        {starterIntro.savingsBadge}
                      </span>
                      <span className="text-[#525866] line-through tabular-nums">
                        {starterIntro.formattedRegularMonthly}
                      </span>
                    </div>
                    <p data-testid="starter-renewal-price" className="text-xs text-[#525866]">
                      {starterIntro.renewalNote} after the first month (new subscribers only)
                    </p>
                  </>
                ) : (
                  <>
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
                  </>
                )}
              </div>

              <ul className="mt-6 space-y-3">
                {starterPlan.features.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-[#0D0F12]">
                    <span className="w-4 h-4 rounded-full bg-[#F8F8F6] border border-[#E5E5E0] text-[#0D0F12] flex items-center justify-center shrink-0 mt-0.5">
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
                onClick={() => navigate(`/signup?plan=starter&billing=${billingPeriod}`)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-6 py-3.5 text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>{starterPlan.ctaLabel}</span>
              </button>
            </div>
          </div>

          {/* PRO CARD — Crisp White with Elevated Signature Yellow Accent */}
          <div className="relative rounded-[24px] bg-white border-2 border-[#FDE047] p-8 flex flex-col justify-between shadow-[0_18px_40px_-16px_rgba(13,15,18,0.16)] transition-colors">
            {isMonthly && (
              <div
                data-testid="pro-intro-promo-badge"
                className="absolute -top-3.5 left-6 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FDE047] text-[#0D0F12] text-[11px] font-extrabold tracking-wide uppercase shadow-sm"
              >
                <Tag className="w-3 h-3" aria-hidden="true" />
                <span>{INTRO_MONTHLY_DISCOUNT_PERCENT}% OFF · 1st Month</span>
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-heading text-2xl font-extrabold text-[#0D0F12]">
                  {proPlan.name}
                </h3>
                {proPlan.badgeText && (
                  <span className="px-3 py-1 rounded-full bg-[#FDE047] text-[#0D0F12] text-xs font-extrabold tracking-wide">
                    {proPlan.badgeText}
                  </span>
                )}
              </div>

              <p className="text-sm font-medium text-[#374151] mt-2">{proPlan.positioning}</p>

              <div className="mt-6 pb-6 border-b border-[#E5E5E0] space-y-2">
                {isMonthly ? (
                  <>
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <p
                        data-testid="pro-price-total"
                        className="font-heading text-4xl font-extrabold text-[#0D0F12] tabular-nums"
                      >
                        {proIntro.formattedFirstMonthTotal}
                      </p>
                      <span className="text-sm font-medium text-[#525866]">first month</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FDE047] text-[#0D0F12] font-bold">
                        {proIntro.savingsBadge}
                      </span>
                      <span className="text-[#525866] line-through tabular-nums">
                        {proIntro.formattedRegularMonthly}
                      </span>
                    </div>
                    <p data-testid="pro-renewal-price" className="text-xs text-[#525866]">
                      {proIntro.renewalNote} after the first month (new subscribers only)
                    </p>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <p
                        data-testid="pro-price-total"
                        className="font-heading text-4xl font-extrabold text-[#0D0F12] tabular-nums"
                      >
                        {proPricing.formattedTotal}
                      </p>
                      <span className="text-sm font-medium text-[#525866]">
                        for {proPricing.durationLabel}
                      </span>
                    </div>

                    {proPricing.savingsNote ? (
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FDE047] text-[#0D0F12] font-bold">
                          {proPricing.savingsNote}
                        </span>
                        <span className="text-[#525866] line-through tabular-nums">
                          {proPricing.formattedRegularTotal}
                        </span>
                      </div>
                    ) : (
                      <p className="text-xs text-[#525866]">
                        Total payable per 1 Month billing cycle
                      </p>
                    )}
                  </>
                )}
              </div>

              {proPlan.featuresPrefix && (
                <p className="text-xs font-bold uppercase tracking-wider text-[#92400E] mt-6 mb-3">
                  {proPlan.featuresPrefix}
                </p>
              )}

              <ul className="space-y-3">
                {proPlan.features.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-[#0D0F12]">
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
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-6 py-3.5 text-sm font-bold transition-colors cursor-pointer"
              >
                <span>{proPlan.ctaLabel}</span>
                <ArrowRight className="w-4 h-4 text-[#FDE047]" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div className="mt-10 text-center">
          <Link
            to="/pricing"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D0F12] hover:text-[#525866] underline underline-offset-4 transition-colors"
          >
            <span>Compare full plans, 2.5% platform fee &amp; billing FAQ</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
