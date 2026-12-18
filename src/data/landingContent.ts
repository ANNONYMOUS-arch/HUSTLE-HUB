export interface HeroStoreProduct {
  id: string;
  name: string;
  category: string;
  delivery: string;
  retailNaira: number;
  wholesaleNaira: number;
  estimatedProfitNaira: number;
  planLabel: 'EVERY PLAN' | 'PRO';
}

export interface HowItWorksStep {
  stepNumber: string;
  title: string;
  description: string;
  channels?: string[];
}

export interface CustomerNeedCard {
  id: string;
  title: string;
  request: string;
  description: string;
  badge: 'EVERY PLAN' | 'PRO';
  ctaLabel?: string;
  ctaTargetCategory?: string;
  iconKey:
    | 'phone'
    | 'megaphone'
    | 'gamepad'
    | 'gift'
    | 'plane'
    | 'layers'
    | 'mail'
    | 'shield';
}

export interface LandingFaqItem {
  id: string;
  question: string;
  answer: string;
}

export const HERO_DEMO_PRODUCTS: HeroStoreProduct[] = [
  {
    id: 'hero-airtime-data',
    name: 'MTN 5GB Data Bundle',
    category: 'Mobile airtime & data',
    delivery: 'Instant digital top-up',
    retailNaira: 2200,
    wholesaleNaira: 1850,
    estimatedProfitNaira: 350,
    planLabel: 'EVERY PLAN',
  },
  {
    id: 'hero-virtual-num',
    name: 'US Business Virtual Number',
    category: 'Virtual numbers',
    delivery: 'Monthly active line',
    retailNaira: 8500,
    wholesaleNaira: 6100,
    estimatedProfitNaira: 2400,
    planLabel: 'EVERY PLAN',
  },
  {
    id: 'hero-usa-esim',
    name: 'USA 10GB Travel eSIM',
    category: 'USA eSIM services',
    delivery: 'QR profile delivery',
    retailNaira: 28000,
    wholesaleNaira: 21500,
    estimatedProfitNaira: 6500,
    planLabel: 'PRO',
  },
];

export const HERO_DASHBOARD_DEMO_STATS = {
  demoRevenueNaira: 148500,
  demoProfitNaira: 34200,
  demoOrdersCount: 24,
  productSales: [
    { name: 'Airtime & Data Bundles', sharePercent: 44, demoSalesNaira: 65340 },
    { name: 'Virtual Numbers', sharePercent: 32, demoSalesNaira: 47520 },
    { name: 'USA eSIM & Gift Cards', sharePercent: 24, demoSalesNaira: 35640 },
  ],
};

export const HOW_IT_WORKS_STEPS: HowItWorksStep[] = [
  {
    stepNumber: '01',
    title: 'Open Your Shop',
    description: 'Create your account, choose your store name and customise your storefront.',
  },
  {
    stepNumber: '02',
    title: 'Share Your Link',
    description:
      'Share your store with potential customers through WhatsApp, Instagram, TikTok and other channels.',
    channels: ['WhatsApp', 'Instagram', 'TikTok', 'Link in Bio'],
  },
  {
    stepNumber: '03',
    title: 'Make Sales',
    description:
      'Customers place orders through your store. HUSTLE HUB is designed to support product sourcing, order processing and fulfilment.',
  },
];

export const YOU_DO_ITEMS: string[] = [
  'Create and customise your store.',
  'Share your store link.',
  'Set your selling prices.',
  'Attract customers.',
  'Manage customer relationships.',
];

export const HUSTLE_HUB_DOES_ITEMS: string[] = [
  'Provides the store infrastructure.',
  'Provides access to supported products.',
  'Supports order processing.',
  'Coordinates supplier fulfilment.',
  'Supports failed-order resolution.',
];

export const CUSTOMER_NEED_CARDS: CustomerNeedCard[] = [
  {
    id: 'need-virtual-numbers',
    title: 'Virtual numbers',
    request: 'I need a number for online verification.',
    description: 'Virtual numbers from supported providers for eligible verification services.',
    badge: 'EVERY PLAN',
    iconKey: 'phone',
  },
  {
    id: 'need-social-media',
    title: 'Social Media Services',
    request: 'My business page needs more followers.',
    description:
      'Grow your social media presence with eligible followers, likes and views for Instagram, TikTok and other supported platforms.',
    badge: 'PRO',
    ctaLabel: 'Explore Social Media Services',
    ctaTargetCategory: 'Social media services',
    iconKey: 'megaphone',
  },
  {
    id: 'need-gaming',
    title: 'Gaming products',
    request: 'I want Free Fire diamonds.',
    description:
      'Game credits and top-ups for supported games, including Free Fire, PUBG Mobile and Mobile Legends.',
    badge: 'PRO',
    iconKey: 'gamepad',
  },
  {
    id: 'need-gift-cards',
    title: 'Digital gift cards',
    request: 'I want to buy a gift card.',
    description:
      'Digital gift cards for supported platforms, including Steam, PlayStation and Roblox.',
    badge: 'PRO',
    iconKey: 'gift',
  },
  {
    id: 'need-usa-esim',
    title: 'USA eSIM',
    request: 'I need international mobile connectivity.',
    description: 'USA eSIM products and other supported international connectivity services.',
    badge: 'PRO',
    iconKey: 'plane',
  },
  {
    id: 'need-digital-subscriptions',
    title: 'Digital subscriptions',
    request: 'I want a digital subscription.',
    description:
      'Authorised digital subscriptions and eligible products from approved marketplace suppliers.',
    badge: 'EVERY PLAN',
    iconKey: 'layers',
  },
  {
    id: 'need-email-services',
    title: 'Email services',
    request: 'I need an email service.',
    description: 'Email services from authorised providers.',
    badge: 'PRO',
    iconKey: 'mail',
  },
  {
    id: 'need-proxy-services',
    title: 'Proxy services',
    request: 'I need international internet connectivity.',
    description: 'Proxy services from approved providers, with clear acceptable-use policies.',
    badge: 'PRO',
    iconKey: 'shield',
  },
];

