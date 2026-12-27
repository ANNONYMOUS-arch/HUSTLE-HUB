import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  Layers,
  ShieldCheck,
  Store,
  TrendingUp,
} from 'lucide-react';
import { MarketingHeader } from '../components/layout/MarketingHeader';
import { MarketingFooter } from '../components/layout/MarketingFooter';
import {
  PRO_MONTHLY_PRICE_NAIRA,
  STARTER_MONTHLY_PRICE_NAIRA,
  formatNairaCurrency,
} from '../data/pricing';
import { DEFAULT_PLATFORM_FEE_BPS } from '../lib/catalog';
import { Link, useRouter } from '../lib/RouterContext';

const PROHIBITED_CATEGORIES = [
  'Stolen, cracked, hacked, or unauthorised digital goods and credentials',
  'Fake followers, fake likes, fake views, or artificial engagement packages',
  'Automated bots and guaranteed organic growth claims',
  'Spam, phishing, or botnet proxy usage',
  'Betting, sportsbook, casino, and gambling-related services',
];

export function AboutPage() {
  const { navigate } = useRouter();
  const platformFeePercent = DEFAULT_PLATFORM_FEE_BPS / 100;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F6] text-[#0D0F12]">
      <MarketingHeader />

      <main className="flex-1 bg-[linear-gradient(135deg,#F5F3FF_0%,#EDE9FE_100%)]">
        {/* Hero */}
        <section className="py-14 lg:py-20 bg-transparent border-b border-[#DDD6FE]/80">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
            <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#FDE047] text-[#0D0F12] text-xs font-extrabold tracking-wider uppercase">
              About HUSTLE HUB
            </span>
            <h1 className="font-heading text-4xl sm:text-5xl font-extrabold text-[#0D0F12] tracking-tight leading-tight">
              Digital commerce infrastructure for independent resellers
            </h1>
            <p className="text-base sm:text-lg text-[#525866] leading-relaxed max-w-3xl">
              HUSTLE HUB is a digital commerce SaaS platform designed to help entrepreneurs launch
              branded online storefronts, offer supported digital products without holding bulk
              stock, and manage orders and margins from one workspace.
            </p>
          </div>
        </section>

        {/* Core Model */}
        <section className="py-14 lg:py-20 bg-transparent border-b border-[#DDD6FE]/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="rounded-[20px] bg-white border border-[#DDD6FE] p-7 space-y-3 shadow-xs">
              <span className="w-10 h-10 rounded-[12px] bg-[#FEFCE8] border border-[#FDE047] flex items-center justify-center">
                <Store className="w-5 h-5 text-[#0D0F12]" aria-hidden="true" />
              </span>
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                Reseller storefront model
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Resellers configure a dedicated store name, link slug, branding, and retail markup.
                You choose eligible products from the platform catalogue and earn the spread between
                your selling price, supply cost, the {platformFeePercent}% platform fee, and
                applicable payment gateway processing fees.
              </p>
            </article>

            <article className="rounded-[20px] bg-white border border-[#DDD6FE] p-7 space-y-3 shadow-xs">
              <span className="w-10 h-10 rounded-[12px] bg-[#FEFCE8] border border-[#FDE047] flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-[#0D0F12]" aria-hidden="true" />
              </span>
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                Starter &amp; Pro positioning
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Starter ({formatNairaCurrency(STARTER_MONTHLY_PRICE_NAIRA)}/month) covers essential
                categories—Virtual numbers and Mobile airtime and data—plus storefront tools. Pro (
                {formatNairaCurrency(PRO_MONTHLY_PRICE_NAIRA)}/month) unlocks six expanded digital
                verticals, advanced analytics, and the Smart Profit Engine.
              </p>
            </article>

            <article className="rounded-[20px] bg-white border border-[#DDD6FE] p-7 space-y-3 shadow-xs">
              <span className="w-10 h-10 rounded-[12px] bg-[#FEFCE8] border border-[#FDE047] flex items-center justify-center">
                <Layers className="w-5 h-5 text-[#0D0F12]" aria-hidden="true" />
              </span>
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                Supplier marketplace concept
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                HUSTLE HUB is structured to connect approved digital product suppliers with reseller
                storefronts through a moderated review workflow. Supplier submissions require
                compliance attestation and platform review before becoming eligible for the
                reseller catalogue.
              </p>
            </article>
          </div>
        </section>

        {/* Compliance & Acceptable Use */}
        <section className="py-14 lg:py-20 bg-transparent border-b border-[#DDD6FE]/80">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#6D28D9]">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                Compliance Approach
              </span>
              <h2 className="font-heading text-3xl font-extrabold text-[#0D0F12]">
                Clear boundaries on what can be sold
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                To keep storefronts, customers, and payment partners protected, HUSTLE HUB enforces
                strict acceptable-use standards across product categories and supplier submissions.
              </p>
            </div>

            <div className="lg:col-span-7 rounded-[20px] bg-white border border-[#DDD6FE] p-6 sm:p-8 space-y-4 shadow-xs">
              <h3 className="font-heading text-base font-bold text-[#0D0F12]">
                Prohibited products &amp; activities include:
              </h3>
              <ul className="space-y-3">
                {PROHIBITED_CATEGORIES.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-[#0D0F12]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0D0F12] shrink-0 mt-2" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-[#525866] pt-2 border-t border-[#E5E5E0]">
                Social media services are currently deferred and unavailable. Any future offering
                would require explicit approval and strict compliance with these standards.
              </p>
            </div>
          </div>
        </section>

        {/* Honest Platform Status */}
        <section className="py-14 lg:py-20 bg-[#0D0F12] text-white">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="rounded-[20px] bg-white/[0.06] border border-white/15 p-6 sm:p-8 flex items-start gap-4">
              <AlertCircle className="w-5 h-5 text-[#FDE047] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-2">
                <h2 className="font-heading text-xl font-extrabold text-white">
                  Current platform availability: Sandbox mode
                </h2>
                <p className="text-sm text-[#D1D5DB] leading-relaxed">
                  HUSTLE HUB currently operates in sandbox mode. Subscription checkouts, storefront
                  order payments, refund recording, supplier review previews, and Smart Profit
                  Engine insights are provided as simulated or illustrative previews. Live payment
                  processing, real-money settlement, and verified live supplier fulfilment are not
                  yet active.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigate('/signup')}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FDE047] text-[#0D0F12] hover:bg-[#FACC15] px-7 py-3.5 text-sm font-bold transition-colors cursor-pointer"
              >
                <span>Open Your Store</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <Link
                to="/pricing"
                className="inline-flex items-center justify-center rounded-full border border-white/25 text-white hover:bg-white/10 px-6 py-3.5 text-sm font-semibold transition-colors"
              >
                View Pricing &amp; Fees
              </Link>
              <Link
                to="/help"
                className="inline-flex items-center justify-center rounded-full border border-white/25 text-white hover:bg-white/10 px-6 py-3.5 text-sm font-semibold transition-colors"
              >
                Visit Help Centre
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
