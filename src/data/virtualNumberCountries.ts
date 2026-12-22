export type VirtualNumberRegion =
  | 'Africa'
  | 'Europe'
  | 'North America'
  | 'South America'
  | 'Asia'
  | 'Middle East'
  | 'Oceania';

export const VIRTUAL_NUMBER_REGIONS: ReadonlyArray<VirtualNumberRegion> = [
  'Africa',
  'Europe',
  'North America',
  'South America',
  'Asia',
  'Middle East',
  'Oceania',
];

export interface VirtualNumberCountryRef {
  isoCode: string;
  countryName: string;
  flag: string;
  dialCode: string;
  region: VirtualNumberRegion;
  popularRank: number;
  isDemoSeedCorridor: boolean;
}

export const DEMO_SEED_CORRIDOR_ISO_CODES: ReadonlySet<string> = new Set([
  'US',
  'GB',
  'CA',
  'NG',
  'KE',
  'ZA',
  'DE',
  'FR',
  'IN',
  'AE',
]);

export function isoCodeToFlagEmoji(isoCode: string): string {
  const upper = isoCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return '🌐';
  return String.fromCodePoint(
    0x1f1e6 + upper.charCodeAt(0) - 65,
    0x1f1e6 + upper.charCodeAt(1) - 65,
  );
}

interface RawCountryTuple {
  iso: string;
  name: string;
  dial: string;
  region: VirtualNumberRegion;
  pop?: number;
}

