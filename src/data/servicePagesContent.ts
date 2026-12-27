import {
  INTRO_MONTHLY_DISCOUNT_PERCENT,
  PRO_MONTHLY_PRICE_NAIRA,
  STARTER_MONTHLY_PRICE_NAIRA,
  calculateIntroMonthlyPricing,
  formatNairaCurrency,
} from './pricing.ts';
import { DEFAULT_PLATFORM_FEE_BPS } from '../lib/catalog.ts';
import {
  DEMO_SEED_CORRIDOR_ISO_CODES,
  VIRTUAL_NUMBER_COUNTRIES,
} from './virtualNumberCountries.ts';

export interface ServiceFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface AirtimePreviewNetwork {
  id: 'mtn' | 'airtel' | 'glo' | '9mobile';
  name: string;
  statusLabel: string;
  prefixHint: string;
}

export interface AirtimePreviewOption {
  id: string;
  kind: 'airtime' | 'data';
  label: string;
  sampleAmountNaira: number;
  note: string;
}

const PLATFORM_FEE_PERCENT = DEFAULT_PLATFORM_FEE_BPS / 100;
const STARTER_MONTHLY = formatNairaCurrency(STARTER_MONTHLY_PRICE_NAIRA);
const PRO_MONTHLY = formatNairaCurrency(PRO_MONTHLY_PRICE_NAIRA);
const STARTER_INTRO = calculateIntroMonthlyPricing('starter').formattedFirstMonthTotal;
const PRO_INTRO = calculateIntroMonthlyPricing('pro').formattedFirstMonthTotal;
const TOTAL_DIRECTORY_COUNTRIES = VIRTUAL_NUMBER_COUNTRIES.length;
const DEMO_CORRIDOR_COUNT = DEMO_SEED_CORRIDOR_ISO_CODES.size;
const PENDING_CORRIDOR_COUNT = TOTAL_DIRECTORY_COUNTRIES - DEMO_CORRIDOR_COUNT;

export const VIRTUAL_NUMBERS_FAQ_ITEMS: ServiceFaqItem[] = [
  {
    id: 'vn-countries',
    question: 'Which countries are currently available for virtual numbers?',
    answer: `The HUSTLE HUB directory lists ${TOTAL_DIRECTORY_COUNTRIES} countries across seven regions. Currently, ${DEMO_CORRIDOR_COUNT} countries (Nigeria, United States, United Kingdom, Canada, Kenya, South Africa, Germany, France, India, and the United Arab Emirates) are seeded as demonstration sandbox corridors for platform testing, while the remaining ${PENDING_CORRIDOR_COUNT} countries remain marked as awaiting approved live supplier integration. Live telecom allocation is not active yet.`,
  },
  {
    id: 'vn-apps',
    question: 'Will a virtual number work with WhatsApp, Telegram, or any specific third-party app?',
    answer:
      'HUSTLE HUB does not guarantee acceptance or compatibility with any specific third-party application, messaging platform, bank, or online service. Third-party platforms independently decide whether to accept virtual, VoIP, or shared numbers and may change their verification rules at any time. Always confirm that your intended use is permitted under both the third-party platform rules and HUSTLE HUB Acceptable Use standards.',
  },
  {
    id: 'vn-plans',
    question: 'Which HUSTLE HUB plans include virtual numbers?',
    answer: `Both Starter (${STARTER_MONTHLY}/month) and Pro (${PRO_MONTHLY}/month) include access to virtual numbers on your reseller storefront. Eligible new monthly subscribers receive ${INTRO_MONTHLY_DISCOUNT_PERCENT}% off their first month (${STARTER_INTRO} on Starter, ${PRO_INTRO} on Pro). Quarterly billing saves 10% and yearly billing provides 2 months free. There is no free plan.`,
  },
  {
    id: 'vn-delivery',
    question: 'Are virtual numbers provisioned live right now?',
    answer:
      'No. HUSTLE HUB currently operates in sandbox demonstration mode using a simulated supplier adapter. The interactive preview on this page and the authenticated marketplace simulate corridor selection and OTP verification flows for evaluation only. Real telephone numbers are not assigned and real payments are not charged until an approved live supplier integration is activated.',
  },
  {
    id: 'vn-failed-verification',
    question: 'What happens if a verification code fails to arrive or an order cannot be fulfilled?',
    answer:
      'Under HUSTLE HUB’s draft Refund Policy, confirmed non-delivery or supplier cancellation caused before successful allocation is eligible for review and resolution once live fulfilment launches. Because third-party platform rejection or misuse after a number is provisioned is outside supplier control, failed-verification reviews depend on supplier logs and acceptable-use compliance.',
  },
  {
    id: 'vn-fees',
    question: 'How does the 2.5% platform fee work on virtual number sales?',
    answer: `When a storefront order is completed, HUSTLE HUB deducts a ${PLATFORM_FEE_PERCENT}% platform fee from the reseller’s selling price. It is not added on top as a separate surcharge to your customer. Resellers also account for estimated payment gateway processing fees and wholesale supplier cost when setting their selling prices.`,
  },
];

