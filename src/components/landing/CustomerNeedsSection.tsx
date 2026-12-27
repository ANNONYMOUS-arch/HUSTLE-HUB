import React, { useState } from 'react';
import {
  ArrowRight,
  Gamepad2,
  Gift,
  Layers,
  Mail,
  Megaphone,
  MessageSquare,
  Phone,
  Plane,
  Shield,
  Smartphone,
} from 'lucide-react';
import { CUSTOMER_NEED_CARDS, type CustomerNeedCard } from '../../data/landingContent';
import { Link, useRouter } from '../../lib/RouterContext';

type NeedFilter = 'all' | 'EVERY PLAN' | 'PRO';

function NeedIcon({ iconKey }: { iconKey: CustomerNeedCard['iconKey'] }) {
  const cls = 'w-5 h-5 text-[#0D0F12]';
  switch (iconKey) {
    case 'phone':
      return <Phone className={cls} aria-hidden="true" />;
    case 'smartphone':
      return <Smartphone className={cls} aria-hidden="true" />;
    case 'megaphone':
      return <Megaphone className={cls} aria-hidden="true" />;
    case 'gamepad':
      return <Gamepad2 className={cls} aria-hidden="true" />;
    case 'gift':
      return <Gift className={cls} aria-hidden="true" />;
    case 'plane':
      return <Plane className={cls} aria-hidden="true" />;
    case 'layers':
      return <Layers className={cls} aria-hidden="true" />;
    case 'mail':
      return <Mail className={cls} aria-hidden="true" />;
    case 'shield':
      return <Shield className={cls} aria-hidden="true" />;
  }
}

function FeaturedSnippet({ cardId }: { cardId: string }) {
  if (cardId === 'need-virtual-numbers') {
    return (
      <div className="rounded-[12px] bg-[#FFFDF2] border border-[#FDE047]/60 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-2 font-medium text-[#0D0F12]">
          <MessageSquare className="w-3.5 h-3.5 text-[#0D0F12]" aria-hidden="true" />
          Verification code routing · US, UK &amp; supported regions
        </span>
        <span className="text-[11px] font-medium text-[#525866]">Demo preview</span>
      </div>
    );
  }
  if (cardId === 'need-airtime-data') {
    return (
      <div className="rounded-[12px] bg-[#FFFDF2] border border-[#FDE047]/60 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-2 font-medium text-[#0D0F12]">
          <Smartphone className="w-3.5 h-3.5 text-[#0D0F12]" aria-hidden="true" />
          Prepaid airtime &amp; mobile data bundles · Supported carriers
        </span>
        <span className="text-[11px] font-medium text-[#525866]">Demo preview</span>
      </div>
    );
  }
  return null;
}

