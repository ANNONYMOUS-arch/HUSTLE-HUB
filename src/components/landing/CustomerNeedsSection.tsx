import React, { useState } from 'react';
import {
  ArrowRight,
  Gamepad2,
  Gift,
  Layers,
  Mail,
  Megaphone,
  Phone,
  Plane,
  Shield,
} from 'lucide-react';
import { CUSTOMER_NEED_CARDS, type CustomerNeedCard } from '../../data/landingContent';
import { useRouter } from '../../lib/RouterContext';

type NeedFilter = 'all' | 'EVERY PLAN' | 'PRO';

function NeedIcon({ iconKey }: { iconKey: CustomerNeedCard['iconKey'] }) {
  const cls = 'w-5 h-5 text-[#0D0F12]';
  switch (iconKey) {
    case 'phone':
      return <Phone className={cls} aria-hidden="true" />;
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

export function CustomerNeedsSection() {
  const { navigate } = useRouter();
  const [filter, setFilter] = useState<NeedFilter>('all');

  const visibleCards =
    filter === 'all'
      ? CUSTOMER_NEED_CARDS
      : CUSTOMER_NEED_CARDS.filter((card) => card.badge === filter);

  const handleExplorePro = () => {
    const pricingEl = document.getElementById('pricing');
    if (pricingEl) {
      pricingEl.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate('/#pricing');
    }
  };

  return (
    <section id="customer-needs" className="scroll-mt-20 py-16 lg:py-24 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Section Introduction (§17) */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-bold tracking-wider uppercase text-[#525866]">
              WHAT YOUR CUSTOMERS WANT
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0D0F12] leading-tight">
              Eight things people already pay for. You don&apos;t need to hold stock.
            </h2>
            <p className="text-base text-[#525866] leading-relaxed">
              Your customers have different digital needs. HUSTLE HUB gives your store access to
              products and services you can offer them.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter customer needs by plan access"
            className="inline-flex items-center p-1 rounded-full bg-[#F8F8F6] border border-[#E5E5E0] self-start lg:self-auto shrink-0"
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
              All (8)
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
              Every Plan (2)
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
              Pro (6)
            </button>
          </div>
        </div>

        {/* Eight Customer Needs Cards — 4 cols desktop, 2 cols tablet, 1 col mobile (§18–19) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {visibleCards.map((card) => {
            const isEveryPlan = card.badge === 'EVERY PLAN';
            return (
              <article
                key={card.id}
                className={`rounded-[18px] p-6 flex flex-col justify-between space-y-5 border transition-all duration-150 lg:hover:-translate-y-0.5 lg:hover:shadow-[0_12px_28px_-12px_rgba(13,15,18,0.12)] ${
                  isEveryPlan
                    ? 'bg-[#FEFCE8] border-[#FDE047] lg:hover:border-[#0D0F12]'
                    : 'bg-[#F8F8F6] border-[#E5E5E0] lg:hover:border-[#0D0F12]/50'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`w-11 h-11 rounded-[12px] flex items-center justify-center shrink-0 ${
                        isEveryPlan
                          ? 'bg-[#FDE047]'
                          : 'bg-white border border-[#E5E5E0]'
                      }`}
                    >
                      <NeedIcon iconKey={card.iconKey} />
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide whitespace-nowrap ${
                        isEveryPlan
                          ? 'bg-[#0D0F12] text-[#FDE047]'
                          : 'bg-[#0D0F12] text-white'
                      }`}
                    >
                      {card.badge}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#525866]">
                      {card.title}
                    </p>
                    <h3 className="font-heading text-lg font-extrabold text-[#0D0F12] leading-snug">
                      &ldquo;{card.request}&rdquo;
                    </h3>
                    <p className="text-sm text-[#525866] leading-relaxed">
                      {card.description}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E5E5E0]/80 space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#0D0F12]">
                    <span>{isEveryPlan ? 'Starter & Pro' : 'Pro Only'}</span>
                    <span className="text-[#525866] font-normal">Approved suppliers</span>
                  </div>
                  {card.ctaLabel && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/marketplace?category=${encodeURIComponent(card.ctaTargetCategory || card.title)}`,
                        )
                      }
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>{card.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {/* Closing Message & CTAs (§19) */}
        <div className="rounded-[22px] bg-[#F8F8F6] border border-[#E5E5E0] px-6 py-8 sm:px-10 sm:py-9 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="font-heading text-xl sm:text-2xl font-extrabold text-[#0D0F12] tracking-tight">
              YOUR STORE. MORE PRODUCTS. MORE CUSTOMERS.
            </p>
            <p className="text-sm sm:text-base text-[#525866] leading-relaxed">
              Start with essential products on Starter or unlock the wider catalogue with Pro.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-6 py-3 text-xs sm:text-sm font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>GET STARTED</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleExplorePro}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FDE047] text-[#0D0F12] hover:bg-[#FACC15] px-6 py-3 text-xs sm:text-sm font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>EXPLORE PRO</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