const RAW_ISO_COUNTRIES: RawCountryTuple[] = [
  // 10 Demo Seed Corridors + Top Popular Markets
  { iso: 'NG', name: 'Nigeria', dial: '+234', region: 'Africa', pop: 1 },
  { iso: 'US', name: 'United States', dial: '+1', region: 'North America', pop: 2 },
  { iso: 'GB', name: 'United Kingdom', dial: '+44', region: 'Europe', pop: 3 },
  { iso: 'CA', name: 'Canada', dial: '+1', region: 'North America', pop: 4 },
  { iso: 'KE', name: 'Kenya', dial: '+254', region: 'Africa', pop: 5 },
  { iso: 'ZA', name: 'South Africa', dial: '+27', region: 'Africa', pop: 6 },
  { iso: 'DE', name: 'Germany', dial: '+49', region: 'Europe', pop: 7 },
  { iso: 'FR', name: 'France', dial: '+33', region: 'Europe', pop: 8 },
  { iso: 'IN', name: 'India', dial: '+91', region: 'Asia', pop: 9 },
  { iso: 'AE', name: 'United Arab Emirates', dial: '+971', region: 'Middle East', pop: 10 },
  { iso: 'GH', name: 'Ghana', dial: '+233', region: 'Africa', pop: 11 },
  { iso: 'EG', name: 'Egypt', dial: '+20', region: 'Africa', pop: 12 },
  { iso: 'AU', name: 'Australia', dial: '+61', region: 'Oceania', pop: 13 },
  { iso: 'BR', name: 'Brazil', dial: '+55', region: 'South America', pop: 14 },
  { iso: 'SG', name: 'Singapore', dial: '+65', region: 'Asia', pop: 15 },
  { iso: 'NL', name: 'Netherlands', dial: '+31', region: 'Europe', pop: 16 },

  // Africa
  { iso: 'DZ', name: 'Algeria', dial: '+213', region: 'Africa' },
  { iso: 'AO', name: 'Angola', dial: '+244', region: 'Africa' },
  { iso: 'BJ', name: 'Benin', dial: '+229', region: 'Africa' },
  { iso: 'BW', name: 'Botswana', dial: '+267', region: 'Africa' },
  { iso: 'BF', name: 'Burkina Faso', dial: '+226', region: 'Africa' },
  { iso: 'CM', name: 'Cameroon', dial: '+237', region: 'Africa' },
  { iso: 'CV', name: 'Cabo Verde', dial: '+238', region: 'Africa' },
  { iso: 'CI', name: "Cote d'Ivoire", dial: '+225', region: 'Africa' },
  { iso: 'CD', name: 'Congo (DRC)', dial: '+243', region: 'Africa' },
  { iso: 'ET', name: 'Ethiopia', dial: '+251', region: 'Africa' },
  { iso: 'GA', name: 'Gabon', dial: '+241', region: 'Africa' },
  { iso: 'GM', name: 'Gambia', dial: '+220', region: 'Africa' },
  { iso: 'GN', name: 'Guinea', dial: '+224', region: 'Africa' },
  { iso: 'LS', name: 'Lesotho', dial: '+266', region: 'Africa' },
  { iso: 'LR', name: 'Liberia', dial: '+231', region: 'Africa' },
  { iso: 'MG', name: 'Madagascar', dial: '+261', region: 'Africa' },
  { iso: 'MW', name: 'Malawi', dial: '+265', region: 'Africa' },
  { iso: 'ML', name: 'Mali', dial: '+223', region: 'Africa' },
  { iso: 'MU', name: 'Mauritius', dial: '+230', region: 'Africa' },
  { iso: 'MA', name: 'Morocco', dial: '+212', region: 'Africa' },
  { iso: 'MZ', name: 'Mozambique', dial: '+258', region: 'Africa' },
  { iso: 'NA', name: 'Namibia', dial: '+264', region: 'Africa' },
  { iso: 'NE', name: 'Niger', dial: '+227', region: 'Africa' },
  { iso: 'RW', name: 'Rwanda', dial: '+250', region: 'Africa' },
  { iso: 'SN', name: 'Senegal', dial: '+221', region: 'Africa' },
  { iso: 'SL', name: 'Sierra Leone', dial: '+232', region: 'Africa' },
  { iso: 'TZ', name: 'Tanzania', dial: '+255', region: 'Africa' },
  { iso: 'TG', name: 'Togo', dial: '+228', region: 'Africa' },
  { iso: 'TN', name: 'Tunisia', dial: '+216', region: 'Africa' },
  { iso: 'UG', name: 'Uganda', dial: '+256', region: 'Africa' },
  { iso: 'ZM', name: 'Zambia', dial: '+260', region: 'Africa' },
  { iso: 'ZW', name: 'Zimbabwe', dial: '+263', region: 'Africa' },

  // Europe
  { iso: 'AL', name: 'Albania', dial: '+355', region: 'Europe' },
  { iso: 'AT', name: 'Austria', dial: '+43', region: 'Europe' },
  { iso: 'BE', name: 'Belgium', dial: '+32', region: 'Europe' },
  { iso: 'BA', name: 'Bosnia and Herzegovina', dial: '+387', region: 'Europe' },
  { iso: 'BG', name: 'Bulgaria', dial: '+359', region: 'Europe' },
  { iso: 'HR', name: 'Croatia', dial: '+385', region: 'Europe' },
  { iso: 'CY', name: 'Cyprus', dial: '+357', region: 'Europe' },
  { iso: 'CZ', name: 'Czechia', dial: '+420', region: 'Europe' },
  { iso: 'DK', name: 'Denmark', dial: '+45', region: 'Europe' },
  { iso: 'EE', name: 'Estonia', dial: '+372', region: 'Europe' },
  { iso: 'FI', name: 'Finland', dial: '+358', region: 'Europe' },
  { iso: 'GR', name: 'Greece', dial: '+30', region: 'Europe' },
  { iso: 'HU', name: 'Hungary', dial: '+36', region: 'Europe' },
  { iso: 'IS', name: 'Iceland', dial: '+354', region: 'Europe' },
  { iso: 'IE', name: 'Ireland', dial: '+353', region: 'Europe' },
  { iso: 'IT', name: 'Italy', dial: '+39', region: 'Europe' },
  { iso: 'LV', name: 'Latvia', dial: '+371', region: 'Europe' },
  { iso: 'LT', name: 'Lithuania', dial: '+370', region: 'Europe' },
  { iso: 'LU', name: 'Luxembourg', dial: '+352', region: 'Europe' },
  { iso: 'MT', name: 'Malta', dial: '+356', region: 'Europe' },
  { iso: 'MD', name: 'Moldova', dial: '+373', region: 'Europe' },
  { iso: 'ME', name: 'Montenegro', dial: '+382', region: 'Europe' },
  { iso: 'MK', name: 'North Macedonia', dial: '+389', region: 'Europe' },
  { iso: 'NO', name: 'Norway', dial: '+47', region: 'Europe' },
  { iso: 'PL', name: 'Poland', dial: '+48', region: 'Europe' },
  { iso: 'PT', name: 'Portugal', dial: '+351', region: 'Europe' },
  { iso: 'RO', name: 'Romania', dial: '+40', region: 'Europe' },
  { iso: 'RS', name: 'Serbia', dial: '+381', region: 'Europe' },
  { iso: 'SK', name: 'Slovakia', dial: '+421', region: 'Europe' },
  { iso: 'SI', name: 'Slovenia', dial: '+386', region: 'Europe' },
  { iso: 'ES', name: 'Spain', dial: '+34', region: 'Europe' },
  { iso: 'SE', name: 'Sweden', dial: '+46', region: 'Europe' },
  { iso: 'CH', name: 'Switzerland', dial: '+41', region: 'Europe' },
  { iso: 'UA', name: 'Ukraine', dial: '+380', region: 'Europe' },

  // North America & Caribbean
  { iso: 'BS', name: 'Bahamas', dial: '+1242', region: 'North America' },
  { iso: 'BB', name: 'Barbados', dial: '+1246', region: 'North America' },
  { iso: 'BZ', name: 'Belize', dial: '+501', region: 'North America' },
  { iso: 'CR', name: 'Costa Rica', dial: '+506', region: 'North America' },
  { iso: 'DO', name: 'Dominican Republic', dial: '+1809', region: 'North America' },
  { iso: 'SV', name: 'El Salvador', dial: '+503', region: 'North America' },
  { iso: 'GT', name: 'Guatemala', dial: '+502', region: 'North America' },
  { iso: 'HN', name: 'Honduras', dial: '+504', region: 'North America' },
  { iso: 'JM', name: 'Jamaica', dial: '+1876', region: 'North America' },
  { iso: 'MX', name: 'Mexico', dial: '+52', region: 'North America' },
  { iso: 'NI', name: 'Nicaragua', dial: '+505', region: 'North America' },
  { iso: 'PA', name: 'Panama', dial: '+507', region: 'North America' },
  { iso: 'PR', name: 'Puerto Rico', dial: '+1787', region: 'North America' },
  { iso: 'TT', name: 'Trinidad and Tobago', dial: '+1868', region: 'North America' },

  // South America
  { iso: 'AR', name: 'Argentina', dial: '+54', region: 'South America' },
  { iso: 'BO', name: 'Bolivia', dial: '+591', region: 'South America' },
  { iso: 'CL', name: 'Chile', dial: '+56', region: 'South America' },
  { iso: 'CO', name: 'Colombia', dial: '+57', region: 'South America' },
  { iso: 'EC', name: 'Ecuador', dial: '+593', region: 'South America' },
  { iso: 'GY', name: 'Guyana', dial: '+592', region: 'South America' },
  { iso: 'PY', name: 'Paraguay', dial: '+595', region: 'South America' },
  { iso: 'PE', name: 'Peru', dial: '+51', region: 'South America' },
  { iso: 'SR', name: 'Suriname', dial: '+597', region: 'South America' },
  { iso: 'UY', name: 'Uruguay', dial: '+598', region: 'South America' },

  // Asia
  { iso: 'AM', name: 'Armenia', dial: '+374', region: 'Asia' },
  { iso: 'AZ', name: 'Azerbaijan', dial: '+994', region: 'Asia' },
  { iso: 'BD', name: 'Bangladesh', dial: '+880', region: 'Asia' },
  { iso: 'KH', name: 'Cambodia', dial: '+855', region: 'Asia' },
  { iso: 'CN', name: 'China', dial: '+86', region: 'Asia' },
  { iso: 'GE', name: 'Georgia', dial: '+995', region: 'Asia' },
  { iso: 'HK', name: 'Hong Kong', dial: '+852', region: 'Asia' },
  { iso: 'ID', name: 'Indonesia', dial: '+62', region: 'Asia' },
  { iso: 'JP', name: 'Japan', dial: '+81', region: 'Asia' },
  { iso: 'KZ', name: 'Kazakhstan', dial: '+7', region: 'Asia' },
  { iso: 'KR', name: 'South Korea', dial: '+82', region: 'Asia' },
  { iso: 'MY', name: 'Malaysia', dial: '+60', region: 'Asia' },
  { iso: 'MN', name: 'Mongolia', dial: '+976', region: 'Asia' },
  { iso: 'NP', name: 'Nepal', dial: '+977', region: 'Asia' },
  { iso: 'PK', name: 'Pakistan', dial: '+92', region: 'Asia' },
  { iso: 'PH', name: 'Philippines', dial: '+63', region: 'Asia' },
  { iso: 'LK', name: 'Sri Lanka', dial: '+94', region: 'Asia' },
  { iso: 'TW', name: 'Taiwan', dial: '+886', region: 'Asia' },
  { iso: 'TH', name: 'Thailand', dial: '+66', region: 'Asia' },
  { iso: 'UZ', name: 'Uzbekistan', dial: '+998', region: 'Asia' },
  { iso: 'VN', name: 'Vietnam', dial: '+84', region: 'Asia' },

  // Middle East
  { iso: 'BH', name: 'Bahrain', dial: '+973', region: 'Middle East' },
  { iso: 'IL', name: 'Israel', dial: '+972', region: 'Middle East' },
  { iso: 'JO', name: 'Jordan', dial: '+962', region: 'Middle East' },
  { iso: 'KW', name: 'Kuwait', dial: '+965', region: 'Middle East' },
  { iso: 'OM', name: 'Oman', dial: '+968', region: 'Middle East' },
  { iso: 'QA', name: 'Qatar', dial: '+974', region: 'Middle East' },
  { iso: 'SA', name: 'Saudi Arabia', dial: '+966', region: 'Middle East' },
  { iso: 'TR', name: 'Turkey', dial: '+90', region: 'Middle East' },

  // Oceania
  { iso: 'FJ', name: 'Fiji', dial: '+679', region: 'Oceania' },
  { iso: 'NZ', name: 'New Zealand', dial: '+64', region: 'Oceania' },
  { iso: 'PG', name: 'Papua New Guinea', dial: '+675', region: 'Oceania' },
];

export const VIRTUAL_NUMBER_COUNTRIES: ReadonlyArray<VirtualNumberCountryRef> = RAW_ISO_COUNTRIES.map(
  (entry) => ({
    isoCode: entry.iso,
    countryName: entry.name,
    flag: isoCodeToFlagEmoji(entry.iso),
    dialCode: entry.dial,
    region: entry.region,
    popularRank: entry.pop ?? 999,
    isDemoSeedCorridor: DEMO_SEED_CORRIDOR_ISO_CODES.has(entry.iso),
  }),
);
