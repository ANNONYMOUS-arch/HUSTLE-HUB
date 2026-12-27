import {
  INTRO_MONTHLY_DISCOUNT_PERCENT,
  PRO_MONTHLY_PRICE_NAIRA,
  STARTER_MONTHLY_PRICE_NAIRA,
  calculateIntroMonthlyPricing,
  formatNairaCurrency,
} from './pricing.ts';

export type AccessTier = 'Starter & Pro' | 'Pro Only';

export interface DigitalCategory {
  id: string;
  code: string;
  name: string;
  accessTier: AccessTier;
  summary: string;
  examples: string;
}

export interface SubscriptionPlanPreview {
  id: 'starter' | 'pro';
  name: string;
  positioning: string;
  pricePlaceholder: string;
  priceNote: string;
  summary: string;
  entitlements: string[];
  highlighted?: boolean;
}

export interface PlanComparisonRow {
  feature: string;
  categoryGroup: 'Catalog Access' | 'Business & Profit Tools';
  starter: string;
  pro: string;
}

export interface SmartProfitCapability {
  id: string;
  number: string;
  title: string;
  description: string;
  previewNote: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface DemoCatalogProduct {
  id: string;
  title: string;
  category: string;
  accessTier: AccessTier;
  vendor: string;
  wholesalePrice: number;
  suggestedRetail: number;
  wholesaleNaira: number;
  suggestedRetailNaira: number;
  deliveryType: string;
  licenseType: string;
  status: 'Active' | 'Draft';
}

export interface DemoOrderRecord {
  id: string;
  customerName: string;
  customerEmail: string;
  productTitle: string;
  accessTier: AccessTier;
  amount: number;
  amountNaira: number;
  profitDemo: number;
  profitDemoNaira: number;
  status: 'Fulfilled' | 'Pending Review' | 'Draft';
  createdAt: string;
}

export interface DemoCustomerRecord {
  id: string;
  name: string;
  email: string;
  ordersCount: number;
  lifetimeDemoTotal: number;
  lifetimeDemoNaira: number;
  lastActivity: string;
}

export interface DemoNotification {
  id: string;
  title: string;
  detail: string;
  timeLabel: string;
  unread: boolean;
}

export interface DemoSalesPoint {
  day: string;
  revenue: number;
  profit: number;
  revenueNaira: number;
  profitNaira: number;
}

export interface DemoPopularProduct {
  id: string;
  title: string;
  category: string;
  accessTier: AccessTier;
  demoUnits: number;
  demoRevenue: number;
  demoProfit: number;
  demoRevenueNaira: number;
  demoProfitNaira: number;
}

export interface DemoTransactionRecord {
  id: string;
  reference: string;
  type: 'Order Credit (Demo)' | 'Supply Cost (Demo)' | 'Platform Fee (Demo)';
  detail: string;
  amountNaira: number;
  direction: 'credit' | 'debit';
  dateLabel: string;
}

export const HERO_WORKFLOW_STEPS = [
  {
    number: '01.',
    title: 'Register and launch your storefront',
    description:
      'Create your reseller account, configure your branded store identity, and choose your starting plan tier.',
  },
  {
    number: '02.',
    title: 'Select plan-eligible digital products',
    description:
      'Start with Virtual numbers and Mobile airtime and data on Starter, or unlock all eight categories on Pro.',
  },
  {
    number: '03.',
    title: 'Set retail prices and model margins',
    description:
      'Compare wholesale supply costs against your storefront retail price—with the Smart Profit Engine on Pro.',
  },
  {
    number: '04.',
    title: 'Manage orders and track performance',
    description:
      'Monitor buyer orders, customer records, and sales performance inside one consistent reseller dashboard.',
  },
];

export const STARTER_PRO_CATEGORIES: DigitalCategory[] = [
  {
    id: 'virtual-numbers',
    code: 'Telecom',
    name: 'Virtual numbers',
    accessTier: 'Starter & Pro',
    summary:
      'Legitimate virtual business phone numbers and regional telecom lines for customer support and brand presence.',
    examples: 'Business Lines · Regional Numbers · Support Routing',
  },
  {
    id: 'mobile-airtime-data',
    code: 'Connectivity',
    name: 'Mobile airtime and data',
    accessTier: 'Starter & Pro',
    summary:
      'Prepaid mobile airtime top-ups and regional mobile data bundles for everyday consumer and traveller demand.',
    examples: 'Prepaid Airtime · Data Bundles · Carrier Recharges',
  },
];

export const PRO_ONLY_CATEGORIES: DigitalCategory[] = [
  {
    id: 'social-media-services',
    code: 'Deferred',
    name: 'Social media services',
    accessTier: 'Pro Only',
    summary:
      'Deferred and currently unavailable pending owner approval and compliant supplier verification.',
    examples: 'Deferred — Not Currently Available',
  },
  {
    id: 'gaming-products',
    code: 'Gaming',
    name: 'Gaming products',
    accessTier: 'Pro Only',
    summary:
      'Official publisher game credits, expansion passes, and authorised platform top-up vouchers.',
    examples: 'Official Game Credits · Season Passes · Console Codes',
  },
  {
    id: 'digital-gift-cards',
    code: 'Vouchers',
    name: 'Digital gift cards',
    accessTier: 'Pro Only',
    summary:
      'Authorised retail, app store, and streaming gift vouchers delivered digitally with clear redemption instructions.',
    examples: 'Retail Cards · App Store Credit · Streaming Vouchers',
  },
  {
    id: 'usa-esim-services',
    code: 'Travel Connectivity',
    name: 'USA eSIM services',
    accessTier: 'Pro Only',
    summary:
      'Prepaid USA data eSIM plans activated via QR code for international visitors, remote teams, and business travel.',
    examples: 'USA 5GB Plans · USA Unlimited Travel Data · QR Activation',
  },
  {
    id: 'email-addresses',
    code: 'Workspace',
    name: 'Email addresses',
    accessTier: 'Pro Only',
    summary:
      'Custom domain business email mailboxes and professional workspace inbox seats for startups and solo operators.',
    examples: 'Custom Domain Inboxes · Team Aliases · Business Mailboxes',
  },
  {
    id: 'proxy-services',
    code: 'Network & QA',
    name: 'Proxy services',
    accessTier: 'Pro Only',
    summary:
      'Authorised commercial static IP and network routing plans used for QA geo-testing, monitoring, and privacy.',
    examples: 'Commercial Static IPs · QA Testing Routes · Secure Gateways',
  },
];

export const ALL_DIGITAL_CATEGORIES: DigitalCategory[] = [
  ...STARTER_PRO_CATEGORIES,
  ...PRO_ONLY_CATEGORIES,
];

export const PLATFORM_BENEFITS = [
  {
    id: 'multi-tenant',
    kicker: 'Why HUSTLE HUB',
    title: 'Independent branded storefronts for every reseller',
    description:
      'Run a clean, customer-facing digital storefront under your own brand name with clear product access aligned to your subscription tier.',
    span: 'lg:col-span-2',
  },
  {
    id: 'clear-entitlements',
    kicker: 'Structured Growth',
    title: 'Clear Starter-to-Pro expansion path',
    description:
      'Begin immediately with Virtual numbers and Mobile airtime and data, then expand into six Pro-exclusive product verticals when ready.',
    span: 'lg:col-span-1',
  },
  {
    id: 'operations',
    kicker: 'Unified Workspace',
    title: 'Orders, customers, and store setup in one shell',
    description:
      'Keep buyer records, storefront configuration, and catalog listings organised inside one distraction-free dashboard.',
    span: 'lg:col-span-1',
  },
  {
    id: 'smart-profit',
    kicker: 'Pro Intelligence',
    title: 'Smart Profit Engine built for pricing clarity',
    description:
      'Pro resellers gain access to our dedicated margin modeling and performance insight suite—covering profit calculation, price guidance, and product trend views.',
    span: 'lg:col-span-2',
  },
];

export const SMART_PROFIT_CAPABILITIES: SmartProfitCapability[] = [
  {
    id: 'profit-calc',
    number: '01.',
    title: 'Profit calculator',
    description:
      'Model wholesale supply cost, retail price, and estimated fee deductions before publishing any product.',
    previewNote: 'Interactive client-side calculator preview available in Dashboard',
  },
  {
    id: 'price-recs',
    number: '02.',
    title: 'Selling-price recommendations',
    description:
      'Planned guidance ranges to help resellers position digital products competitively while protecting unit margin.',
    previewNote: 'Illustrative preview only — live market pricing not yet active',
  },
  {
    id: 'product-profitability',
    number: '03.',
    title: 'Product profitability analysis',
    description:
      'Side-by-side comparison of gross margin, net unit spread, and fee impact across catalog categories.',
    previewNote: 'Illustrative preview using sample catalog margins',
  },
  {
    id: 'sales-trend',
    number: '04.',
    title: 'Sales trend analysis',
    description:
      'Visualise revenue and profit velocity across weekly and monthly cycles to spot seasonal digital demand.',
    previewNote: 'Illustrative sample series shown in Overview & Engine preview',
  },
  {
    id: 'perf-insights',
    number: '05.',
    title: 'Product performance insights',
    description:
      'Identify top-converting listings, repeat-order categories, and slower-moving inventory across your store.',
    previewNote: 'Illustrative product ranking layout only',
  },
  {
    id: 'biz-recs',
    number: '06.',
    title: 'Business recommendations',
    description:
      'Planned actionable prompts to help Pro store owners refine catalog mix, pricing tiers, and bundle offers.',
    previewNote: 'Planned Pro capability — real AI analysis not operational in M1',
  },
];

export const PROFIT_MODEL_BREAKDOWN = [
  {
    step: '01',
    label: 'Wholesale Supply Cost',
    amount: '$16.00',
    detail: 'Illustrative wholesale cost for an authorised digital product unit.',
  },
  {
    step: '02',
    label: 'Your Storefront Retail Price',
    amount: '$24.00',
    detail: 'Retail price set on your branded customer storefront.',
  },
  {
    step: '03',
    label: 'Platform Fee (2.5%)',
    amount: '-$0.60',
    detail: 'Current 2.5% HUSTLE HUB platform fee modeled before checkout. Payment gateway fees are estimated separately.',
  },
  {
    step: '04',
    label: 'Estimated Reseller Profit',
    amount: '+$7.40',
    detail: 'Illustrative margin before payment gateway processing fees (30.8% margin).',
  },
];

export const STOREFRONT_PREVIEW_ITEMS: Array<{
  id: string;
  category: string;
  accessTier: AccessTier;
  name: string;
  delivery: string;
  price: string;
}> = [
  {
    id: 'sf-1',
    category: 'Mobile airtime and data',
    accessTier: 'Starter & Pro',
    name: 'Global 5GB Mobile Data & Airtime Pack',
    delivery: 'Instant Recharge',
    price: '$14.00',
  },
  {
    id: 'sf-2',
    category: 'USA eSIM services',
    accessTier: 'Pro Only',
    name: 'USA 10GB Travel Data eSIM (30 Days)',
    delivery: 'Instant QR Delivery',
    price: '$24.00',
  },
  {
    id: 'sf-3',
    category: 'Digital gift cards',
    accessTier: 'Pro Only',
    name: 'CloudPlay $50 Digital Gift Voucher',
    delivery: 'Official PIN Code',
    price: '$50.00',
  },
];

const starterCatalogIntro = calculateIntroMonthlyPricing('starter');
const proCatalogIntro = calculateIntroMonthlyPricing('pro');

export const SUBSCRIPTION_PLANS_PREVIEW: SubscriptionPlanPreview[] = [
  {
    id: 'starter',
    name: 'Starter',
    positioning: 'Essential products and tools for starting a digital reselling business.',
    pricePlaceholder: `${formatNairaCurrency(STARTER_MONTHLY_PRICE_NAIRA)}/month`,
    priceNote: `${INTRO_MONTHLY_DISCOUNT_PERCENT}% off first month (${starterCatalogIntro.formattedFirstMonthTotal}) for eligible new subscribers · Save 10% quarterly · 2 months free yearly`,
    summary:
      'Designed for new resellers launching a focused storefront with core telecom and airtime essentials.',
    entitlements: [
      'Virtual numbers catalog access',
      'Mobile airtime and data catalog access',
      'Branded customer storefront setup',
      'Core order & customer records',
      'Standard storefront overview metrics',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    positioning: 'Expanded product access, advanced business tools and the Smart Profit Engine.',
    pricePlaceholder: `${formatNairaCurrency(PRO_MONTHLY_PRICE_NAIRA)}/month`,
    priceNote: `${INTRO_MONTHLY_DISCOUNT_PERCENT}% off first month (${proCatalogIntro.formattedFirstMonthTotal}) for eligible new subscribers · Save 10% quarterly · 2 months free yearly`,
    summary:
      'Expanded platform access unlocking five Pro-exclusive product verticals, advanced analytics, and the Smart Profit Engine. Social media services remain deferred.',
    entitlements: [
      'Everything in Starter (Virtual numbers, Mobile airtime & data)',
      'Pro-only catalog: Gaming products, Digital gift cards',
      'Pro-only catalog: USA eSIM services, Email addresses, Proxy services',
      'Smart Profit Engine (calculator, pricing, profitability & trend tools)',
      'Advanced business insights & multi-category storefront tools',
    ],
    highlighted: true,
  },
];

export const PLAN_COMPARISON_MATRIX: PlanComparisonRow[] = [
  {
    feature: 'Virtual numbers',
    categoryGroup: 'Catalog Access',
    starter: 'Included',
    pro: 'Included',
  },
  {
    feature: 'Mobile airtime and data',
    categoryGroup: 'Catalog Access',
    starter: 'Included',
    pro: 'Included',
  },
  {
    feature: 'Social media services (deferred)',
    categoryGroup: 'Catalog Access',
    starter: 'Unavailable',
    pro: 'Deferred / Unavailable',
  },
  {
    feature: 'Gaming products',
    categoryGroup: 'Catalog Access',
    starter: 'Not included',
    pro: 'Pro Only',
  },
  {
    feature: 'Digital gift cards',
    categoryGroup: 'Catalog Access',
    starter: 'Not included',
    pro: 'Pro Only',
  },
  {
    feature: 'USA eSIM services',
    categoryGroup: 'Catalog Access',
    starter: 'Not included',
    pro: 'Pro Only',
  },
  {
    feature: 'Email addresses',
    categoryGroup: 'Catalog Access',
    starter: 'Not included',
    pro: 'Pro Only',
  },
  {
    feature: 'Proxy services',
    categoryGroup: 'Catalog Access',
    starter: 'Not included',
    pro: 'Pro Only',
  },
  {
    feature: 'Branded Storefront & Order Ledger',
    categoryGroup: 'Business & Profit Tools',
    starter: 'Included',
    pro: 'Included',
  },
  {
    feature: 'Smart Profit Engine (6-tool suite)',
    categoryGroup: 'Business & Profit Tools',
    starter: 'Not included',
    pro: 'Pro Exclusive',
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-1',
    question: 'Which product categories are available on Starter vs. Pro?',
    answer:
      'Starter includes Virtual numbers and Mobile airtime and data—giving new entrepreneurs essential products to begin reselling. Pro unlocks those core categories plus Gaming products, Digital gift cards, USA eSIM services, Email addresses, and Proxy services. Social media services are currently deferred and unavailable.',
  },
  {
    id: 'faq-2',
    question: 'Is the Smart Profit Engine available on the Starter plan?',
    answer:
      'No. The Smart Profit Engine—including its profit calculator, selling-price recommendations, profitability analysis, sales trend analysis, performance insights, and business recommendations—is a Pro-exclusive feature.',
  },
  {
    id: 'faq-3',
    question: 'How are Starter and Pro subscriptions priced?',
    answer:
      'Starter is ₦5,000 per month and Pro is ₦18,000 per month. Eligible new subscribers receive 15% off their first monthly payment only (₦4,250 Starter or ₦15,300 Pro), quarterly billing saves 10%, and yearly billing provides two months free.',
  },
  {
    id: 'faq-4',
    question: 'Are live payments, AI insights, or live supplier fulfilments active yet?',
    answer:
      'No. HUSTLE HUB currently runs in sandbox mode with simulated payments, demonstration metrics, and illustrative supplier listings while live payment settlement and verified supplier integrations are pending.',
  },
];

export const DEMO_CATALOG_PRODUCTS: DemoCatalogProduct[] = [
  {
    id: 'prod-01',
    title: 'Business Virtual Number (US/UK Local Line)',
    category: 'Virtual numbers',
    accessTier: 'Starter & Pro',
    vendor: 'VoiceBridge Telecom',
    wholesalePrice: 4.5,
    suggestedRetail: 9.0,
    wholesaleNaira: 6100,
    suggestedRetailNaira: 8500,
    deliveryType: 'Instant Number Assignment',
    licenseType: 'Monthly Authorised Line',
    status: 'Active',
  },
  {
    id: 'prod-02',
    title: 'Prepaid Mobile Airtime & 5GB Data Bundle',
    category: 'Mobile airtime and data',
    accessTier: 'Starter & Pro',
    vendor: 'CarrierDirect Hub',
    wholesalePrice: 10.5,
    suggestedRetail: 14.0,
    wholesaleNaira: 1850,
    suggestedRetailNaira: 2200,
    deliveryType: 'Direct Carrier Top-Up',
    licenseType: 'Prepaid Recharge',
    status: 'Active',
  },
  {
    id: 'prod-03',
    title: 'Creator Social Scheduling Suite (1 Seat)',
    category: 'Social media services',
    accessTier: 'Pro Only',
    vendor: 'SocialDesk Partner',
    wholesalePrice: 11.0,
    suggestedRetail: 19.0,
    wholesaleNaira: 12000,
    suggestedRetailNaira: 17500,
    deliveryType: 'Partner Seat Activation',
    licenseType: 'Authorised Monthly Seat',
    status: 'Active',
  },
  {
    id: 'prod-04',
    title: 'Apex Arena 2,400 Official Gaming Credits',
    category: 'Gaming products',
    accessTier: 'Pro Only',
    vendor: 'Apex Official Partner Hub',
    wholesalePrice: 17.25,
    suggestedRetail: 21.5,
    wholesaleNaira: 19500,
    suggestedRetailNaira: 25000,
    deliveryType: 'Instant Publisher Key',
    licenseType: 'Official Region-Free PIN',
    status: 'Active',
  },
  {
    id: 'prod-05',
    title: 'CloudPlay $25 Digital Gift Card',
    category: 'Digital gift cards',
    accessTier: 'Pro Only',
    vendor: 'CloudPlay Authorised Distributor',
    wholesalePrice: 22.0,
    suggestedRetail: 25.0,
    wholesaleNaira: 34500,
    suggestedRetailNaira: 39500,
    deliveryType: 'Official Digital Code',
    licenseType: 'Authorised Retail Voucher',
    status: 'Active',
  },
  {
    id: 'prod-06',
    title: 'USA 10GB Travel Data eSIM (30 Days)',
    category: 'USA eSIM services',
    accessTier: 'Pro Only',
    vendor: 'USRoam Telecom Partner',
    wholesalePrice: 16.0,
    suggestedRetail: 24.0,
    wholesaleNaira: 21500,
    suggestedRetailNaira: 28000,
    deliveryType: 'Instant QR Profile',
    licenseType: 'Authorised USA Carrier Plan',
    status: 'Active',
  },
  {
    id: 'prod-07',
    title: 'Custom Domain Business Email Seat',
    category: 'Email addresses',
    accessTier: 'Pro Only',
    vendor: 'MailCraft Workspace',
    wholesalePrice: 3.5,
    suggestedRetail: 7.5,
    wholesaleNaira: 4800,
    suggestedRetailNaira: 8500,
    deliveryType: 'Provisioned Mailbox Seat',
    licenseType: 'Annual Business Mailbox',
    status: 'Active',
  },
  {
    id: 'prod-08',
    title: 'Commercial Static IP QA Proxy (Monthly)',
    category: 'Proxy services',
    accessTier: 'Pro Only',
    vendor: 'NetRoute Commercial',
    wholesalePrice: 12.0,
    suggestedRetail: 22.0,
    wholesaleNaira: 15000,
    suggestedRetailNaira: 23500,
    deliveryType: 'Dedicated Credential Endpoint',
    licenseType: 'Authorised Business Network',
    status: 'Draft',
  },
  {
    id: 'prod-09',
    title: 'Call of Duty Mobile (CODM) CP Top-Up — Demo Listing',
    category: 'Gaming products',
    accessTier: 'Pro Only',
    vendor: 'Authorised Gaming Partner (Demo)',
    wholesalePrice: 4.9,
    suggestedRetail: 6.4,
    wholesaleNaira: 6800,
    suggestedRetailNaira: 8800,
    deliveryType: 'Demo Sandbox Top-Up Voucher',
    licenseType: 'Demo Only — Verify Live Supplier Rates',
    status: 'Active',
  },
];

export const DEMO_SALES_PERFORMANCE: DemoSalesPoint[] = [
  { day: 'Mon', revenue: 320, profit: 78, revenueNaira: 52000, profitNaira: 12800 },
  { day: 'Tue', revenue: 460, profit: 112, revenueNaira: 74000, profitNaira: 18400 },
  { day: 'Wed', revenue: 390, profit: 94, revenueNaira: 64000, profitNaira: 15600 },
  { day: 'Thu', revenue: 610, profit: 152, revenueNaira: 92000, profitNaira: 23100 },
  { day: 'Fri', revenue: 540, profit: 134, revenueNaira: 81000, profitNaira: 19800 },
  { day: 'Sat', revenue: 720, profit: 184, revenueNaira: 112000, profitNaira: 28200 },
  { day: 'Sun', revenue: 680, profit: 171, revenueNaira: 97000, profitNaira: 24500 },
];

export const DEMO_POPULAR_PRODUCTS: DemoPopularProduct[] = [
  {
    id: 'pop-1',
    title: 'Prepaid Mobile Airtime & 5GB Data Bundle',
    category: 'Mobile airtime and data',
    accessTier: 'Starter & Pro',
    demoUnits: 42,
    demoRevenue: 588.0,
    demoProfit: 147.0,
    demoRevenueNaira: 92400,
    demoProfitNaira: 14700,
  },
  {
    id: 'pop-2',
    title: 'Business Virtual Number (US/UK Local Line)',
    category: 'Virtual numbers',
    accessTier: 'Starter & Pro',
    demoUnits: 31,
    demoRevenue: 279.0,
    demoProfit: 139.5,
    demoRevenueNaira: 263500,
    demoProfitNaira: 74400,
  },
  {
    id: 'pop-3',
    title: 'USA 10GB Travel Data eSIM (30 Days)',
    category: 'USA eSIM services',
    accessTier: 'Pro Only',
    demoUnits: 28,
    demoRevenue: 672.0,
    demoProfit: 224.0,
    demoRevenueNaira: 168000,
    demoProfitNaira: 39000,
  },
  {
    id: 'pop-4',
    title: 'CloudPlay $25 Digital Gift Card',
    category: 'Digital gift cards',
    accessTier: 'Pro Only',
    demoUnits: 22,
    demoRevenue: 550.0,
    demoProfit: 66.0,
    demoRevenueNaira: 118500,
    demoProfitNaira: 15000,
  },
];

export const DEMO_ORDERS: DemoOrderRecord[] = [
  {
    id: 'ORD-1042',
    customerName: 'Tunde Bello',
    customerEmail: 'tunde.bello@example.com',
    productTitle: 'Prepaid Mobile Airtime & 5GB Data Bundle',
    accessTier: 'Starter & Pro',
    amount: 14.0,
    amountNaira: 2200,
    profitDemo: 3.5,
    profitDemoNaira: 350,
    status: 'Fulfilled',
    createdAt: '2026-12-14',
  },
  {
    id: 'ORD-1041',
    customerName: 'Adaeze Okafor',
    customerEmail: 'adaeze@oakfield.example',
    productTitle: 'USA 10GB Travel Data eSIM (30 Days)',
    accessTier: 'Pro Only',
    amount: 24.0,
    amountNaira: 28000,
    profitDemo: 6.8,
    profitDemoNaira: 6500,
    status: 'Fulfilled',
    createdAt: '2026-12-13',
  },
  {
    id: 'ORD-1040',
    customerName: 'Chidi Nwosu',
    customerEmail: 'chidi@atelierk.example',
    productTitle: 'Apex Arena 2,400 Official Gaming Credits',
    accessTier: 'Pro Only',
    amount: 21.5,
    amountNaira: 25000,
    profitDemo: 4.25,
    profitDemoNaira: 5500,
    status: 'Pending Review',
    createdAt: '2026-12-12',
  },
  {
    id: 'ORD-1039',
    customerName: 'Zainab Musa',
    customerEmail: 'zainab@harbourops.example',
    productTitle: 'Business Virtual Number (US/UK Local Line)',
    accessTier: 'Starter & Pro',
    amount: 9.0,
    amountNaira: 8500,
    profitDemo: 4.5,
    profitDemoNaira: 2400,
    status: 'Fulfilled',
    createdAt: '2026-12-11',
  },
];

export const DEMO_TRANSACTIONS: DemoTransactionRecord[] = [
  {
    id: 'TXN-801',
    reference: 'ORD-1042',
    type: 'Order Credit (Demo)',
    detail: 'MTN 5GB Data Bundle sale',
    amountNaira: 2200,
    direction: 'credit',
    dateLabel: '14 Dec 2026',
  },
  {
    id: 'TXN-802',
    reference: 'ORD-1041',
    type: 'Order Credit (Demo)',
    detail: 'USA 10GB Travel Data eSIM sale',
    amountNaira: 28000,
    direction: 'credit',
    dateLabel: '13 Dec 2026',
  },
  {
    id: 'TXN-803',
    reference: 'SUP-1041',
    type: 'Supply Cost (Demo)',
    detail: 'USA eSIM wholesale unit allocation',
    amountNaira: 21500,
    direction: 'debit',
    dateLabel: '13 Dec 2026',
  },
  {
    id: 'TXN-804',
    reference: 'ORD-1039',
    type: 'Order Credit (Demo)',
    detail: 'Business Virtual Number sale',
    amountNaira: 8500,
    direction: 'credit',
    dateLabel: '11 Dec 2026',
  },
];

export const DEMO_CUSTOMERS: DemoCustomerRecord[] = [
  {
    id: 'CUS-201',
    name: 'Tunde Bello',
    email: 'tunde.bello@example.com',
    ordersCount: 3,
    lifetimeDemoTotal: 64.0,
    lifetimeDemoNaira: 19200,
    lastActivity: '2026-12-14',
  },
  {
    id: 'CUS-202',
    name: 'Adaeze Okafor',
    email: 'adaeze@oakfield.example',
    ordersCount: 2,
    lifetimeDemoTotal: 48.0,
    lifetimeDemoNaira: 56000,
    lastActivity: '2026-12-13',
  },
  {
    id: 'CUS-203',
    name: 'Chidi Nwosu',
    email: 'chidi@atelierk.example',
    ordersCount: 1,
    lifetimeDemoTotal: 21.5,
    lifetimeDemoNaira: 25000,
    lastActivity: '2026-12-12',
  },
  {
    id: 'CUS-204',
    name: 'Zainab Musa',
    email: 'zainab@harbourops.example',
    ordersCount: 2,
    lifetimeDemoTotal: 33.0,
    lifetimeDemoNaira: 27000,
    lastActivity: '2026-12-11',
  },
];

export const DEMO_NOTIFICATIONS: DemoNotification[] = [
  {
    id: 'notif-1',
    title: 'Demonstration Workspace Active',
    detail: 'M1 preview uses sample data only. No live payments or AI engines are running.',
    timeLabel: 'Just now',
    unread: true,
  },
  {
    id: 'notif-2',
    title: 'Catalog Access Tiers Aligned',
    detail: 'Starter & Pro vs. Pro Only product entitlements are loaded in demo mode.',
    timeLabel: '2h ago',
    unread: true,
  },
  {
    id: 'notif-3',
    title: 'Storefront Slug Reserved (Demo)',
    detail: 'northstar-digital.hustlehub.app preview is ready in Store Builder.',
    timeLabel: '1d ago',
    unread: false,
  },
];
