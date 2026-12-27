import {
  INTRO_MONTHLY_DISCOUNT_PERCENT,
  PRO_MONTHLY_PRICE_NAIRA,
  STARTER_MONTHLY_PRICE_NAIRA,
  calculateIntroMonthlyPricing,
  formatNairaCurrency,
} from './pricing.ts';
import {
  CANONICAL_DEMO_PRODUCTS,
  DEFAULT_PLATFORM_FEE_BPS,
  type CatalogProduct,
} from '../lib/catalog.ts';

export interface ProProductFaqItem {
  id: string;
  question: string;
  answer: string;
}

const PLATFORM_FEE_PERCENT = DEFAULT_PLATFORM_FEE_BPS / 100;
const STARTER_MONTHLY = formatNairaCurrency(STARTER_MONTHLY_PRICE_NAIRA);
const PRO_MONTHLY = formatNairaCurrency(PRO_MONTHLY_PRICE_NAIRA);
const PRO_INTRO = calculateIntroMonthlyPricing('pro').formattedFirstMonthTotal;

export function getGiftCardDemoProducts(): CatalogProduct[] {
  return CANONICAL_DEMO_PRODUCTS.filter((p) => p.category === 'Digital gift cards');
}

export function getGamingDemoProducts(): CatalogProduct[] {
  return CANONICAL_DEMO_PRODUCTS.filter((p) => p.category === 'Gaming products');
}

export function getUsaEsimDemoProducts(): CatalogProduct[] {
  return CANONICAL_DEMO_PRODUCTS.filter((p) => p.category === 'USA eSIM services');
}

export const GIFT_CARDS_FAQ_ITEMS: ProProductFaqItem[] = [
  {
    id: 'gc-brands',
    question: 'Which digital gift cards are currently listed in the catalogue?',
    answer:
      'The sandbox catalogue currently contains one demonstration gift card record: CloudPlay $25 Digital Gift Card (demo data only). Storefront preview mockups also show a CloudPlay $50 sample, and marketing copy mentions brands such as Steam, PlayStation, and Roblox as illustrative examples, but none of those additional brands are active, supplier-backed listings right now.',
  },
  {
    id: 'gc-live',
    question: 'Are gift card codes live and available to purchase today?',
    answer:
      'No. Digital gift card fulfilment is currently in sandbox demonstration mode while live distributor integrations are pending approval. No real gift card codes are issued, no live stock levels are guaranteed, and no real payments are charged.',
  },
  {
    id: 'gc-region',
    question: 'Do digital gift cards have regional or redemption restrictions?',
    answer:
      'Yes, gift cards generally carry issuer-specific country, currency, and account-region restrictions. Because live gift card suppliers are not yet connected, exact regional compatibility, denominations, validity terms, and redemption guarantees cannot be confirmed for live orders until approved supplier feeds are active.',
  },
  {
    id: 'gc-plan',
    question: 'Which HUSTLE HUB plan includes digital gift cards?',
    answer: `Digital gift cards are a Pro-only category enforced on the backend. Pro is ${PRO_MONTHLY}/month (${PRO_INTRO} first month for eligible new monthly subscribers, receiving ${INTRO_MONTHLY_DISCOUNT_PERCENT}% off the first month only). Quarterly billing saves 10% and yearly billing provides two months free. Starter (${STARTER_MONTHLY}/month) does not include digital gift cards, and there is no free plan.`,
  },
  {
    id: 'gc-fees',
    question: 'How is the 2.5% platform fee applied to gift card sales?',
    answer: `When an order is completed, HUSTLE HUB deducts a ${PLATFORM_FEE_PERCENT}% platform fee from the reseller’s selling price. It is not added on top as a separate surcharge to the customer. Payment gateway fees and wholesale costs are accounted for separately when calculating reseller margin.`,
  },
  {
    id: 'gc-refunds',
    question: 'Can delivered gift card codes be refunded?',
    answer:
      'Under HUSTLE HUB’s draft Refund Policy, confirmed non-delivery or invalid codes caused before successful delivery are eligible for review once live fulfilment launches. Successfully delivered digital codes are generally non-refundable once revealed or redeemed.',
  },
];

