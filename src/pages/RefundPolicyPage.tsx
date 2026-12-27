import React from 'react';
import { AlertCircle, ArrowRight, RotateCcw } from 'lucide-react';
import { MarketingHeader } from '../components/layout/MarketingHeader';
import { MarketingFooter } from '../components/layout/MarketingFooter';
import {
  CURRENT_REFUND_POLICY_VERSION,
  LEGAL_DRAFT_NOTICE,
  OFFICIAL_CONTACT_EMAIL,
  OFFICIAL_CONTACT_MAILTO,
  POLICY_LAST_UPDATED_LABEL,
  REFUND_PROCESSING_TARGET,
  SUPPORT_RESPONSE_TARGET,
} from '../data/legalPolicies';
import { Link } from '../lib/RouterContext';

const CATEGORY_REFUND_GUIDANCE: ReadonlyArray<{
  category: string;
  guidance: string;
}> = [
  {
    category: 'Platform Subscriptions (Starter & Pro)',
    guidance:
      'Cancelling a subscription stops future renewals and does not automatically refund the current paid billing period. Paid access continues until the end of the current period. Verified billing errors or exceptional cases may be reviewed individually.',
  },
  {
    category: 'Digital Products & Gift Cards',
    guidance:
      'Delivered digital codes, keys, or redeemed assets are generally unsuitable for automatic return. Failed deliveries or verified technical fulfilment errors are reviewed individually.',
  },
  {
    category: 'Virtual Numbers',
    guidance:
      'Virtual number availability and external platform acceptance are not universally guaranteed. Refunds are not automatic and are considered only for verified delivery or technical failures.',
  },
  {
    category: 'Mobile Airtime & Data',
    guidance:
      'Confirmed airtime or data deliveries to a submitted phone number generally cannot be reversed once completed by a telecom operator. Verified failed deliveries are reviewed individually.',
  },
  {
    category: 'Marketplace Orders',
    guidance:
      'Marketplace orders involve reseller and supplier fulfilment records. Disputed or failed orders are reviewed on transaction evidence and fulfilment logs.',
  },
  {
    category: 'Withdrawals & Payouts',
    guidance:
      'Completed payout transfers cannot be reversed as refunds. Disputed balances or suspected fraud/abuse scenarios are subject to manual review and reconciliation.',
  },
];

const UNRESOLVED_REFUND_ITEMS = [
  'Fixed refund request submission window (to be determined after legal and provider review).',
  'Final allocation of third-party payment processor fees on approved live refunds.',
  'Partial vs. full refund rules for partially fulfilled or bundled orders.',
  'Formal chargeback evidence and dispute escalation timelines with live payment processors.',
  'Exact live-launch payout reversal and disputed-balance hold procedures.',
];

export function RefundPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F6] text-[#0D0F12]">
      <MarketingHeader />

      <main className="flex-1">
        <section className="py-14 lg:py-20 bg-white border-b border-[#E5E5E0]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FDE047] text-[#0D0F12] text-xs font-extrabold tracking-wider uppercase">
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Refund Policy
            </span>
            <h1 className="font-heading text-4xl sm:text-5xl font-extrabold text-[#0D0F12] tracking-tight leading-tight">
              Refund Policy
            </h1>
            <p className="text-sm font-mono text-[#525866]">
              Version {CURRENT_REFUND_POLICY_VERSION} · Last updated {POLICY_LAST_UPDATED_LABEL}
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
                1. Sandbox Notice
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                HUSTLE HUB currently operates in <strong>sandbox mode</strong>. Payments and refund
                records created inside the platform today are simulated test records and do{' '}
                <strong>not</strong> transfer real money. No real-money refund is triggered by a
                sandbox refund workflow.
              </p>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                2. General Refund Approach
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Refunds are <strong>not automatic or guaranteed</strong>, and not all digital
                products or services are eligible for refunds. Refund requests are reviewed
                individually for:
              </p>
              <ul className="list-disc pl-5 space-y-2 text-sm text-[#525866] leading-relaxed">
                <li>Failed deliveries where a paid order was not fulfilled.</li>
                <li>Verified technical failures caused by platform or integration errors.</li>
                <li>Exceptional cases assessed on supporting transaction and audit evidence.</li>
              </ul>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-4">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                3. Category-Specific Considerations
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {CATEGORY_REFUND_GUIDANCE.map((item) => (
                  <div
                    key={item.category}
                    className="rounded-[14px] bg-[#F8F8F6] border border-[#E5E5E0] p-4 space-y-1.5"
                  >
                    <h3 className="font-heading text-sm font-bold text-[#0D0F12]">
                      {item.category}
                    </h3>
                    <p className="text-sm text-[#525866] leading-relaxed">{item.guidance}</p>
                  </div>
                ))}
              </div>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                4. Future Live Refund Processing Target
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Once live payments are enabled, the target processing timeframe for approved
                refunds is <strong>{REFUND_PROCESSING_TARGET}</strong>. This timeframe is a{' '}
                <strong>target, not a guarantee</strong>, as actual settlement timing depends on
                payment processors and receiving banks.
              </p>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                5. Unresolved Policy Details Requiring Review
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                The following refund parameters have not yet been finalised and remain open pending
                business-owner decisions and qualified Nigerian legal review before live launch:
              </p>
              <ul className="list-disc pl-5 space-y-2 text-sm text-[#525866] leading-relaxed">
                {UNRESOLVED_REFUND_ITEMS.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                6. How to Request a Review
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                To ask about a failed delivery, billing error, or disputed order, email{' '}
                <a
                  href={OFFICIAL_CONTACT_MAILTO}
                  className="font-semibold text-[#0D0F12] underline underline-offset-2"
                >
                  {OFFICIAL_CONTACT_EMAIL}
                </a>{' '}
                with your account email, order or payment reference, and a brief summary. Initial
                response target: {SUPPORT_RESPONSE_TARGET}.
              </p>
            </article>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#1F242D] px-6 py-3 text-sm font-semibold transition-colors"
              >
                <span>Contact Support</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/terms"
                className="inline-flex items-center rounded-full border border-[#E5E5E0] bg-white text-[#0D0F12] hover:bg-[#F8F8F6] px-6 py-3 text-sm font-semibold transition-colors"
              >
                View Terms of Service
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
