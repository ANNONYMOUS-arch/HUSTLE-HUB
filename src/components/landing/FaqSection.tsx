import React, { useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { LANDING_FAQ_ITEMS } from '../../data/landingContent';
import { useRouter } from '../../lib/RouterContext';

export function FaqSection() {
  const { navigate } = useRouter();
  const [openFaqId, setOpenFaqId] = useState<string>(LANDING_FAQ_ITEMS[0].id);

  const toggleFaq = (id: string) => {
    setOpenFaqId((prev) => (prev === id ? '' : id));
  };

  return (
    <>
      {/* 11. FAQ */}
      <section id="faq" className="scroll-mt-20 py-16 lg:py-24 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-3 mb-12">
            <p className="text-xs font-bold tracking-wider uppercase text-[#525866]">
              Frequently Asked Questions
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0D0F12]">
              Practical answers before you open your store
            </h2>
          </div>

          <div className="rounded-[20px] bg-[#F8F8F6] border border-[#E5E5E0] divide-y divide-[#E5E5E0]">
            {LANDING_FAQ_ITEMS.map((item) => {
              const isOpen = openFaqId === item.id;
              const panelId = `${item.id}-panel`;
              const buttonId = `${item.id}-button`;

              return (
                <div key={item.id}>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleFaq(item.id)}
                    className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 hover:bg-[#F1F1EC] transition-colors cursor-pointer first:rounded-t-[20px] last:rounded-b-[20px] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#0D0F12]"
                  >
                    <span className="font-heading text-base font-bold text-[#0D0F12]">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#525866] shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      className="px-6 pb-5 text-sm text-[#525866] leading-relaxed"
                    >
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 12. FINAL CTA */}
      <section className="py-16 lg:py-20 bg-[#F8F8F6] border-t border-[#E5E5E0]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-[24px] bg-[#FDE047] text-[#0D0F12] px-6 py-12 sm:px-12 sm:py-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
            <div className="max-w-xl space-y-3">
              <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0D0F12] leading-tight">
                Your digital store starts here.
              </h2>
              <p className="text-base text-[#1F2937] leading-relaxed">
                Build your storefront, explore digital products and start creating your own online
                business.
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-7 py-4 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D0F12]"
            >
              <span>Open Your Store</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
