import React from 'react';
import { AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react';
import { MarketingHeader } from '../components/layout/MarketingHeader';
import { MarketingFooter } from '../components/layout/MarketingFooter';
import {
  CURRENT_PRIVACY_VERSION,
  DATA_DELETION_WORKFLOW_STEPS,
  LEGAL_DRAFT_NOTICE,
  LEGAL_OPERATOR_IDENTITY_NOTE,
  LOCAL_STORAGE_DISCLOSURES,
  OFFICIAL_CONTACT_EMAIL,
  OFFICIAL_CONTACT_MAILTO,
  POLICY_LAST_UPDATED_LABEL,
  SUPPORT_RESPONSE_TARGET,
} from '../data/legalPolicies';
import { Link } from '../lib/RouterContext';

export function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F6] text-[#0D0F12]">
      <MarketingHeader />

      <main className="flex-1">
        <section className="py-14 lg:py-20 bg-white border-b border-[#E5E5E0]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FDE047] text-[#0D0F12] text-xs font-extrabold tracking-wider uppercase">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Privacy Policy
            </span>
            <h1 className="font-heading text-4xl sm:text-5xl font-extrabold text-[#0D0F12] tracking-tight leading-tight">
              Privacy Policy (NDPA 2023 Draft)
            </h1>
            <p className="text-sm font-mono text-[#525866]">
              Version {CURRENT_PRIVACY_VERSION} · Last updated {POLICY_LAST_UPDATED_LABEL}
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
                1. Framework &amp; Operator Status
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                This draft Privacy Policy is prepared with reference to the{' '}
                <strong>Nigeria Data Protection Act 2023 (NDPA)</strong> as the proposed primary
                privacy framework for HUSTLE HUB&rsquo;s Nigeria-first launch. International
                expansion privacy addenda are deferred until applicable markets are launched.
              </p>
              <p className="text-sm text-[#525866] leading-relaxed">
                {LEGAL_OPERATOR_IDENTITY_NOTE}
              </p>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                2. Personal Data &amp; Platform Records Processed
              </h2>
              <ul className="list-disc pl-5 space-y-2 text-sm text-[#525866] leading-relaxed">
                <li>
                  <strong>Authentication &amp; Profiles:</strong> Email address, display name,
                  account UID, email verification status, role, onboarding state, and durable policy
                  acceptance records (<span className="font-mono text-xs">policyAcceptances</span>).
                </li>
                <li>
                  <strong>Storefronts &amp; Reseller Configuration:</strong> Store name, URL slug,
                  theme preferences, logo uploads, contact email/phone fields entered for a store,
                  pricing markups, and selected catalogue items.
                </li>
                <li>
                  <strong>Suppliers:</strong> Business name, contact email, contact phone, supported
                  categories, compliance attestations, and review status records.
                </li>
                <li>
                  <strong>Orders &amp; Customer Records:</strong> Order items, amounts, payment
                  references, fulfilment status, and customer details associated with storefront
                  orders and CRM records.
                </li>
                <li>
                  <strong>Subscriptions, Wallet &amp; Withdrawals:</strong> Plan selection, billing
                  period, subscription status, cancellation timestamps, payment verification
                  references, ledger entries, and withdrawal records.{' '}
                  <strong>Raw payment card details are not stored on HUSTLE HUB servers.</strong>
                </li>
                <li>
                  <strong>Referrals &amp; Audit/Security Logs:</strong> Referral attribution
                  records, promo redemption hashes, and immutable audit logs used to prevent fraud
                  and verify financial/security events.
                </li>
                <li>
                  <strong>Transient IP Handling:</strong> IP addresses may be processed transiently
                  in memory by server rate-limiting middleware to protect endpoints against abuse;
                  they are not permanently stored in application Firestore documents by design.
                </li>
              </ul>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                3. Browser Local Storage &amp; Cookies
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                HUSTLE HUB does not set custom first-party tracking cookies in its application code.
                Firebase Authentication manages its own session state in the browser. Application
                code currently uses the following <span className="font-mono text-xs">localStorage</span> keys:
              </p>
              <div className="rounded-[14px] bg-[#F8F8F6] border border-[#E5E5E0] divide-y divide-[#E5E5E0]">
                {LOCAL_STORAGE_DISCLOSURES.map((entry) => (
                  <div key={entry.key} className="p-4 space-y-1">
                    <p className="font-mono text-xs font-bold text-[#0D0F12]">{entry.key}</p>
                    <p className="text-sm text-[#525866] leading-relaxed">{entry.purpose}</p>
                  </div>
                ))}
              </div>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                4. Third-Party Services &amp; Infrastructure
              </h2>
              <ul className="list-disc pl-5 space-y-2 text-sm text-[#525866] leading-relaxed">
                <li>
                  <strong>Firebase Authentication &amp; Cloud Firestore (Google Cloud):</strong>{' '}
                  Used for account authentication, email verification, access rules, and structured
                  application data storage.
                </li>
                <li>
                  <strong>Paystack (Sandbox / Planned Payment Processor):</strong> Used as the
                  recommended payment gateway architecture for Nigerian Naira transactions and
                  HMAC-verified webhooks. Live real-money charging is not yet active.
                </li>
              </ul>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                5. Security, Retention &amp; Historical Order Notice
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Access controls rely on Firebase Authentication, server-side token verification,
                role checks, input validation, rate limiting, and Firestore security rules. No
                online system can guarantee absolute security.
              </p>
              <p className="text-sm text-[#525866] leading-relaxed">
                Financial, payment verification, ledger, promo-redemption, and audit records are
                retained where required for accounting, fraud prevention, dispute handling, or
                legal obligations.{' '}
                <strong>
                  Important technical limitation: even where a reseller customer CRM profile (
                  <span className="font-mono text-xs">customerRecords</span>) is anonymised,
                  historical order documents (
                  <span className="font-mono text-xs">orders/&#123;orderId&#125;</span>) may still
                  retain personal information associated with that order.
                </strong>
              </p>
            </article>

            <article
              id="data-deletion"
              className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-4"
            >
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                6. Your Rights &amp; Email-Based Data Access / Account Deletion Procedure
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Subject to applicable Nigerian law (NDPA 2023), you may request access to,
                correction of, or deletion of eligible personal data, or raise a privacy complaint.{' '}
                <strong>
                  Automated self-service data export and instant self-service account deletion are
                  not currently available.
                </strong>{' '}
                All requests are handled manually via email to{' '}
                <a
                  href={OFFICIAL_CONTACT_MAILTO}
                  className="font-semibold text-[#0D0F12] underline underline-offset-2"
                >
                  {OFFICIAL_CONTACT_EMAIL}
                </a>
                .
              </p>
              <ol className="space-y-3">
                {DATA_DELETION_WORKFLOW_STEPS.map((item) => (
                  <li
                    key={item.step}
                    className="flex items-start gap-3 rounded-[14px] bg-[#F8F8F6] border border-[#E5E5E0] p-4"
                  >
                    <span className="w-7 h-7 rounded-full bg-[#0D0F12] text-[#FDE047] font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {item.step}
                    </span>
                    <div className="space-y-1">
                      <h3 className="font-heading text-sm font-bold text-[#0D0F12]">
                        {item.title}
                      </h3>
                      <p className="text-sm text-[#525866] leading-relaxed">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="text-xs text-[#525866]">
                We do not promise instant deletion or deletion of records that must be retained for
                legal, financial, accounting, fraud-prevention, or security reasons. Initial reply
                target: {SUPPORT_RESPONSE_TARGET}.
              </p>
            </article>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href={`mailto:${OFFICIAL_CONTACT_EMAIL}?subject=${encodeURIComponent('HUSTLE HUB Privacy / Data Request')}`}
                className="inline-flex items-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#1F242D] px-6 py-3 text-sm font-semibold transition-colors"
              >
                <span>Submit a Privacy Request</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
              <Link
                to="/contact"
                className="inline-flex items-center rounded-full border border-[#E5E5E0] bg-white text-[#0D0F12] hover:bg-[#F8F8F6] px-6 py-3 text-sm font-semibold transition-colors"
              >
                Contact Page
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