export const AIRTIME_DATA_FAQ_ITEMS: ServiceFaqItem[] = [
  {
    id: 'ad-networks',
    question: 'Which Nigerian mobile networks will be supported?',
    answer:
      'HUSTLE HUB is designed for nationwide Nigerian airtime and data reselling, subject to verified network and supplier coverage. Live telecom/VTU supplier integration is currently pending, so exact carrier support and active routes will only be confirmed once approved live suppliers are connected and tested.',
  },
  {
    id: 'ad-pricing',
    question: 'Are the airtime amounts and data bundle prices on this page live quotes?',
    answer:
      'No. Any bundle or amount shown in the interactive preview is illustrative demonstration data based on the platform’s sandbox catalogue sample. Actual wholesale costs, available bundle denominations, validity periods, and retail margins will depend on approved live supplier feeds once integration is complete.',
  },
  {
    id: 'ad-plans',
    question: 'Do both Starter and Pro plans include mobile airtime and data?',
    answer: `Yes. Both Starter (${STARTER_MONTHLY}/month) and Pro (${PRO_MONTHLY}/month) include mobile airtime and data in your reseller storefront catalogue. Eligible new monthly subscribers receive ${INTRO_MONTHLY_DISCOUNT_PERCENT}% off their first monthly payment only (${STARTER_INTRO} on Starter, ${PRO_INTRO} on Pro). Quarterly billing saves 10% and yearly billing provides 2 months free. There is no free plan.`,
  },
  {
    id: 'ad-delivery',
    question: 'How fast is airtime and data delivery?',
    answer:
      'Live fulfilment is not active yet, and HUSTLE HUB does not guarantee fixed delivery speeds before approved telecom suppliers are connected. Once live fulfilment launches, actual processing times will depend on the supplier gateway and mobile network operator response.',
  },
  {
    id: 'ad-failed-orders',
    question: 'What happens if an airtime or data order fails or goes to the wrong number?',
    answer:
      'Once live fulfilment launches, orders that fail due to verified supplier or network rejection before delivery are eligible for review and resolution under the Refund Policy. However, airtime and data successfully credited to a recipient phone number entered by a customer or reseller are typically irreversible by telecom networks, so verifying the recipient number and network before checkout is essential.',
  },
  {
    id: 'ad-fees',
    question: 'Is the 2.5% platform fee charged to the customer?',
    answer: `No. The ${PLATFORM_FEE_PERCENT}% HUSTLE HUB platform fee is deducted from the reseller’s selling price on completed orders—it is not added as an extra customer surcharge. Payment gateway fees are modelled separately when resellers calculate their net margin.`,
  },
];

export const AIRTIME_PREVIEW_NETWORKS: ReadonlyArray<AirtimePreviewNetwork> = [
  {
    id: 'mtn',
    name: 'MTN Nigeria',
    statusLabel: 'Illustrative demo label — pending live supplier',
    prefixHint: 'e.g. 0803 / 0806 / 0903',
  },
  {
    id: 'airtel',
    name: 'Airtel Nigeria',
    statusLabel: 'Illustrative demo label — pending live supplier',
    prefixHint: 'e.g. 0802 / 0808 / 0902',
  },
  {
    id: 'glo',
    name: 'Glo Nigeria',
    statusLabel: 'Illustrative demo label — pending live supplier',
    prefixHint: 'e.g. 0805 / 0807 / 0905',
  },
  {
    id: '9mobile',
    name: '9mobile',
    statusLabel: 'Illustrative demo label — pending live supplier',
    prefixHint: 'e.g. 0809 / 0817 / 0909',
  },
];

export const AIRTIME_PREVIEW_AIRTIME_AMOUNTS: ReadonlyArray<AirtimePreviewOption> = [
  {
    id: 'airtime-sample-500',
    kind: 'airtime',
    label: '₦500 Airtime (Demo)',
    sampleAmountNaira: 500,
    note: 'Illustrative top-up amount only',
  },
  {
    id: 'airtime-sample-1000',
    kind: 'airtime',
    label: '₦1,000 Airtime (Demo)',
    sampleAmountNaira: 1000,
    note: 'Illustrative top-up amount only',
  },
  {
    id: 'airtime-sample-2000',
    kind: 'airtime',
    label: '₦2,000 Airtime (Demo)',
    sampleAmountNaira: 2000,
    note: 'Illustrative top-up amount only',
  },
  {
    id: 'airtime-sample-5000',
    kind: 'airtime',
    label: '₦5,000 Airtime (Demo)',
    sampleAmountNaira: 5000,
    note: 'Illustrative top-up amount only',
  },
];

export const AIRTIME_PREVIEW_DATA_SAMPLES: ReadonlyArray<AirtimePreviewOption> = [
  {
    id: 'data-demo-prod-02',
    kind: 'data',
    label: 'Prepaid 5GB Data Bundle (Sandbox Sample)',
    sampleAmountNaira: 2200,
    note: 'Based on sandbox catalogue item prod-02 (illustrative suggested retail, not a live carrier quote)',
  },
];