export const GAMING_FAQ_ITEMS: ProProductFaqItem[] = [
  {
    id: 'gm-products',
    question: 'Which gaming products are currently in the HUSTLE HUB catalogue?',
    answer:
      'The sandbox catalogue currently holds two demonstration gaming listings: Apex Arena 2,400 Official Gaming Credits and a Call of Duty Mobile (CODM) CP Top-Up demo listing. Both are sandbox sample records only. Other game titles mentioned in homepage or preview copy (such as Free Fire, PUBG Mobile, and Mobile Legends) are illustrative references and are not active catalogue products.',
  },
  {
    id: 'gm-codm',
    question: 'Is the Call of Duty Mobile (CODM) CP Top-Up live right now?',
    answer:
      'No. The CODM CP Top-Up listing in the catalogue is explicitly flagged as a demo sandbox listing for storefront and analytics testing. Denominations, wholesale rates, and live fulfilment require an admin-approved gaming supplier before live launch.',
  },
  {
    id: 'gm-compatibility',
    question: 'Are all games, consoles, and platforms supported?',
    answer:
      'No. HUSTLE HUB does not support every game, publisher, or console platform. Only publisher-authorised listings submitted by approved suppliers and cleared by compliance checks can be offered once live fulfilment begins. Betting, casino, and gambling products are strictly prohibited.',
  },
  {
    id: 'gm-plan',
    question: 'Which plan unlocks gaming products?',
    answer: `Gaming products are Pro-only and protected by backend entitlement enforcement. Pro is ${PRO_MONTHLY}/month (${PRO_INTRO} first month for eligible new monthly subscribers, receiving ${INTRO_MONTHLY_DISCOUNT_PERCENT}% off the first month only). Quarterly billing saves 10% and yearly billing provides two months free. Starter (${STARTER_MONTHLY}/month) cannot sell gaming products, and there is no free plan.`,
  },
  {
    id: 'gm-delivery',
    question: 'What about delivery times and failed top-ups?',
    answer:
      'Live gaming fulfilment is not active yet, and fixed delivery times are not guaranteed before approved suppliers are connected. Once live fulfilment launches, orders that fail due to supplier rejection prior to credit delivery can be reviewed under the Refund Policy, whereas top-ups successfully credited to a player ID or redeemed PIN are generally irreversible.',
  },
  {
    id: 'gm-fees',
    question: 'How does the 2.5% platform fee work on gaming products?',
    answer: `On completed orders, HUSTLE HUB deducts a ${PLATFORM_FEE_PERCENT}% platform fee from the reseller’s selling price. It is not charged as an additional surcharge to the customer.`,
  },
];

export const USA_ESIM_FAQ_ITEMS: ProProductFaqItem[] = [
  {
    id: 'es-plans',
    question: 'Which USA eSIM plan is currently in the catalogue?',
    answer:
      'The sandbox catalogue currently contains one demonstration listing: USA 10GB Travel Data eSIM (30 Days), marked as demo data only. References to 5GB or unlimited plans in general category descriptions are illustrative examples and are not active catalogue records. Live pricing, carrier partnerships, and stock depend on pending supplier integration.',
  },
  {
    id: 'es-live',
    question: 'Can customers receive and activate a live USA eSIM QR code today?',
    answer:
      'No. Live eSIM provisioning and QR profile delivery are not active yet. The preview on this page demonstrates the planned customer flow using simulated steps only, with no live telecom plan issued and no real payment charged.',
  },
  {
    id: 'es-device',
    question: 'Which phones and devices will work with a USA eSIM?',
    answer:
      'In general, eSIM plans require an eSIM-capable, carrier-unlocked device. Because HUSTLE HUB has not yet connected an approved live USA eSIM supplier, we cannot guarantee compatibility with any specific phone model, operating system version, or regional variant until verified supplier specifications are published.',
  },
  {
    id: 'es-coverage',
    question: 'Which US mobile networks, voice, SMS, or hotspot features are confirmed?',
    answer:
      'None are confirmed for live sale yet. Specific US carrier coverage, 4G/5G access, hotspot/tethering allowance, and whether voice or SMS is included will be disclosed only after an approved live eSIM supplier integration is completed and tested.',
  },
  {
    id: 'es-plan-tier',
    question: 'Is USA eSIM included on Starter or Pro?',
    answer: `USA eSIM services are Pro-only and enforced by backend subscription entitlements. Pro is ${PRO_MONTHLY}/month (${PRO_INTRO} first month for eligible new monthly subscribers, receiving ${INTRO_MONTHLY_DISCOUNT_PERCENT}% off the first month only). Quarterly billing saves 10% and yearly billing provides two months free. Starter (${STARTER_MONTHLY}/month) does not include USA eSIM services, and there is no free plan.`,
  },
  {
    id: 'es-fees',
    question: 'Is the 2.5% platform fee added on top of the customer’s price?',
    answer: `No. The ${PLATFORM_FEE_PERCENT}% HUSTLE HUB platform fee is deducted from the reseller’s selling price on completed orders—it is not an additional customer surcharge.`,
  },
];
