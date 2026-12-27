import {
  INTRO_MONTHLY_DISCOUNT_PERCENT,
  INTRO_MONTHLY_PROMO_CODE,
  PRO_MONTHLY_PRICE_NAIRA,
  STARTER_MONTHLY_PRICE_NAIRA,
  calculateIntroMonthlyPricing,
  calculatePlanPricing,
  formatNairaCurrency,
} from './pricing.ts';

export interface PublicFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface HelpSectionGroup {
  id: string;
  title: string;
  summary: string;
  items: PublicFaqItem[];
}

const starterIntro = calculateIntroMonthlyPricing('starter');
const starterQuarterly = calculatePlanPricing('starter', 'quarterly');
const starterYearly = calculatePlanPricing('starter', 'yearly');
const proIntro = calculateIntroMonthlyPricing('pro');
const proQuarterly = calculatePlanPricing('pro', 'quarterly');
const proYearly = calculatePlanPricing('pro', 'yearly');

export const PRICING_FAQ_ITEMS: PublicFaqItem[] = [
  {
    id: 'pricing-faq-monthly',
    question: 'How much do Starter and Pro cost per month?',
    answer: `Starter is ${formatNairaCurrency(STARTER_MONTHLY_PRICE_NAIRA)} per month and Pro is ${formatNairaCurrency(PRO_MONTHLY_PRICE_NAIRA)} per month.`,
  },
  {
    id: 'pricing-faq-intro',
    question: `How does the ${INTRO_MONTHLY_DISCOUNT_PERCENT}% first-month introductory offer work?`,
    answer: `Eligible new subscribers automatically receive ${INTRO_MONTHLY_DISCOUNT_PERCENT}% off their first monthly subscription payment only (${INTRO_MONTHLY_PROMO_CODE}): ${starterIntro.formattedFirstMonthTotal} for Starter or ${proIntro.formattedFirstMonthTotal} for Pro. Subsequent monthly renewals return to the standard price (${starterIntro.formattedRenewalMonthly}/month Starter, ${proIntro.formattedRenewalMonthly}/month Pro).`,
  },
  {
    id: 'pricing-faq-billing-cycles',
    question: 'Do quarterly and yearly billing options include discounts?',
    answer: `Yes. Quarterly billing saves 10% (${starterQuarterly.formattedTotal} for 3 months on Starter, ${proQuarterly.formattedTotal} for 3 months on Pro). Yearly billing includes two months free (${starterYearly.formattedTotal} for 12 months on Starter, ${proYearly.formattedTotal} for 12 months on Pro).`,
  },
  {
    id: 'pricing-faq-platform-fee',
    question: 'What is the HUSTLE HUB platform fee on customer orders?',
    answer:
      'HUSTLE HUB applies a 2.5% platform fee on completed storefront orders. This is separate from estimated payment gateway processing fees.',
  },
  {
    id: 'pricing-faq-gateway-fee',
    question: 'How are payment gateway fees estimated?',
    answer:
      'For sandbox estimates, Paystack Nigeria collection processing fees are modeled at 1.5% + ₦100 per transaction, with the ₦100 flat fee waived for orders below ₦2,500 and the total gateway fee capped at ₦2,000. Actual live settlement charges will depend on the live payment provider schedule once enabled.',
  },
  {
    id: 'pricing-faq-sandbox',
    question: 'Will my card or bank account be charged right now?',
    answer:
      'No. HUSTLE HUB currently operates in sandbox mode with simulated subscription and order payments. No live billing or real money settlement is executed yet.',
  },
];

