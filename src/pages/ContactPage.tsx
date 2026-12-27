import React from 'react';
import { ArrowRight, Clock, Mail } from 'lucide-react';
import { MarketingHeader } from '../components/layout/MarketingHeader';
import { MarketingFooter } from '../components/layout/MarketingFooter';
import {
  CONTACT_REQUEST_CATEGORIES,
  OFFICIAL_CONTACT_EMAIL,
  OFFICIAL_CONTACT_MAILTO,
  SUPPORT_RESPONSE_TARGET,
} from '../data/legalPolicies';
import { Link } from '../lib/RouterContext';

export function ContactPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F6] text-[#0D0F12]">
      <MarketingHeader />

      <main className="flex-1">
        <section className="py-14 lg:py-20 bg-white border-b border-[#E5E5E0]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FDE047] text-[#0D0F12] text-xs font-extrabold tracking-wider uppercase">
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              Contact
            </span>
            <h1 className="font-heading text-4xl sm:text-5xl font-extrabold text-[#0D0F12] tracking-tight leading-tight">
              Contact HUSTLE HUB
            </h1>
            <p className="text-base sm:text-lg text-[#525866] leading-relaxed max-w-2xl">
              Reach us directly by email for customer support, general enquiries, privacy and data
              requests, account deletion requests, and supplier or reseller appeals.
            </p>
          </div>
        </section>

        <section className="py-12 lg:py-16">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="rounded-[20px] bg-[#0D0F12] text-white p-7 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#FDE047]">
                  Official Contact Email
                </p>
                <p className="font-mono text-xl sm:text-2xl font-bold break-all">
                  {OFFICIAL_CONTACT_EMAIL}
                </p>
                <p className="inline-flex items-start gap-2 text-sm text-[#D1D5DB]">
                  <Clock className="w-4 h-4 shrink-0 mt-0.5 text-[#FDE047]" aria-hidden="true" />
                  <span>
                    Response target: {SUPPORT_RESPONSE_TARGET}. This is a target, not a guaranteed
                    service-level agreement.
                  </span>
                </p>
              </div>
              <a
                href={OFFICIAL_CONTACT_MAILTO}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FDE047] text-[#0D0F12] hover:bg-[#FACC15] px-7 py-3.5 text-sm font-bold transition-colors shrink-0"
              >
                <span>Send an Email</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>

            <div className="space-y-4">
              <h2 className="font-heading text-2xl font-extrabold text-[#0D0F12]">
                Approved Request Categories
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {CONTACT_REQUEST_CATEGORIES.map((category) => (
                  <article
                    key={category.title}
                    className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <h3 className="font-heading text-base font-extrabold text-[#0D0F12]">
                        {category.title}
                      </h3>
                      <p className="text-sm text-[#525866] leading-relaxed">
                        {category.description}
                      </p>
                    </div>
                    <a
                      href={`mailto:${OFFICIAL_CONTACT_EMAIL}?subject=${encodeURIComponent(category.subjectPrefix)}`}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D0F12] hover:underline underline-offset-2"
                    >
                      <span>Email about this</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </article>
                ))}
              </div>
            </div>

            <div className="rounded-[20px] bg-white border border-[#E5E5E0] p-6 sm:p-8 space-y-4">
              <h2 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                Helpful Resources Before You Write
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Email is currently our only published official contact channel. Review these pages
                for immediate answers:
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/help"
                  className="inline-flex items-center rounded-full border border-[#E5E5E0] bg-[#F8F8F6] hover:bg-[#EFEFEA] px-5 py-2.5 text-sm font-semibold text-[#0D0F12] transition-colors"
                >
                  Help Centre
                </Link>
                <Link
                  to="/privacy"
                  className="inline-flex items-center rounded-full border border-[#E5E5E0] bg-[#F8F8F6] hover:bg-[#EFEFEA] px-5 py-2.5 text-sm font-semibold text-[#0D0F12] transition-colors"
                >
                  Privacy &amp; Deletion Procedure
                </Link>
                <Link
                  to="/refund-policy"
                  className="inline-flex items-center rounded-full border border-[#E5E5E0] bg-[#F8F8F6] hover:bg-[#EFEFEA] px-5 py-2.5 text-sm font-semibold text-[#0D0F12] transition-colors"
                >
                  Refund Policy
                </Link>
                <Link
                  to="/acceptable-use"
                  className="inline-flex items-center rounded-full border border-[#E5E5E0] bg-[#F8F8F6] hover:bg-[#EFEFEA] px-5 py-2.5 text-sm font-semibold text-[#0D0F12] transition-colors"
                >
                  Acceptable Use Policy
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