export const LANDING_PLANS = {
  starter: {
    name: 'Starter',
    positioning: 'Everything you need to get started.',
    pricePlaceholder: 'Pricing TBA — Launch Placeholder',
    priceNote: 'Final subscription pricing will be confirmed before launch.',
    ctaLabel: 'Start with Starter Preview',
    includes: [
      'Personal online store.',
      'Virtual numbers.',
      'Mobile airtime and data.',
      'Store customisation.',
      'Order management.',
      'Customer management.',
      'Basic sales overview.',
    ],
  },
  pro: {
    name: 'Pro',
    badge: 'Full Catalogue + Smart Profit Engine',
    positioning: 'More products. More insights. More opportunities.',
    pricePlaceholder: 'Pricing TBA — Launch Placeholder',
    priceNote: 'Final subscription pricing will be confirmed before launch.',
    ctaLabel: 'Open Your Store on Pro',
    includesPrefix: 'Includes everything in Starter, plus:',
    includes: [
      'Social media services.',
      'Gaming products.',
      'Digital gift cards.',
      'USA eSIM services.',
      'Email services.',
      'Proxy services.',
      'Advanced analytics.',
      'Smart Profit Engine.',
    ],
  },
};

export const SMART_PROFIT_PREVIEW_DATA = {
  productProfitability: [
    { name: 'Mobile airtime & data', avgCost: '₦1,850', retail: '₦2,200', marginPercent: '15.9%' },
    { name: 'Virtual numbers', avgCost: '₦6,100', retail: '₦8,500', marginPercent: '28.2%' },
    { name: 'USA eSIM services', avgCost: '₦21,500', retail: '₦28,000', marginPercent: '23.2%' },
  ],
  priceRecommendations: [
    {
      product: 'US Business Virtual Number',
      suggestedRange: '₦8,000 – ₦9,500',
      note: 'Illustrative market band preview',
    },
    {
      product: 'USA 10GB Travel eSIM',
      suggestedRange: '₦26,500 – ₦29,500',
      note: 'Illustrative market band preview',
    },
  ],
  salesTrendBars: [
    { day: 'Mon', heightPercent: 42, value: '₦14k' },
    { day: 'Tue', heightPercent: 58, value: '₦19k' },
    { day: 'Wed', heightPercent: 51, value: '₦17k' },
    { day: 'Thu', heightPercent: 76, value: '₦25k' },
    { day: 'Fri', heightPercent: 69, value: '₦22k' },
    { day: 'Sat', heightPercent: 94, value: '₦31k' },
    { day: 'Sun', heightPercent: 86, value: '₦28k' },
  ],
  bestPerformers: [
    { title: 'MTN 5GB Data Bundle', orders: '18 demo orders', profit: '+₦6,300' },
    { title: 'US Business Virtual Number', orders: '11 demo orders', profit: '+₦26,400' },
    { title: 'USA 10GB Travel eSIM', orders: '6 demo orders', profit: '+₦39,000' },
  ],
  businessInsights: [
    'Sample insight layout: Repeat data-bundle buyers often respond well to multi-week bundle options.',
    'Sample insight layout: Keep retail pricing clear of platform fee thresholds to protect net unit margin.',
  ],
};

