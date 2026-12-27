import { LANDING_FAQ_ITEMS } from '../data/landingContent.ts';
import { HELP_FAQ_ITEMS, PRICING_FAQ_ITEMS } from '../data/commercialPagesContent.ts';
import {
  AIRTIME_DATA_FAQ_ITEMS,
  VIRTUAL_NUMBERS_FAQ_ITEMS,
} from '../data/servicePagesContent.ts';
import {
  GAMING_FAQ_ITEMS,
  GIFT_CARDS_FAQ_ITEMS,
  USA_ESIM_FAQ_ITEMS,
} from '../data/proProductPagesContent.ts';
import { OFFICIAL_CONTACT_EMAIL } from '../data/legalPolicies.ts';
import {
  INTRO_MONTHLY_DISCOUNT_PERCENT,
  PRO_MONTHLY_PRICE_NAIRA,
  STARTER_MONTHLY_PRICE_NAIRA,
  calculateIntroMonthlyPricing,
  calculatePlanPricing,
} from '../data/pricing.ts';
import { matchAppRoute, normalizePathname } from './router.ts';

export const SITE_NAME = 'HUSTLE HUB';
export const DEFAULT_LOCALE = 'en_NG';
export const OG_IMAGE_PATH = '/og-image.png';
export const LOGO_IMAGE_PATH = '/icon-512.png';
export const OG_IMAGE_ALT =
  'HUSTLE HUB — Digital commerce reseller storefronts for Nigerian entrepreneurs';

export const HOME_SEO_TITLE = 'HUSTLE HUB — Digital Commerce & Reseller Storefronts';
export const HOME_SEO_DESCRIPTION =
  'Launch your branded reseller storefront for virtual numbers, airtime and data, and digital products. Built for Nigerian entrepreneurs on HUSTLE HUB.';

export interface RouteSeoMetadata {
  title: string;
  description: string;
  robots: 'index, follow' | 'noindex, follow' | 'noindex, nofollow';
  canonicalUrl: string | null;
  ogType: 'website';
  ogSiteName: string;
  ogLocale: string;
  ogTitle: string;
  ogDescription: string;
  ogUrl: string | null;
  ogImage: string;
  ogImageAlt: string;
  twitterCard: 'summary_large_image';
  twitterTitle: string;
  twitterDescription: string;
  twitterImage: string;
  twitterImageAlt: string;
}

export function resolveValidOrigin(candidate?: string | null, fallback = 'http://localhost:3000'): string {
  const trimmed = candidate?.trim();
  if (trimmed) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Fall through to fallback origin
    }
  }
  return fallback;
}

export function buildCanonicalUrl(pathname: string, baseUrl: string): string | null {
  const matched = matchAppRoute(pathname);
  if (!matched || matched.robots !== 'index, follow') {
    return null;
  }
  const origin = resolveValidOrigin(baseUrl);
  const normalized = normalizePathname(pathname);
  return normalized === '/' ? `${origin}/` : `${origin}${normalized}`;
}

export function buildRouteSeoMetadata(pathname: string, baseUrl: string): RouteSeoMetadata {
  const origin = resolveValidOrigin(baseUrl);
  const matched = matchAppRoute(pathname);
  const isHome = matched?.path === '/';
  const isIndexable = matched?.robots === 'index, follow';

  const title = isHome
    ? HOME_SEO_TITLE
    : matched
      ? matched.title
      : 'Page Not Found — HUSTLE HUB';
  const description = isHome
    ? HOME_SEO_DESCRIPTION
    : matched
      ? matched.description
      : 'The requested page could not be found on HUSTLE HUB.';
  const robots: 'index, follow' | 'noindex, follow' | 'noindex, nofollow' = matched
    ? matched.robots
    : 'noindex, nofollow';
  const canonicalUrl = isIndexable ? buildCanonicalUrl(pathname, origin) : null;
  const absoluteImageUrl = `${origin}${OG_IMAGE_PATH}`;

  return {
    title,
    description,
    robots,
    canonicalUrl,
    ogType: 'website',
    ogSiteName: SITE_NAME,
    ogLocale: DEFAULT_LOCALE,
    ogTitle: title,
    ogDescription: description,
    ogUrl: canonicalUrl,
    ogImage: absoluteImageUrl,
    ogImageAlt: OG_IMAGE_ALT,
    twitterCard: 'summary_large_image',
    twitterTitle: title,
    twitterDescription: description,
    twitterImage: absoluteImageUrl,
    twitterImageAlt: OG_IMAGE_ALT,
  };
}