export function CustomerNeedsSection() {
  const { navigate } = useRouter();
  const [filter, setFilter] = useState<NeedFilter>('all');

  const visibleCards =
    filter === 'all'
      ? CUSTOMER_NEED_CARDS
      : CUSTOMER_NEED_CARDS.filter((card) => card.badge === filter);

  const everyPlanCount = CUSTOMER_NEED_CARDS.filter((c) => c.badge === 'EVERY PLAN').length;
  const proCount = CUSTOMER_NEED_CARDS.filter((c) => c.badge === 'PRO').length;

  const handleExplorePro = () => {
    const pricingEl = document.getElementById('pricing');
    if (pricingEl) {
      pricingEl.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate('/#pricing');
    }
  };

  const getBentoSpan = (index: number, cardId: string): string => {
    if (filter === 'EVERY PLAN') {
      return 'md:col-span-6';
    }
    if (filter === 'PRO') {
      return index < 3 ? 'md:col-span-6 lg:col-span-4' : 'md:col-span-6';
    }
    // Full asymmetric Bento Grid: 2 large featured (6/6), 3 mid (4/4/4), 2 balanced (6/6)
    if (cardId === 'need-virtual-numbers' || cardId === 'need-airtime-data') {
      return 'md:col-span-6 lg:col-span-6';
    }
    if (
      cardId === 'need-gaming' ||
      cardId === 'need-gift-cards' ||
      cardId === 'need-usa-esim'
    ) {
      return 'md:col-span-4 lg:col-span-4';
    }
    return 'md:col-span-6 lg:col-span-6';
  };

  return (
    <section
      id="customer-needs"
      className="scroll-mt-20 pt-16 lg:pt-24 pb-12 lg:pb-16 bg-transparent"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Section Heading */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-bold tracking-wider uppercase text-[#854D0E]">
              WHAT YOU CAN SELL
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold text-[#0D0F12] leading-[1.15] tracking-tight">
              Everyday digital products. Real customers. Your own profit.
            </h2>
            <p className="text-base sm:text-lg text-[#525866] leading-relaxed max-w-2xl">
              Choose from digital products people already need. Add your profit and sell through
              your own HUSTLE HUB storefront.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter product categories by plan access"
            className="inline-flex items-center p-1 rounded-full bg-white border border-[#E7E2CE] self-start lg:self-auto shrink-0 shadow-[0_2px_8px_rgba(13,15,18,0.03)]"
          >
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                filter === 'all'
                  ? 'bg-[#0D0F12] text-white'
                  : 'text-[#525866] hover:text-[#0D0F12]'
              }`}
            >
              All ({CUSTOMER_NEED_CARDS.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('EVERY PLAN')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                filter === 'EVERY PLAN'
                  ? 'bg-[#FDE047] text-[#0D0F12]'
                  : 'text-[#525866] hover:text-[#0D0F12]'
              }`}
            >
              Every Plan ({everyPlanCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('PRO')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                filter === 'PRO'
                  ? 'bg-[#0D0F12] text-white'
                  : 'text-[#525866] hover:text-[#0D0F12]'
              }`}
            >
              Pro ({proCount})
            </button>
          </div>
        </div>

        {/* Asymmetric Conversational Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          {visibleCards.map((card, index) => {
            const isEveryPlan = card.badge === 'EVERY PLAN';
            const isFeatured =
              card.id === 'need-virtual-numbers' || card.id === 'need-airtime-data';
            return (
              <article
                key={card.id}
                className={`${getBentoSpan(index, card.id)} rounded-[20px] bg-white border transition-[transform,box-shadow,border-color] duration-200 flex flex-col justify-between space-y-6 ${
                  isFeatured
                    ? 'p-7 sm:p-8 border-[#FDE047] shadow-[0_10px_28px_-14px_rgba(13,15,18,0.1)] hover:-translate-y-0.5 hover:shadow-[0_16px_36px_-14px_rgba(13,15,18,0.14)]'
                    : 'p-6 border-[#ECE8DA] shadow-[0_2px_12px_rgba(13,15,18,0.04)] hover:-translate-y-0.5 hover:border-[#D4CEB8] hover:shadow-[0_12px_28px_-14px_rgba(13,15,18,0.1)]'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`w-11 h-11 rounded-[12px] flex items-center justify-center shrink-0 ${
                        isEveryPlan
                          ? 'bg-[#FDE047]'
                          : 'bg-[#FEFCE8] border border-[#FDE047]/70'
                      }`}
                    >
                      <NeedIcon iconKey={card.iconKey} />
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-[8px] text-[11px] font-bold tracking-wide whitespace-nowrap ${
                        isEveryPlan
                          ? 'bg-[#FEF08A] text-[#0D0F12]'
                          : 'bg-[#0D0F12] text-[#FDE047]'
                      }`}
                    >
                      {card.badge}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-bold tracking-wide text-[#854D0E]">
                      {card.title}
                    </p>
                    <h3
                      className={`font-heading font-extrabold text-[#0D0F12] leading-snug ${
                        isFeatured ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'
                      }`}
                    >
                      &ldquo;{card.request}&rdquo;
                    </h3>
                    <p className="text-sm text-[#525866] leading-relaxed max-w-xl">
                      {card.description}
                    </p>
                  </div>

                  {isFeatured && <FeaturedSnippet cardId={card.id} />}
                </div>

                <div className="pt-4 border-t border-[#F1EFE7] flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-[#525866]">
                    {isEveryPlan ? 'Starter & Pro' : 'Pro Only'}
                    <span className="mx-1.5 text-[#CBD5E1]" aria-hidden="true">
                      ·
                    </span>
                    Demo listings
                  </span>

                  {card.ctaLabel && card.ctaTo ? (
                    <Link
                      to={card.ctaTo}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <span>{card.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </Link>
                  ) : (
                    <span className="text-xs font-medium text-[#525866]">
                      Preview in Marketplace
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {/* Honest Availability Note + Closing Action Bar */}
        <div className="rounded-[20px] bg-white border border-[#ECE8DA] px-6 py-7 sm:px-9 sm:py-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-[0_6px_22px_-12px_rgba(13,15,18,0.08)]">
          <div className="max-w-2xl space-y-1.5">
            <p className="font-heading text-xl sm:text-2xl font-extrabold text-[#0D0F12] tracking-tight">
              Start on Starter or unlock expanded categories with Pro.
            </p>
            <p className="text-sm text-[#525866] leading-relaxed">
              Catalogue items currently represent sandbox demonstrations while live supplier
              integrations and country coverage are being verified.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-6 py-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Open Your Store</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleExplorePro}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FDE047] text-[#0D0F12] hover:bg-[#FACC15] px-6 py-3 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Compare Pro</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