export const LANDING_FAQ_ITEMS: LandingFaqItem[] = [
  {
    id: 'faq-what-is',
    question: 'What is HUSTLE HUB?',
    answer:
      'HUSTLE HUB is a digital commerce SaaS platform built for entrepreneurs who want to launch their own branded online store and sell supported digital products and services without building supply chains from scratch.',
  },
  {
    id: 'faq-how-reselling-works',
    question: 'How does digital reselling work?',
    answer:
      'You open a HUSTLE HUB storefront, pick eligible digital products for your store, set your retail prices, and share your store link. When customers place orders, the platform is designed to coordinate product supply and order processing.',
  },
  {
    id: 'faq-buy-stock',
    question: 'Do I need to buy stock?',
    answer:
      'No upfront bulk stock purchases are required to list products in your storefront. You select supported digital items from the platform catalogue and earn the margin when valid customer orders are processed.',
  },
  {
    id: 'faq-make-profit',
    question: 'How do I make a profit?',
    answer:
      'You set your storefront selling price above the supported supply cost. Your profit is the difference between your retail price and the product cost plus applicable platform charges on completed orders.',
  },
  {
    id: 'faq-starter-vs-pro',
    question: 'What is the difference between Starter and Pro?',
    answer:
      'Starter gives you everything you need to start—including a personal store, Virtual numbers, and Mobile airtime and data. Pro unlocks expanded categories (Social media services, Gaming products, Digital gift cards, USA eSIM services, Email services, Proxy services), advanced analytics, and the Smart Profit Engine.',
  },
  {
    id: 'faq-customer-orders',
    question: 'How do customer orders work?',
    answer:
      'Customers visit your dedicated store link, choose a digital product, and submit an order through your storefront. In Milestone 1, storefront checkout and order tracking are shown as interface previews while payment and live supplier fulfilment are planned for later milestones.',
  },
  {
    id: 'faq-customise-store',
    question: 'Can I customise my store?',
    answer:
      'Yes. Both Starter and Pro include store customisation tools so you can configure your store name, link slug, tagline, and brand presentation for your customers.',
  },
];

export interface SupplierMarketplaceCategory {
  id: string;
  name: string;
  description: string;
  iconKey: 'layers' | 'gamepad' | 'gift' | 'smartphone' | 'sparkles' | 'globe';
}

export interface SampleMarketplaceListing {
  id: string;
  title: string;
  category: string;
  supplierPriceNaira: number;
  suggestedSellingPriceNaira: number;
  reviewStatus: 'Approved Preview' | 'Pending Approval';
}

export const SUPPLIER_CAPABILITIES: string[] = [
  'Register as a supplier',
  'Submit eligible digital products',
  'Provide product descriptions',
  'Set wholesale prices',
  'Submit products for approval',
  'Track orders',
  'Monitor earnings',
  'Request payouts',
  'View sales history',
];

export const RESELLER_MARKETPLACE_CAPABILITIES: string[] = [
  'Browse approved supplier listings',
  'View supplier prices',
  'Add products to stores',
  'Set selling prices',
  'View potential gross margins',
  'Track customer orders',
  'Monitor sales performance',
];

export const SUPPLIER_MARKETPLACE_CATEGORIES: SupplierMarketplaceCategory[] = [
  {
    id: 'mp-cat-software',
    name: 'Software subscriptions',
    description: 'Authorised productivity licenses and software access codes from vetted suppliers.',
    iconKey: 'layers',
  },
  {
    id: 'mp-cat-gaming',
    name: 'Gaming',
    description: 'Eligible digital game top-ups, credits, and publisher-backed vouchers.',
    iconKey: 'gamepad',
  },
  {
    id: 'mp-cat-gift-cards',
    name: 'Gift Cards',
    description: 'Approved digital gift cards and regional store redemption codes.',
    iconKey: 'gift',
  },
  {
    id: 'mp-cat-airtime-data',
    name: 'Airtime and Data',
    description: 'Supported mobile airtime recharges and digital data packages.',
    iconKey: 'smartphone',
  },
  {
    id: 'mp-cat-digital-services',
    name: 'Digital Services',
    description: 'Legitimate online tools, design utilities, and creator service credits.',
    iconKey: 'sparkles',
  },
  {
    id: 'mp-cat-connectivity',
    name: 'Connectivity',
    description: 'Supported travel eSIM packs and policy-compliant international access services.',
    iconKey: 'globe',
  },
];

export const SAMPLE_SUPPLIER_SUBMISSIONS: SampleMarketplaceListing[] = [
  {
    id: 'sub-cloud-suite',
    title: 'Design Workspace 1-Month Seat',
    category: 'Software subscriptions',
    supplierPriceNaira: 2000,
    suggestedSellingPriceNaira: 3000,
    reviewStatus: 'Approved Preview',
  },
  {
    id: 'sub-gaming-gems',
    title: 'Free Fire 310 Diamonds Voucher',
    category: 'Gaming',
    supplierPriceNaira: 3400,
    suggestedSellingPriceNaira: 4200,
    reviewStatus: 'Approved Preview',
  },
  {
    id: 'sub-gift-steam',
    title: 'Steam Digital Code ($5 Equivalent)',
    category: 'Gift Cards',
    supplierPriceNaira: 6800,
    suggestedSellingPriceNaira: 7900,
    reviewStatus: 'Pending Approval',
  },
];

export const SUPPLIER_BENEFITS: string[] = [
  'Reach multiple resellers across the platform without building separate stores.',
  'Focus on sourcing and supplying eligible digital products.',
  'Expand product distribution through independent reseller storefronts.',
  'Manage wholesale listings, descriptions, and pricing in one workspace.',
];

export const RESELLER_BENEFITS: string[] = [
  'Access a wider range of eligible digital products in one marketplace.',
  'Expand your storefront catalogue without holding physical or bulk stock.',
  'Set your own selling prices and review potential gross margins upfront.',
  'Add approved supplier listings directly into your store preview.',
  'No upfront inventory purchase commitments required to list items.',
];
