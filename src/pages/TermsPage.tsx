import React from 'react';
import { AlertCircle, ArrowRight, FileText } from 'lucide-react';
import { MarketingHeader } from '../components/layout/MarketingHeader';
import { MarketingFooter } from '../components/layout/MarketingFooter';
import {
  CURRENT_TERMS_VERSION,
  LEGAL_DRAFT_NOTICE,
  LEGAL_OPERATOR_IDENTITY_NOTE,
  OFFICIAL_CONTACT_EMAIL,
  OFFICIAL_CONTACT_MAILTO,
  POLICY_LAST_UPDATED_LABEL,
  SUPPORT_RESPONSE_TARGET,
} from '../data/legalPolicies';
import {
  INTRO_MONTHLY_DISCOUNT_PERCENT,
  PRO_MONTHLY_PRICE_NAIRA,
  STARTER_MONTHLY_PRICE_NAIRA,
  calculateIntroMonthlyPricing,
  calculatePlanPricing,
  formatNairaCurrency,
} from '../data/pricing';
import { DEFAULT_PLATFORM_FEE_BPS } from '../lib/catalog';
import { Link } from '../lib/RouterContext';

export function TermsPage() {
  const platformFeePercent = DEFAULT_PLATFORM_FEE_BPS / 100;
  const starterIntro = calculateIntroMonthlyPricing('starter');
  const proIntro = calculateIntroMonthlyPricing('pro');
  const starterQuarterly = calculatePlanPricing('starter', 'quarterly');
  const proQuarterly = calculatePlanPricing('pro', 'quarterly');
  const starterYearly = calculatePlanPricing('starter', 'yearly');
  const proYearly = calculatePlanPricing('pro', 'yearly');

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F6] text-[#0D0F12]">
      <MarketingHeader />

      <main className="flex-1">
        <section className="py-14 lg:py-20 bg-white border-b border-[#E5E5E0]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FDE047] text-[#0D0F12] text-xs font-extrabold tracking-wider uppercase">
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              Terms of Service
            </span>
            <h1 className="font-heading text-4xl sm:text-5xl font-extrabold text-[#0D0F12] tracking-tight leading-tight">
              Terms of Service
            </h1>
            <p className="text-sm font-mono text-[#525866]">
              Version {CURRENT_TERMS_VERSION} · Last updated {POLICY_LAST_UPDATED_LABEL}
            </p>
            <div className="rounded-[16px] bg-[#FEFCE8] border border-[#FDE047] p-4 sm:p-5 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#0D0F12] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-sm text-[#0D0F12] leading-relaxed">{LEGAL_DRAFT_NOTICE}</p>
            </div>
          </div>
        </section>

        <section className="py-12 lg:py-16">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                1. Operator Identity &amp; Scope
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                {LEGAL_OPERATOR_IDENTITY_NOTE}
              </p>
              <p className="text-sm text-[#525866] leading-relaxed">
                These draft Terms govern access to and use of HUSTLE HUB, a Nigeria-first digital
                commerce SaaS platform priced in Nigerian Naira (NGN / ₦) that enables independent
                resellers to configure branded storefronts, browse eligible digital product
                categories, and manage orders and subscriptions.
              </p>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                2. Account Registration &amp; Eligibility
              </h2>
              <ul className="list-disc pl-5 space-y-2 text-sm text-[#525866] leading-relaxed">
                <li>
                  You must provide accurate registration details, verify your email address, and
                  keep your login credentials confidential.
                </li>
                <li>
                  Creating an account requires explicit acceptance of these Terms of Service and
                  the{' '}
                  <Link to="/privacy" className="font-semibold text-[#0D0F12] underline">
                    Privacy Policy
                  </Link>
                  . Acceptance records (account ID, timestamp, and policy version) are stored
                  durably.
                </li>
                <li>
                  You are responsible for all activity carried out under your account and any
                  storefront configured under your workspace.
                </li>
              </ul>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                3. Subscription Plans, Pricing &amp; Platform Fee
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                HUSTLE HUB does <strong>not</strong> offer a free reseller subscription plan. Access
                to eligible sales categories requires an active paid subscription plan:
              </p>
              <ul className="list-disc pl-5 space-y-2 text-sm text-[#525866] leading-relaxed">
                <li>
                  <strong>Starter Plan:</strong> {formatNairaCurrency(STARTER_MONTHLY_PRICE_NAIRA)}
                  /month (or {starterQuarterly.formattedTotal} quarterly — save 10%;{' '}
                  {starterYearly.formattedTotal} yearly — 2 months free). Covers Virtual Numbers
                  and Mobile Airtime &amp; Data categories.
                </li>
                <li>
                  <strong>Pro Plan:</strong> {formatNairaCurrency(PRO_MONTHLY_PRICE_NAIRA)}/month
                  (or {proQuarterly.formattedTotal} quarterly — save 10%;{' '}
                  {proYearly.formattedTotal} yearly — 2 months free). Unlocks expanded eligible
                  digital verticals, advanced analytics, and Smart Profit Engine previews.
                </li>
                <li>
                  <strong>Introductory Offer:</strong> Eligible new subscribers receive{' '}
                  {INTRO_MONTHLY_DISCOUNT_PERCENT}% off their first monthly payment only (Starter{' '}
                  {starterIntro.formattedFirstMonthTotal}, Pro {proIntro.formattedFirstMonthTotal}),
                  renewing at standard monthly rates thereafter. This offer does not stack with
                  quarterly or yearly discounts.
                </li>
                <li>
                  <strong>Platform Fee:</strong> Standard platform fee is {platformFeePercent}% on
                  applicable storefront orders, separate from third-party payment processor fees and
                  applicable taxes.
                </li>
              </ul>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                4. Sandbox Mode vs. Live Payments
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                HUSTLE HUB currently operates in <strong>sandbox mode</strong>. Subscription
                checkout, payment verification, order placement, refund records, supplier review
                workflows, and wallet/earnings previews are simulated. No live bank charges,
                real-money settlements, or real-money refunds are executed while sandbox mode is
                active. Live payment processing (planned via Paystack or approved processors) will
                only begin once formally enabled and notified.
              </p>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                5. Cancellation, Renewals &amp; Refunds
              </h2>
              <ul className="list-disc pl-5 space-y-2 text-sm text-[#525866] leading-relaxed">
                <li>
                  Subscribers may cancel renewal at any time from the subscription checkout page.
                  Cancellation stops future renewals and does <strong>not</strong> automatically
                  refund the current billing period.
                </li>
                <li>
                  When renewal is cancelled on an active subscription, paid access continues until
                  the end of the current paid billing period, after which new eligible sales pause
                  while historical orders, billing records, and payment logs remain preserved.
                </li>
                <li>
                  Refund eligibility is governed by our draft{' '}
                  <Link to="/refund-policy" className="font-semibold text-[#0D0F12] underline">
                    Refund Policy
                  </Link>
                  .
                </li>
              </ul>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                6. Marketplace, Supplier &amp; Reseller Responsibilities
              </h2>
              <ul className="list-disc pl-5 space-y-2 text-sm text-[#525866] leading-relaxed">
                <li>
                  Resellers are responsible for accurate storefront descriptions, customer
                  communication, lawful retail pricing, and complying with product eligibility rules.
                </li>
                <li>
                  Suppliers must hold legitimate rights to supply any listed digital products,
                  submit compliance attestations, and pass platform review before listings become
                  eligible for reseller catalogues.
                </li>
                <li>
                  All users must follow the{' '}
                  <Link to="/acceptable-use" className="font-semibold text-[#0D0F12] underline">
                    Acceptable Use Policy
                  </Link>
                  . Prohibited goods and abusive practices may lead to listing rejection, product
                  suspension, or account restrictions.
                </li>
              </ul>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                7. Delivery Limitations &amp; Service Availability
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Digital products, virtual numbers, airtime, and data services depend on third-party
                providers, telecom networks, and technical integrations. HUSTLE HUB does not
                guarantee uninterrupted uptime, zero latency, or universal acceptance of virtual
                numbers by external platforms or services.
              </p>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                8. Suspension, Termination &amp; Intellectual Property
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                We may reject listings, suspend affected products, or restrict/terminate accounts
                for severe or repeated breaches of these Terms or the Acceptable Use Policy, fraud
                risk, or security concerns. All platform branding, software, interface design, and
                original content remain the property of HUSTLE HUB or its respective licensors.
              </p>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                9. Disclaimers, Liability Limits &amp; Governing Law
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                To the extent permitted by applicable Nigerian law (subject to qualified legal
                review), the platform is provided &ldquo;as is&rdquo; and &ldquo;as
                available&rdquo; without warranties of uninterrupted service or guaranteed profit.
                Liability limitations, indemnities, and dispute-resolution clauses are draft terms
                awaiting formal review by qualified Nigerian legal counsel.
              </p>
              <p className="text-sm text-[#525866] leading-relaxed">
                These draft Terms are intended to be governed by the laws of the Federal Republic of
                Nigeria, subject to legal review and confirmation of final operator details.
              </p>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                10. Changes, Complaints &amp; Contact
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                We may update these Terms from time to time and increment the policy version
                identifier shown at the top of this page. For questions, complaints, or disputes,
                email{' '}
                <a
                  href={OFFICIAL_CONTACT_MAILTO}
                  className="font-semibold text-[#0D0F12] underline underline-offset-2"
                >
                  {OFFICIAL_CONTACT_EMAIL}
                </a>
                . Our support response target is {SUPPORT_RESPONSE_TARGET}.
              </p>
            </article>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/privacy"
                className="inline-flex items-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#1F242D] px-6 py-3 text-sm font-semibold transition-colors"
              >
                <span>Read Privacy Policy</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center rounded-full border border-[#E5E5E0] bg-white text-[#0D0F12] hover:bg-[#F8F8F6] px-6 py-3 text-sm font-semibold transition-colors"
              >
                Contact Support
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