function buildSoftwareOffers(baseUrl: string, offerTargetUrl: string) {
  const starterIntro = calculateIntroMonthlyPricing('starter');
  const starterQuarterly = calculatePlanPricing('starter', 'quarterly');
  const starterYearly = calculatePlanPricing('starter', 'yearly');

  const proIntro = calculateIntroMonthlyPricing('pro');
  const proQuarterly = calculatePlanPricing('pro', 'quarterly');
  const proYearly = calculatePlanPricing('pro', 'yearly');

  const origin = resolveValidOrigin(baseUrl);
  const homeUrl = `${origin}/`;

  return {
    '@type': 'SoftwareApplication',
    '@id': `${homeUrl}#software`,
    name: SITE_NAME,
    url: homeUrl,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    description: HOME_SEO_DESCRIPTION,
    provider: {
      '@id': `${homeUrl}#organization`,
    },
    offers: [
      {
        '@type': 'Offer',
        name: 'Starter — Monthly Subscription',
        url: offerTargetUrl,
        price: String(STARTER_MONTHLY_PRICE_NAIRA),
        priceCurrency: 'NGN',
        priceSpecification: {
          '@type': 'UnitPriceSpecification',
          price: STARTER_MONTHLY_PRICE_NAIRA,
          priceCurrency: 'NGN',
          unitText: 'MONTH',
          billingDuration: 1,
          billingIncrement: 1,
        },
        description: `Regular monthly price ${starterIntro.formattedRegularMonthly}/month. Eligible new subscribers get ${INTRO_MONTHLY_DISCOUNT_PERCENT}% off their first month (${starterIntro.formattedFirstMonthTotal}, renewing at ${starterIntro.formattedRenewalMonthly}/month). Also available quarterly (${starterQuarterly.formattedTotal} for 3 months, save 10%) and yearly (${starterYearly.formattedTotal} for 12 months, 2 months free).`,
      },
      {
        '@type': 'Offer',
        name: 'Pro — Monthly Subscription',
        url: offerTargetUrl,
        price: String(PRO_MONTHLY_PRICE_NAIRA),
        priceCurrency: 'NGN',
        priceSpecification: {
          '@type': 'UnitPriceSpecification',
          price: PRO_MONTHLY_PRICE_NAIRA,
          priceCurrency: 'NGN',
          unitText: 'MONTH',
          billingDuration: 1,
          billingIncrement: 1,
        },
        description: `Regular monthly price ${proIntro.formattedRegularMonthly}/month. Eligible new subscribers get ${INTRO_MONTHLY_DISCOUNT_PERCENT}% off their first month (${proIntro.formattedFirstMonthTotal}, renewing at ${proIntro.formattedRenewalMonthly}/month). Also available quarterly (${proQuarterly.formattedTotal} for 3 months, save 10%) and yearly (${proYearly.formattedTotal} for 12 months, 2 months free).`,
      },
    ],
  };
}

function buildOrganizationNode(origin: string) {
  const homeUrl = `${origin}/`;
  return {
    '@type': 'Organization',
    '@id': `${homeUrl}#organization`,
    name: SITE_NAME,
    url: homeUrl,
    logo: {
      '@type': 'ImageObject',
      url: `${origin}${LOGO_IMAGE_PATH}`,
    },
    description: HOME_SEO_DESCRIPTION,
  };
}

