import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
} from 'lucide-react';
import { formatNairaCurrency } from '../../data/pricing';
import { useRouter } from '../../lib/RouterContext';

interface StorefrontDemoItem {
  id: string;
  name: string;
  category:
    | 'Mobile airtime and data'
    | 'Virtual numbers'
    | 'USA eSIM services'
    | 'Digital gift cards';
  description: string;
  deliveryLabel: string;
  priceNaira: number;
  planBadge: 'Starter + Pro' | 'Pro';
}

const STOREFRONT_ITEMS: StorefrontDemoItem[] = [
  {
    id: 'sf-airtime-5gb',
    name: 'MTN 5GB Monthly Data Bundle',
    category: 'Mobile airtime and data',
    description:
      'Fast prepaid data top-up delivered directly to any supported Nigerian mobile line.',
    deliveryLabel: 'Instant delivery',
    priceNaira: 2200,
    planBadge: 'Starter + Pro',
  },
  {
    id: 'sf-virtual-us',
    name: 'US Business Virtual Number',
    category: 'Virtual numbers',
    description:
      'Dedicated local US business line for customer calls, WhatsApp Business, and support.',
    deliveryLabel: '30-day active line',
    priceNaira: 8500,
    planBadge: 'Starter + Pro',
  },
  {
    id: 'sf-usa-esim',
    name: 'USA 10GB Travel eSIM Plan',
    category: 'USA eSIM services',
    description: 'High-speed USA data coverage for 30 days with instant QR profile setup.',
    deliveryLabel: 'Instant QR code',
    priceNaira: 28000,
    planBadge: 'Pro',
  },
  {
    id: 'sf-gift-card',
    name: 'CloudPlay $25 Digital Gift Card',
    category: 'Digital gift cards',
    description: 'Authorised digital store voucher code sent cleanly to the buyer email address.',
    deliveryLabel: 'Official digital code',
    priceNaira: 39500,
    planBadge: 'Pro',
  },
];

const CATEGORIES = [
  'All',
  'Mobile airtime and data',
  'Virtual numbers',
  'USA eSIM services',
  'Digital gift cards',
] as const;

