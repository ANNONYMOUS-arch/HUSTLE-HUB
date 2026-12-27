import React from 'react';
import { AlertCircle, ArrowRight, Ban } from 'lucide-react';
import { MarketingHeader } from '../components/layout/MarketingHeader';
import { MarketingFooter } from '../components/layout/MarketingFooter';
import {
  CURRENT_AUP_VERSION,
  ENFORCEMENT_STEPS,
  LEGAL_DRAFT_NOTICE,
  OFFICIAL_CONTACT_EMAIL,
  OFFICIAL_CONTACT_MAILTO,
  POLICY_LAST_UPDATED_LABEL,
  PROHIBITED_CONTENT_ITEMS,
  SUPPORT_RESPONSE_TARGET,
} from '../data/legalPolicies';
import { Link } from '../lib/RouterContext';

export function AcceptableUsePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F6] text-[#0D0F12]">
      <MarketingHeader />

      <main className="flex-1">
        <section className="py-14 lg:py-20 bg-white border-b border-[#E5E5E0]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FDE047] text-[#0D0F12] text-xs font-extrabold tracking-wider uppercase">
              <Ban className="w-3.5 h-3.5" aria-hidden="true" />
              Acceptable Use Policy
            </span>
            <h1 className="font-heading text-4xl sm:text-5xl font-extrabold text-[#0D0F12] tracking-tight leading-tight">
              Acceptable Use Policy
            </h1>
            <p className="text-sm font-mono text-[#525866]">
              Version {CURRENT_AUP_VERSION} · Last updated {POLICY_LAST_UPDATED_LABEL}
            </p>
            <div className="rounded-[16px] bg-[#FEFCE8] border border-[#FDE047] p-4 sm:p-5 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#0D0F12] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-sm text-[#0D0F12] leading-relaxed">{LEGAL_DRAFT_NOTICE}</p>
            </div>
          </div>
        </section>

        <section className="py-12 lg:py-16">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-4">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                1. Prohibited Products &amp; Activities
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                To protect resellers, customers, suppliers, and payment partners, the following
                products and activities are prohibited on HUSTLE HUB:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {PROHIBITED_CONTENT_ITEMS.map((item) => (
                  <div
                    key={item.title}
                    className="rounded-[14px] bg-[#F8F8F6] border border-[#E5E5E0] p-4 space-y-1.5"
                  >
                    <h3 className="font-heading text-sm font-bold text-[#0D0F12]">{item.title}</h3>
                    <p className="text-sm text-[#525866] leading-relaxed">{item.detail}</p>
                  </div>
                ))}
              </div>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-4">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                2. Proportional Enforcement Direction
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Where a violation is identified or suspected, HUSTLE HUB&rsquo;s intended
                proportional enforcement steps are listed below. Each step clearly distinguishes
                what is currently supported in sandbox code versus policy direction awaiting live
                enforcement tooling.
              </p>
              <ol className="space-y-3">
                {ENFORCEMENT_STEPS.map((item) => (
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
                      <p className="text-xs font-mono text-[#065F46] pt-0.5">
                        Implementation status: {item.currentStatus}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </article>

            <article className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-3">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                3. Notice, Reasons &amp; Appeals
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Where lawful and safe to do so, affected resellers or suppliers should be notified
                with the reason for a listing rejection, product suspension, or account action. An
                automated appeals portal is <strong>not</strong> currently built; appeals are
                handled manually via email.
              </p>
              <p className="text-sm text-[#525866] leading-relaxed">
                To submit an appeal or report suspected abuse, email{' '}
                <a
                  href={`mailto:${OFFICIAL_CONTACT_EMAIL}?subject=${encodeURIComponent('HUSTLE HUB Appeal / Abuse Report')}`}
                  className="font-semibold text-[#0D0F12] underline underline-offset-2"
                >
                  {OFFICIAL_CONTACT_EMAIL}
                </a>
                . Include your account email, relevant product or order reference, and supporting
                context. Initial response target: {SUPPORT_RESPONSE_TARGET}.
              </p>
            </article>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href={OFFICIAL_CONTACT_MAILTO}
                className="inline-flex items-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#1F242D] px-6 py-3 text-sm font-semibold transition-colors"
              >
                <span>Email Appeals &amp; Compliance</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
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