export const HELP_SECTIONS: HelpSectionGroup[] = [
  {
    id: 'getting-started',
    title: 'Getting started',
    summary: 'How HUSTLE HUB works and what you need to begin exploring the platform.',
    items: [
      {
        id: 'help-start-1',
        question: 'What is HUSTLE HUB?',
        answer:
          'HUSTLE HUB is a digital commerce SaaS platform built for entrepreneurs who want to launch a branded online storefront and resell supported digital products and services without building supply chains from scratch.',
      },
      {
        id: 'help-start-2',
        question: 'Do I need to buy stock upfront to open a store?',
        answer:
          'No upfront bulk stock purchases are required to configure a storefront or list eligible products from the platform catalogue. Margins are calculated from your retail price minus supply cost and applicable fees on completed orders.',
      },
    ],
  },
  {
    id: 'account-verification',
    title: 'Account and verification',
    summary: 'Creating your account, confirming your email, and securing access.',
    items: [
      {
        id: 'help-account-1',
        question: 'Why do I need to verify my email address?',
        answer:
          'Email verification confirms account ownership before you can continue into the Store Setup Wizard and workspace features. Check your inbox for the verification message after signing up.',
      },
      {
        id: 'help-account-2',
        question: 'What if I forget my password?',
        answer:
          'Use the Forgot Password flow on the Sign In page to request a password reset link for your registered email address.',
      },
    ],
  },
  {
    id: 'starter-vs-pro',
    title: 'Starter vs Pro',
    summary: 'Product category boundaries and tool availability between subscription plans.',
    items: [
      {
        id: 'help-plans-1',
        question: 'Which products are included on the Starter plan?',
        answer:
          'Starter includes your branded online store, core order and customer management, basic sales overview, Virtual numbers, and Mobile airtime and data.',
      },
      {
        id: 'help-plans-2',
        question: 'What additional features does Pro unlock?',
        answer:
          'Pro includes everything in Starter plus five expanded product categories (Gaming products, Digital gift cards, USA eSIM services, Email services, and Proxy services), advanced analytics, and the Smart Profit Engine. Social media services are currently deferred and unavailable.',
      },
    ],
  },
  {
    id: 'storefront-setup',
    title: 'Storefront setup',
    summary: 'Configuring your store name, link slug, branding, and product selection.',
    items: [
      {
        id: 'help-store-1',
        question: 'Can I customise my store name and link?',
        answer:
          'Yes. Both Starter and Pro let you configure a unique storefront slug, store name, description, theme appearance, and product selection inside the Store Setup Wizard and Store Builder.',
      },
      {
        id: 'help-store-2',
        question: 'Why are some products unavailable while saving my store draft?',
        answer:
          'Product eligibility is strictly tied to your selected or active subscription tier. Pro-only categories cannot be activated on a Starter store.',
      },
    ],
  },
  {
    id: 'products-and-services',
    title: 'Products and services',
    summary: 'Overview of the structured digital product categories and current availability.',
    items: [
      {
        id: 'help-products-1',
        question: 'What digital product categories are structured on HUSTLE HUB?',
        answer:
          'The catalogue covers two Starter & Pro categories (Virtual numbers and Mobile airtime and data) and five Pro-only categories (Gaming products, Digital gift cards, USA eSIM services, Email services, and Proxy services). Social media services are currently deferred and unavailable pending compliance and supplier approval.',
      },
      {
        id: 'help-products-2',
        question: 'Are all catalogue items live for immediate real-world fulfilment?',
        answer:
          'No. Catalogue listings currently represent illustrative demonstration data while verified supplier integrations are pending.',
      },
    ],
  },
  {
    id: 'virtual-numbers',
    title: 'Virtual numbers',
    summary: 'Availability and sandbox status for verification number listings.',
    items: [
      {
        id: 'help-vn-1',
        question: 'Who can resell virtual numbers on HUSTLE HUB?',
        answer:
          'Virtual numbers are available on both the Starter and Pro plans, subject to supplier availability and acceptable-use requirements.',
      },
      {
        id: 'help-vn-2',
        question: 'Are live virtual numbers being provisioned right now?',
        answer:
          'No. Live upstream supplier provisioning is not yet active. Sample corridors and pricing shown in the workspace are for sandbox testing and preview only.',
      },
    ],
  },
  {
    id: 'airtime-and-data',
    title: 'Airtime and data',
    summary: 'Core telecom recharge products available across every plan.',
    items: [
      {
        id: 'help-airtime-1',
        question: 'Are mobile airtime and data bundles included in Starter?',
        answer:
          'Yes. Mobile airtime and data are core categories included on both Starter and Pro subscription plans.',
      },
      {
        id: 'help-airtime-2',
        question: 'Do sandbox airtime orders recharge real phone numbers?',
        answer:
          'No. Orders placed in the current sandbox environment simulate payment and fulfilment status without sending real airtime or data.',
      },
    ],
  },
  {
    id: 'orders',
    title: 'Orders',
    summary: 'How storefront checkout, order tracking, and refunds behave.',
    items: [
      {
        id: 'help-orders-1',
        question: 'How does order tracking work?',
        answer:
          'Orders move through structured stages—from pending payment, paid, processing, fulfilled, and completed—to failed or refunded where applicable. Each order records a frozen pricing and fee snapshot at checkout.',
      },
      {
        id: 'help-orders-2',
        question: 'How are refunds handled during sandbox preview?',
        answer:
          'Buyers can submit refund requests through the orders view for review. Approved refunds update order status and ledger records in sandbox mode without executing real bank payouts.',
      },
    ],
  },
  {
    id: 'pricing-and-fees',
    title: 'Pricing and fees',
    summary: 'Subscriptions, introductory offer, 2.5% platform fee, and gateway fee estimates.',
    items: [
      {
        id: 'help-fees-1',
        question: 'What subscription plans and discounts are available?',
        answer: `Starter is ${formatNairaCurrency(STARTER_MONTHLY_PRICE_NAIRA)}/month and Pro is ${formatNairaCurrency(PRO_MONTHLY_PRICE_NAIRA)}/month. Eligible new subscribers receive ${INTRO_MONTHLY_DISCOUNT_PERCENT}% off their first monthly payment only (${starterIntro.formattedFirstMonthTotal} Starter / ${proIntro.formattedFirstMonthTotal} Pro). Quarterly billing saves 10% and yearly billing provides two months free.`,
      },
      {
        id: 'help-fees-2',
        question: 'What transaction fees apply to storefront orders?',
        answer:
          'HUSTLE HUB charges a 2.5% platform fee on orders. Estimated payment gateway processing fees (modeled on Paystack Nigeria: 1.5% + ₦100, with ₦100 waived below ₦2,500 and capped at ₦2,000) are calculated separately and transparently before checkout.',
      },
    ],
  },
  {
    id: 'sandbox-and-availability',
    title: 'Sandbox and live-service availability',
    summary: 'Honest status of simulated payments, analytics, and supplier fulfilment.',
    items: [
      {
        id: 'help-sandbox-1',
        question: 'What features are currently in sandbox or preview mode?',
        answer:
          'Subscription checkout, customer order payments, refund recording, supplier approval previews, and AI-style Smart Profit Engine insights currently run in sandbox or illustrative preview mode. Live payment processing and verified supplier fulfilment are not yet active.',
      },
      {
        id: 'help-sandbox-2',
        question: 'How does HUSTLE HUB handle support requests?',
        answer:
          'This public Help Centre is the current self-service reference for platform policies, pricing, and sandbox behaviour. No external live support phone number or email channel is published on this site yet.',
      },
    ],
  },
  {
    id: 'compliance-and-prohibited',
    title: 'Compliance and prohibited products',
    summary: 'Acceptable-use rules protecting resellers, buyers, and suppliers.',
    items: [
      {
        id: 'help-compliance-1',
        question: 'What products and services are prohibited on HUSTLE HUB?',
        answer:
          'HUSTLE HUB prohibits stolen, cracked, hacked, or unauthorised digital goods; fake followers, likes, views, or artificial engagement; automated bots; guaranteed organic growth claims; spam or botnet proxy use; and betting, sportsbook, casino, or gambling services.',
      },
      {
        id: 'help-compliance-2',
        question: 'How are supplier submissions moderated?',
        answer:
          'Supplier listings are designed around compliance attestation and manual approval review before becoming active in the reseller catalogue. Non-compliant listings are rejected, and suspended suppliers cannot have new products activated.',
      },
    ],
  },
];

export const HELP_FAQ_ITEMS: PublicFaqItem[] = HELP_SECTIONS.flatMap((section) => section.items);