export function StorefrontPreviewSection() {
  const { navigate } = useRouter();
  const [activeCategory, setActiveCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [selectedItem, setSelectedItem] = useState<StorefrontDemoItem | null>(null);
  const [buyerEmail, setBuyerEmail] = useState('tunde.bello@example.com');
  const [confirmedOrderRef, setConfirmedOrderRef] = useState<string | null>(null);

  const visibleItems = useMemo(() => {
    if (activeCategory === 'All') return STOREFRONT_ITEMS;
    return STOREFRONT_ITEMS.filter((item) => item.category === activeCategory);
  }, [activeCategory]);

  const handleBuyClick = (item: StorefrontDemoItem) => {
    setSelectedItem(item);
    setConfirmedOrderRef(null);
  };

  const handleConfirmSampleOrder = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedItem) return;
    setConfirmedOrderRef(`DEMO-${selectedItem.id.slice(-4).toUpperCase()}-842`);
  };

  return (
    <section
      id="storefront-preview"
      className="scroll-mt-20 py-16 lg:py-24 bg-[linear-gradient(135deg,#EFF6FF_0%,#DBEAFE_100%)] border-y border-[#BFDBFE]/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Heading */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-bold tracking-wider uppercase text-[#1D4ED8]">
              Storefront Preview
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0D0F12] text-balance">
              What your customers experience when they visit your shop
            </h2>
            <p className="text-base text-[#334155] leading-relaxed">
              Every reseller gets an independent, mobile-first online shop with their own branding,
              Naira pricing, and clean checkout flow. Try clicking{' '}
              <strong className="text-[#0D0F12]">Buy</strong> on any product below.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/store-builder')}
            className="inline-flex items-center gap-2 rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-5 py-2.5 text-sm font-semibold transition-colors self-start lg:self-auto whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Store className="w-4 h-4 text-[#FDE047]" aria-hidden="true" />
            <span>Customise in Store Builder</span>
          </button>
        </div>

        {/* Realistic Independent Storefront Frame */}
        <div className="rounded-[26px] bg-white/75 backdrop-blur-xs border border-[#BFDBFE] p-3 sm:p-6 shadow-[0_18px_44px_-18px_rgba(30,64,175,0.18)]">
          {/* Browser-style Storefront Bar */}
          <div className="rounded-[20px] bg-white border border-[#E2E8F0] overflow-hidden">
            {/* Storefront Header */}
            <div className="px-5 py-4 bg-[#0D0F12] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  aria-hidden="true"
                  className="w-10 h-10 rounded-[12px] bg-[#FDE047] text-[#0D0F12] font-heading font-extrabold text-sm flex items-center justify-center shrink-0"
                >
                  ZT
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-heading text-base font-bold text-white truncate">
                      Zara Telecom &amp; Digital
                    </p>
                    <span className="px-2 py-0.5 rounded-full bg-white/15 text-[#FDE047] text-[10px] font-bold whitespace-nowrap">
                      Demo Storefront
                    </span>
                  </div>
                  <p className="text-xs font-mono text-[#A1A7B3] truncate">
                    zara-digital.hustlehub.app · Fast digital delivery
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-[#D1D5DB] shrink-0">
                <ShieldCheck className="w-4 h-4 text-[#FDE047]" aria-hidden="true" />
                <span>Verified Storefront Layout Preview</span>
              </div>
            </div>

            {selectedItem ? (
              /* Interactive Sample Order / Confirmation View */
              <div className="p-5 sm:p-8 max-w-2xl mx-auto space-y-6">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedItem(null);
                    setConfirmedOrderRef(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#525866] hover:text-[#0D0F12] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Back to Shop</span>
                </button>

                {confirmedOrderRef ? (
                  <div
                    role="status"
                    className="rounded-[20px] bg-[#FEFCE8] border border-[#FDE047] p-6 sm:p-8 space-y-4 text-center"
                  >
                    <div className="w-12 h-12 rounded-full bg-[#0D0F12] text-[#FDE047] flex items-center justify-center mx-auto">
                      <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#0D0F12]">
                        Sample Order Confirmation (Demo Only)
                      </p>
                      <h3 className="font-heading text-2xl font-extrabold text-[#0D0F12]">
                        Order {confirmedOrderRef} Previewed
                      </h3>
                      <p className="text-sm text-[#525866]">
                        {selectedItem.name} ({formatNairaCurrency(selectedItem.priceNaira)}) for{' '}
                        <span className="font-medium text-[#0D0F12]">
                          {buyerEmail || 'customer@example.com'}
                        </span>
                        .
                      </p>
                    </div>
                    <p className="text-xs text-[#525866] pt-2 border-t border-[#E5DFB0]">
                      No real payment or live product delivery occurred. This step demonstrates how
                      customers complete orders on your store.
                    </p>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedItem(null);
                          setConfirmedOrderRef(null);
                        }}
                        className="inline-flex items-center justify-center rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-6 py-2.5 text-xs font-semibold cursor-pointer"
                      >
                        Browse More Store Products
                      </button>
                    </div>
                  </div>
                ) : (
                  <form
                    onSubmit={handleConfirmSampleOrder}
                    className="rounded-[20px] bg-[#F8FAFC] border border-[#E2E8F0] p-6 space-y-5"
                  >
                    <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                          {selectedItem.category}
                        </span>
                        <h3 className="font-heading text-xl font-extrabold text-[#0D0F12] mt-0.5">
                          {selectedItem.name}
                        </h3>
                        <p className="text-xs text-[#525866] mt-1">{selectedItem.description}</p>
                      </div>
                      <span className="font-mono text-lg font-extrabold text-[#0D0F12] tabular-nums shrink-0">
                        {formatNairaCurrency(selectedItem.priceNaira)}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="demo-buyer-email"
                        className="block text-xs font-semibold text-[#0D0F12]"
                      >
                        Delivery Email (Demo Input)
                      </label>
                      <input
                        id="demo-buyer-email"
                        type="email"
                        required
                        value={buyerEmail}
                        onChange={(e) => setBuyerEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-[10px] text-[#0D0F12] focus:outline-2 focus:outline-[#0D0F12]"
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      <span className="text-xs text-[#525866]">
                        Demonstration checkout preview — no real charge
                      </span>
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FDE047] text-[#0D0F12] hover:bg-[#FACC15] px-6 py-3 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                        <span>
                          Complete Sample Order · {formatNairaCurrency(selectedItem.priceNaira)}
                        </span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              /* Storefront Product Browse View */
              <div className="p-5 sm:p-7 space-y-6">
                {/* Category Filter Tabs */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div
                    className="flex flex-wrap items-center gap-2"
                    role="group"
                    aria-label="Filter storefront preview products"
                  >
                    {CATEGORIES.map((category) => {
                      const active = activeCategory === category;
                      return (
                        <button
                          key={category}
                          type="button"
                          onClick={() => setActiveCategory(category)}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-[#0D0F12] text-white'
                              : 'bg-[#F1F5F9] text-[#334155] hover:text-[#0D0F12] border border-[#E2E8F0]'
                          }`}
                        >
                          {category}
                        </button>
                      );
                    })}
                  </div>

                  <span className="text-xs text-[#1D4ED8] font-medium inline-flex items-center gap-1.5 shrink-0">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    Sample customer storefront
                  </span>
                </div>

                {/* Customer Product Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {visibleItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-[16px] bg-[#F8FAFC] border border-[#E2E8F0] p-5 flex flex-col justify-between space-y-4 hover:border-[#1D4ED8]/40 transition-colors"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#525866] truncate">
                            {item.category}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                              item.planBadge === 'Starter + Pro'
                                ? 'bg-[#FDE047] text-[#0D0F12]'
                                : 'bg-[#0D0F12] text-white'
                            }`}
                          >
                            {item.planBadge}
                          </span>
                        </div>

                        <h3 className="font-heading text-base font-bold text-[#0D0F12] leading-snug">
                          {item.name}
                        </h3>

                        <p className="text-xs text-[#525866] leading-relaxed">
                          {item.description}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-3">
                        <div>
                          <p className="font-mono text-base font-extrabold text-[#0D0F12] tabular-nums">
                            {formatNairaCurrency(item.priceNaira)}
                          </p>
                          <p className="text-[11px] text-[#525866]">{item.deliveryLabel}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleBuyClick(item)}
                          className="inline-flex items-center justify-center rounded-full bg-[#0D0F12] text-white hover:bg-[#FDE047] hover:text-[#0D0F12] px-4 py-2 text-xs font-bold transition-colors cursor-pointer shrink-0"
                        >
                          Buy
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Storefront Footer */}
            <div className="px-5 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#525866]">
              <span>Powered by HUSTLE HUB · Independent Storefront Preview</span>
              <span>Demonstration interface only · No real transactions active</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