function buildBreadcrumbNode(origin: string, pagePath: string, pageName: string) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: `${origin}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: pageName,
        item: `${origin}${pagePath}`,
      },
    ],
  };
}

export function buildHomepageJsonLd(baseUrl: string): Record<string, unknown> {
  const origin = resolveValidOrigin(baseUrl);
  const homeUrl = `${origin}/`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationNode(origin),
      {
        '@type': 'WebSite',
        '@id': `${homeUrl}#website`,
        url: homeUrl,
        name: SITE_NAME,
        inLanguage: 'en-NG',
        publisher: {
          '@id': `${homeUrl}#organization`,
        },
      },
      buildSoftwareOffers(origin, `${origin}/pricing`),
      {
        '@type': 'FAQPage',
        '@id': `${homeUrl}#faq`,
        mainEntity: LANDING_FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  };
}

export function buildRouteJsonLd(pathname: string, baseUrl: string): Record<string, unknown> | null {
  const matched = matchAppRoute(pathname);
  if (!matched || matched.robots !== 'index, follow') {
    return null;
  }

  const origin = resolveValidOrigin(baseUrl);
  const homeUrl = `${origin}/`;

  if (matched.path === '/') {
    return buildHomepageJsonLd(origin);
  }

  if (matched.path === '/pricing') {
    const pageUrl = `${origin}/pricing`;
    return {
      '@context': 'https://schema.org',
      '@graph': [
        buildOrganizationNode(origin),
        buildBreadcrumbNode(origin, '/pricing', 'Pricing'),
        {
          '@type': 'WebPage',
          '@id': `${pageUrl}#webpage`,
          url: pageUrl,
          name: matched.title,
          description: matched.description,
          inLanguage: 'en-NG',
          isPartOf: {
            '@id': `${homeUrl}#website`,
          },
        },
        buildSoftwareOffers(origin, pageUrl),
        {
          '@type': 'FAQPage',
          '@id': `${pageUrl}#faq`,
          mainEntity: PRICING_FAQ_ITEMS.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.answer,
            },
          })),
        },
      ],
    };
  }

  if (matched.path === '/about') {
    const pageUrl = `${origin}/about`;
    return {
      '@context': 'https://schema.org',
      '@graph': [
        buildOrganizationNode(origin),
        buildBreadcrumbNode(origin, '/about', 'About'),
        {
          '@type': 'AboutPage',
          '@id': `${pageUrl}#aboutpage`,
          url: pageUrl,
          name: matched.title,
          description: matched.description,
          inLanguage: 'en-NG',
          mainEntity: {
            '@id': `${homeUrl}#organization`,
          },
        },
      ],
    };
  }

  if (matched.path === '/help') {
    const pageUrl = `${origin}/help`;
    return {
      '@context': 'https://schema.org',
      '@graph': [
        buildOrganizationNode(origin),
        buildBreadcrumbNode(origin, '/help', 'Help Centre'),
        {
          '@type': 'FAQPage',
          '@id': `${pageUrl}#faq`,
          mainEntity: HELP_FAQ_ITEMS.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.answer,
            },
          })),
        },
      ],
    };
  }

  if (
    matched.path === '/terms' ||
    matched.path === '/privacy' ||
    matched.path === '/refund-policy' ||
    matched.path === '/acceptable-use'
  ) {
    const breadcrumbLabels: Record<string, string> = {
      '/terms': 'Terms of Service',
      '/privacy': 'Privacy Policy',
      '/refund-policy': 'Refund Policy',
      '/acceptable-use': 'Acceptable Use Policy',
    };
    const pageUrl = `${origin}${matched.path}`;
    return {
      '@context': 'https://schema.org',
      '@graph': [
        buildOrganizationNode(origin),
        buildBreadcrumbNode(origin, matched.path, breadcrumbLabels[matched.path]),
        {
          '@type': 'WebPage',
          '@id': `${pageUrl}#webpage`,
          url: pageUrl,
          name: matched.title,
          description: matched.description,
          inLanguage: 'en-NG',
          isPartOf: {
            '@id': `${homeUrl}#website`,
          },
        },
      ],
    };
  }

  if (matched.path === '/contact') {
    const pageUrl = `${origin}/contact`;
    return {
      '@context': 'https://schema.org',
      '@graph': [
        buildOrganizationNode(origin),
        buildBreadcrumbNode(origin, '/contact', 'Contact'),
        {
          '@type': 'ContactPage',
          '@id': `${pageUrl}#contactpage`,
          url: pageUrl,
          name: matched.title,
          description: matched.description,
          inLanguage: 'en-NG',
          isPartOf: {
            '@id': `${homeUrl}#website`,
          },
          mainEntity: {
            '@type': 'ContactPoint',
            contactType: 'customer support',
            email: OFFICIAL_CONTACT_EMAIL,
            areaServed: 'NG',
          },
        },
      ],
    };
  }

  if (matched.path === '/virtual-numbers') {
    const pageUrl = `${origin}/virtual-numbers`;
    return {
      '@context': 'https://schema.org',
      '@graph': [
        buildOrganizationNode(origin),
        buildBreadcrumbNode(origin, '/virtual-numbers', 'Virtual Numbers'),
        {
          '@type': 'WebPage',
          '@id': `${pageUrl}#webpage`,
          url: pageUrl,
          name: matched.title,
          description: matched.description,
          inLanguage: 'en-NG',
          isPartOf: {
            '@id': `${homeUrl}#website`,
          },
        },
        {
          '@type': 'Service',
          '@id': `${pageUrl}#service`,
          name: 'Virtual Numbers Reseller Category',
          serviceType: 'Digital Virtual Phone Number Reselling',
          description: matched.description,
          provider: {
            '@id': `${homeUrl}#organization`,
          },
          areaServed: 'NG',
        },
        {
          '@type': 'FAQPage',
          '@id': `${pageUrl}#faq`,
          mainEntity: VIRTUAL_NUMBERS_FAQ_ITEMS.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.answer,
            },
          })),
        },
      ],
    };
  }

  if (matched.path === '/airtime-data') {
    const pageUrl = `${origin}/airtime-data`;
    return {
      '@context': 'https://schema.org',
      '@graph': [
        buildOrganizationNode(origin),
        buildBreadcrumbNode(origin, '/airtime-data', 'Airtime & Data'),
        {
          '@type': 'WebPage',
          '@id': `${pageUrl}#webpage`,
          url: pageUrl,
          name: matched.title,
          description: matched.description,
          inLanguage: 'en-NG',
          isPartOf: {
            '@id': `${homeUrl}#website`,
          },
        },
        {
          '@type': 'Service',
          '@id': `${pageUrl}#service`,
          name: 'Mobile Airtime and Data Reseller Category',
          serviceType: 'Prepaid Mobile Airtime and Data Bundle Reselling',
          description: matched.description,
          provider: {
            '@id': `${homeUrl}#organization`,
          },
          areaServed: 'NG',
        },
        {
          '@type': 'FAQPage',
          '@id': `${pageUrl}#faq`,
          mainEntity: AIRTIME_DATA_FAQ_ITEMS.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.answer,
            },
          })),
        },
      ],
    };
  }

  if (
    matched.path === '/gift-cards' ||
    matched.path === '/gaming' ||
    matched.path === '/usa-esim'
  ) {
    const config = {
      '/gift-cards': {
        breadcrumb: 'Gift Cards',
        serviceName: 'Digital Gift Cards Reseller Category (Pro)',
        serviceType: 'Digital Gift Card Reselling (Sandbox Demo)',
        faqs: GIFT_CARDS_FAQ_ITEMS,
      },
      '/gaming': {
        breadcrumb: 'Gaming Products',
        serviceName: 'Gaming Products and Top-Ups Category (Pro)',
        serviceType: 'Digital Gaming Credits and Top-Up Reselling (Sandbox Demo)',
        faqs: GAMING_FAQ_ITEMS,
      },
      '/usa-esim': {
        breadcrumb: 'USA eSIM',
        serviceName: 'USA Travel Data eSIM Category (Pro)',
        serviceType: 'USA Travel Data eSIM Reselling (Sandbox Demo)',
        faqs: USA_ESIM_FAQ_ITEMS,
      },
    }[matched.path];

    const pageUrl = `${origin}${matched.path}`;
    return {
      '@context': 'https://schema.org',
      '@graph': [
        buildOrganizationNode(origin),
        buildBreadcrumbNode(origin, matched.path, config.breadcrumb),
        {
          '@type': 'WebPage',
          '@id': `${pageUrl}#webpage`,
          url: pageUrl,
          name: matched.title,
          description: matched.description,
          inLanguage: 'en-NG',
          isPartOf: {
            '@id': `${homeUrl}#website`,
          },
        },
        {
          '@type': 'Service',
          '@id': `${pageUrl}#service`,
          name: config.serviceName,
          serviceType: config.serviceType,
          description: matched.description,
          provider: {
            '@id': `${homeUrl}#organization`,
          },
          areaServed: 'NG',
        },
        {
          '@type': 'FAQPage',
          '@id': `${pageUrl}#faq`,
          mainEntity: config.faqs.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.answer,
            },
          })),
        },
      ],
    };
  }

  return null;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replaceAll('<', '\\u003c');
}

