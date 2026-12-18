import React from 'react';
import { Check } from 'lucide-react';
import { HUSTLE_HUB_DOES_ITEMS, YOU_DO_ITEMS } from '../../data/landingContent';

export function YouDoWeDoSection() {
  return (
    <section className="py-16 lg:py-24 bg-[#F8F8F6] border-y border-[#E5E5E0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center space-y-3 mb-12">
          <p className="text-xs font-bold tracking-wider uppercase text-[#525866]">
            Clear Division of Work
          </p>
          <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0D0F12] leading-[1.18]">
            You grow your customers.{' '}
            <span className="inline-block bg-[#FDE047] px-2.5 py-0.5 rounded-[8px] mt-1.5 leading-[1.15]">
              We power the infrastructure.
            </span>
          </h2>
        </div>

        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* LEFT CARD — YOU DO */}
          <div className="rounded-[20px] bg-white border border-[#E5E5E0] p-8 flex flex-col justify-between shadow-[0_2px_10px_rgba(13,15,18,0.03)]">
            <div>
              <div className="flex items-center justify-between gap-3 pb-5 border-b border-[#E5E5E0]">
                <div>
                  <p className="text-xs font-bold tracking-wider uppercase text-[#525866]">
                    Reseller Role
                  </p>
                  <h3 className="font-heading text-2xl font-extrabold text-[#0D0F12] mt-1">
                    YOU DO
                  </h3>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#F8F8F6] text-xs font-semibold text-[#0D0F12]">
                  Storefront &amp; Growth
                </span>
              </div>

              <ul className="mt-6 space-y-4">
                {YOU_DO_ITEMS.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm sm:text-base text-[#0D0F12]">
                    <span className="w-6 h-6 rounded-full bg-[#FDE047] text-[#0D0F12] flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <span className="font-medium leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* RIGHT CARD — HUSTLE HUB */}
          <div className="rounded-[20px] bg-[#0D0F12] text-white p-8 flex flex-col justify-between shadow-[0_12px_32px_-12px_rgba(13,15,18,0.35)]">
            <div>
              <div className="flex items-center justify-between gap-3 pb-5 border-b border-white/15">
                <div>
                  <p className="text-xs font-bold tracking-wider uppercase text-[#FDE047]">
                    Platform Role
                  </p>
                  <h3 className="font-heading text-2xl font-extrabold text-white mt-1">
                    HUSTLE HUB
                  </h3>
                </div>
                <span className="px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-[#FDE047]">
                  Supply &amp; Operations
                </span>
              </div>

              <ul className="mt-6 space-y-4">
                {HUSTLE_HUB_DOES_ITEMS.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm sm:text-base text-white">
                    <span className="w-6 h-6 rounded-full bg-[#FDE047] text-[#0D0F12] flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <span className="font-medium leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
