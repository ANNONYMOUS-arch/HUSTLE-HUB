import React from 'react';
import {
  ArrowRight,
  Gamepad2,
  Gift,
  Mail,
  Megaphone,
  Phone,
  Plane,
  Shield,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useRouter } from '../../lib/RouterContext';

interface CatalogueCategoryCard {
  id: string;
  name: string;
  accessLabel: 'Starter + Pro' | 'Pro';
  description: string;
  examples: string;
  icon: React.ComponentType<{ className?: string }>;
}

const CATALOGUE_CATEGORIES: CatalogueCategoryCard[] = [
  {
    id: 'cat-virtual-numbers',
    name: 'Virtual numbers',
    accessLabel: 'Starter + Pro',
    description: 'Authorised local and international virtual phone numbers for business routing and verification.',
    examples: 'US, UK & regional business lines',
    icon: Phone,
  },
  {
    id: 'cat-mobile-airtime-data',
    name: 'Mobile airtime and data',
    accessLabel: 'Starter + Pro',
    description: 'Instant prepaid mobile airtime recharges and everyday carrier data bundles for customers.',
    examples: 'MTN, Airtel, Glo & regional top-ups',
    icon: Smartphone,
  },
  {
    id: 'cat-social-media',
    name: 'Social media services',
    accessLabel: 'Pro',
    description: 'Authorised creator scheduling seats, campaign kits, and legitimate brand growth packages.',
    examples: 'Creator suites & management tools',
    icon: Megaphone,
  },
  {
    id: 'cat-gaming-products',
    name: 'Gaming products',
    accessLabel: 'Pro',
    description: 'Official publisher game credits, expansion passes, and authorised console top-up vouchers.',
    examples: 'Official game credits & passes',
    icon: Gamepad2,
  },
  {
    id: 'cat-digital-gift-cards',
    name: 'Digital gift cards',
    accessLabel: 'Pro',
    description: 'Legitimate retail, app store, and entertainment digital gift cards delivered as clean codes.',
    examples: 'Retail, streaming & store vouchers',
    icon: Gift,
  },
  {
    id: 'cat-usa-esim',
    name: 'USA eSIM services',
    accessLabel: 'Pro',
    description: 'Prepaid USA travel data eSIM packages delivered with fast QR activation for travellers.',
    examples: '5GB, 10GB & unlimited travel plans',
    icon: Plane,
  },
  {
    id: 'cat-email-services',
    name: 'Email services',
    accessLabel: 'Pro',
    description: 'Professional custom-domain email mailboxes and workspace inbox seats for growing teams.',
    examples: 'Custom domain business inboxes',
    icon: Mail,
  },
  {
    id: 'cat-proxy-services',
    name: 'Proxy services',
    accessLabel: 'Pro',
    description: 'Permitted commercial static IPs and network routes from authorised providers for QA and testing.',
    examples: 'Authorised QA & routing endpoints',
    icon: Shield,
  },
];

export function ProductCatalogueSection() {
  const { navigate } = useRouter();

  return (
    <section
      id="products"
      className="scroll-mt-20 py-16 lg:py-24 bg-[#F8F8F6] border-y border-[#E5E5E0]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-bold tracking-wider uppercase text-[#525866]">
              Product Catalogue
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0D0F12]">
              Eight digital product categories built for clear store discovery
            </h2>
            <p className="text-base text-[#525866] leading-relaxed">
              Every category clearly shows its plan eligibility—so entrepreneurs know what launches on
              Starter and what expands when upgrading to Pro.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/marketplace')}
            className="inline-flex items-center gap-2 rounded-full bg-white border border-[#E5E5E0] hover:border-[#0D0F12] text-[#0D0F12] px-5 py-2.5 text-sm font-semibold transition-colors self-start lg:self-auto whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Explore Full Marketplace Demo</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {CATALOGUE_CATEGORIES.map((category) => {
            const Icon = category.icon;
            const isStarterAndPro = category.accessLabel === 'Starter + Pro';
            return (
              <div
                key={category.id}
                className={`rounded-[18px] p-6 flex flex-col justify-between space-y-5 border transition-colors ${
                  isStarterAndPro
                    ? 'bg-[#FEFCE8] border-[#FDE047]'
                    : 'bg-white border-[#E5E5E0]'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className={`w-11 h-11 rounded-[12px] flex items-center justify-center shrink-0 ${
                        isStarterAndPro ? 'bg-[#FDE047] text-[#0D0F12]' : 'bg-[#F8F8F6] text-[#0D0F12]'
                      }`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide whitespace-nowrap ${
                        isStarterAndPro
                          ? 'bg-[#0D0F12] text-[#FDE047]'
                          : 'bg-[#0D0F12] text-white'
                      }`}
                    >
                      {category.accessLabel}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="font-heading text-lg font-bold text-[#0D0F12]">
                      {category.name}
                    </h3>
                    <p className="text-xs text-[#525866] leading-relaxed">
                      {category.description}
                    </p>
                  </div>
                </div>

                <p className="text-[11px] font-medium text-[#0D0F12] pt-3 border-t border-[#E5E5E0]/80">
                  {category.examples}
                </p>
              </div>
            );
          })}
        </div>

        {/* Acceptable-use safeguard */}
        <div className="rounded-[18px] bg-white border border-[#E5E5E0] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-[#0D0F12] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <p className="text-xs text-[#525866] leading-relaxed">
              <strong className="text-[#0D0F12]">Authorised Products Only:</strong> Proxy, email,
              virtual number, and gift card listings are curated strictly from legitimate commercial
              providers for lawful customer and business use.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-[#525866] whitespace-nowrap shrink-0">
            Compliance Standard
          </span>
        </div>
      </div>
    </section>
  );
}