export function injectHeadSeoTags(
  html: string,
  meta: RouteSeoMetadata,
  jsonLd: Record<string, unknown> | null = null,
): string {
  let cleaned = html
    .replace(/<title>[\s\S]*?<\/title>\s*/gi, '')
    .replace(/<meta\s+[^>]*name=["'](?:description|robots|twitter:[^"']+)["'][^>]*>\s*/gi, '')
    .replace(/<meta\s+[^>]*property=["']og:[^"']+["'][^>]*>\s*/gi, '')
    .replace(/<link\s+[^>]*rel=["']canonical["'][^>]*>\s*/gi, '')
    .replace(/<script\s+[^>]*id=["']hh-jsonld["'][^>]*>[\s\S]*?<\/script>\s*/gi, '');

  const tags: string[] = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="robots" content="${escapeHtml(meta.robots)}" />`,
  ];

  if (meta.canonicalUrl) {
    tags.push(`<link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />`);
  }

  tags.push(
    `<meta property="og:type" content="${escapeHtml(meta.ogType)}" />`,
    `<meta property="og:site_name" content="${escapeHtml(meta.ogSiteName)}" />`,
    `<meta property="og:locale" content="${escapeHtml(meta.ogLocale)}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.ogTitle)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.ogDescription)}" />`,
  );

  if (meta.ogUrl) {
    tags.push(`<meta property="og:url" content="${escapeHtml(meta.ogUrl)}" />`);
  }

  tags.push(
    `<meta property="og:image" content="${escapeHtml(meta.ogImage)}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(meta.ogImageAlt)}" />`,
    `<meta name="twitter:card" content="${escapeHtml(meta.twitterCard)}" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.twitterTitle)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.twitterDescription)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(meta.twitterImage)}" />`,
    `<meta name="twitter:image:alt" content="${escapeHtml(meta.twitterImageAlt)}" />`,
  );

  if (jsonLd) {
    tags.push(`<script id="hh-jsonld" type="application/ld+json">${serializeJsonLd(jsonLd)}</script>`);
  }

  const block = tags.map((tag) => `    ${tag}`).join('\n');
  if (/<\/head>/i.test(cleaned)) {
    return cleaned.replace(/<\/head>/i, `${block}\n  </head>`);
  }
  return `${block}\n${cleaned}`;
}
