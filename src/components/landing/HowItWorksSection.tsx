import React from 'react';
import { ArrowUpRight, CheckCircle2, Palette, Share2, Store } from 'lucide-react';
import { HOW_IT_WORKS_STEPS } from '../../data/landingContent';

function StepIllustration({ stepNumber }: { stepNumber: string }) {
  if (stepNumber === '01') {
    return (
      <div className="rounded-[16px] bg-[#F8F8F6] p-4 space-y-3" aria-hidden="true">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D0F12]">
            <Store className="w-3.5 h-3.5" />
            kemi.hustlehub.app
          </span>
          <span className="px-2 py-0.5 rounded-full bg-[#FDE047] text-[#0D0F12] text-[10px] font-bold">
            Live Layout
          </span>
        </div>
        <div className="flex items-center gap-2 pt-1">
          <Palette className="w-3.5 h-3.5 text-[#525866]" />
          <span className="w-5 h-5 rounded-full bg-[#0D0F12]" />
          <span className="w-5 h-5 rounded-full bg-[#FDE047]" />
          <span className="w-5 h-5 rounded-full bg-[#10B981]" />
          <span className="text-[11px] text-[#525866] ml-auto">Custom Store Brand</span>
        </div>
      </div>
    );
  }

  if (stepNumber === '02') {
    return (
      <div className="rounded-[16px] bg-[#F8F8F6] p-4 space-y-3" aria-hidden="true">
        <div className="flex items-center justify-between text-xs font-semibold text-[#0D0F12]">
          <span className="inline-flex items-center gap-1.5">
            <Share2 className="w-3.5 h-3.5" />
            Share Store Link
          </span>
          <ArrowUpRight className="w-3.5 h-3.5 text-[#525866]" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {HOW_IT_WORKS_STEPS[1].channels?.map((channel) => (
            <span
              key={channel}
              className="px-2.5 py-1 rounded-full bg-white border border-[#E5E5E0] text-xs font-medium text-[#0D0F12]"
            >
              {channel}
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[16px] bg-[#F8F8F6] p-4 space-y-2.5" aria-hidden="true">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-[#0D0F12]">Order → Supply → Profit</span>
        <CheckCircle2 className="w-4 h-4 text-[#0D0F12]" />
      </div>
      <div className="flex items-center justify-between text-xs bg-white rounded-[10px] px-3 py-2 border border-[#E5E5E0]">
        <span className="text-[#525866]">Demo Order #4092</span>
        <span className="font-mono font-bold text-[#0D0F12] tabular-nums">+₦2,400 margin</span>
      </div>
    </div>
  );
}

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 py-16 lg:py-24 bg-[linear-gradient(135deg,#EFF6FF_0%,#DBEAFE_100%)] border-b border-[#BFDBFE]/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-3 mb-12">
          <p className="text-xs font-bold tracking-wider uppercase text-[#1D4ED8]">
            How It Works
          </p>
          <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0D0F12]">
            Three simple steps to launch your digital store
          </h2>
          <p className="text-base text-[#334155] leading-relaxed">
            Focus on sharing your storefront and serving customers while HUSTLE HUB powers the
            catalog and order infrastructure.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {HOW_IT_WORKS_STEPS.map((step) => (
            <div
              key={step.stepNumber}
              className="rounded-[20px] bg-white border border-[#BFDBFE]/90 p-7 flex flex-col justify-between space-y-6 shadow-[0_10px_28px_-16px_rgba(29,78,216,0.16)]"
            >
              <div className="space-y-4">
                <div className="inline-flex items-center justify-center w-11 h-11 rounded-[12px] bg-[#FDE047] font-heading text-base font-extrabold text-[#0D0F12] tabular-nums">
                  {step.stepNumber}
                </div>
                <h3 className="font-heading text-xl font-bold text-[#0D0F12]">
                  {step.title}
                </h3>
                <p className="text-sm text-[#525866] leading-relaxed">
                  {step.description}
                </p>
              </div>

              <StepIllustration stepNumber={step.stepNumber} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
