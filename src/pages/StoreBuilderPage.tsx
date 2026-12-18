import React, { useState } from 'react';
import {
  Check,
  ExternalLink,
  Mail,
  Monitor,
  Phone,
  Smartphone,
  Upload,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Input,
  PageHeader,
} from '../design-system';
import { DashboardShell } from '../components/layout/DashboardShell';
import { formatNairaCurrency } from '../data/pricing';
import { useAuth } from '../lib/AuthContext';
import { sanitizeStoreSlug } from '../lib/validation';
import { useRouter } from '../lib/RouterContext';

type StoreThemeId = 'yellow' | 'black' | 'emerald';

interface ThemeOption {
  id: StoreThemeId;
  label: string;
  swatchClass: string;
  buttonClass: string;
  accentBadgeClass: string;
}

const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'yellow',
    label: 'Warm Yellow',
    swatchClass: 'bg-[#FDE047] border-[#0D0F12]',
    buttonClass: 'bg-[#FDE047] text-[#0D0F12] hover:bg-[#FACC15]',
    accentBadgeClass: 'bg-[#FDE047] text-[#0D0F12]',
  },
  {
    id: 'black',
    label: 'Monochrome Black',
    swatchClass: 'bg-[#0D0F12] border-[#0D0F12]',
    buttonClass: 'bg-[#0D0F12] text-white hover:bg-[#232730]',
    accentBadgeClass: 'bg-[#0D0F12] text-white',
  },
  {
    id: 'emerald',
    label: 'Emerald Commerce',
    swatchClass: 'bg-[#10B981] border-[#065F46]',
    buttonClass: 'bg-[#10B981] text-white hover:bg-[#059669]',
    accentBadgeClass: 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]',
  },
];

const PREVIEW_STORE_PRODUCTS = [
  { id: 'sb-1', name: 'MTN 5GB Data Bundle', category: 'Mobile airtime & data', priceNaira: 2200 },
  { id: 'sb-2', name: 'US Business Virtual Number', category: 'Virtual numbers', priceNaira: 8500 },
  { id: 'sb-3', name: 'USA 10GB Travel eSIM', category: 'USA eSIM services', priceNaira: 28000 },
];

export function StoreBuilderPage() {
  const { navigate } = useRouter();
  const { storeDraft, firebaseUser } = useAuth();
  const [storeName, setStoreName] = useState(
    () => storeDraft?.storeName.trim() || 'Northstar Digital',
  );
  const [storeDescription, setStoreDescription] = useState(
    () =>
      storeDraft?.description.trim() ||
      'Fast, reliable virtual numbers, mobile airtime & data bundles, and USA travel eSIMs.',
  );
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(
    () => (storeDraft?.logoDataUrl ? storeDraft.logoDataUrl : null),
  );
  const [logoFileName, setLogoFileName] = useState<string>(
    () => storeDraft?.logoFileName || '',
  );
  const [themeId, setThemeId] = useState<StoreThemeId>('yellow');
  const [contactEmail, setContactEmail] = useState(
    () => storeDraft?.contactEmail || firebaseUser?.email || 'support@northstardigital.example',
  );
  const [contactPhone, setContactPhone] = useState(
    () => storeDraft?.contactPhone || '+234 800 555 0192',
  );
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState(false);

  const slug = sanitizeStoreSlug(storeName) || 'my-store';
  const activeTheme = THEME_OPTIONS.find((t) => t.id === themeId) ?? THEME_OPTIONS[0];
  const storeInitials =
    storeName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'HH';

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrors((prev) => ({ ...prev, logo: 'Please choose an image file (PNG, JPG, SVG).' }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoDataUrl(reader.result);
        setLogoFileName(file.name);
        setSavedNotice(false);
        setErrors((prev) => {
          const next = { ...prev };
          delete next.logo;
          return next;
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePreviewSave = (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (storeName.trim().length < 2) {
      nextErrors.storeName = 'Enter a store name with at least 2 characters.';
    }
    if (storeDescription.trim().length < 10) {
      nextErrors.storeDescription = 'Enter a short store description (at least 10 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      nextErrors.contactEmail = 'Enter a valid support email address.';
    }
    if (contactPhone.trim().length < 7) {
      nextErrors.contactPhone = 'Enter a valid contact phone number.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setSavedNotice(false);
      return;
    }

    setErrors({});
    setSavedNotice(true);
  };

  return (
    <DashboardShell
      pageTitle="Store Builder"
      breadcrumb="Reseller Workspace / Store Builder"
      headerAction={
        <Button variant="outline" size="sm" onClick={() => navigate('/dashboard')}>
          Back to Overview
        </Button>
      }
    >
      <div className="space-y-6">
        <PageHeader
          kicker="Multi-Tenant Storefront"
          title="Store Builder Preview"
          description="Customise your storefront name, description, logo, theme, and contact details on the left and watch the customer preview update live on the right."
          action={
            <Button variant="primary" size="sm" onClick={() => navigate('/onboarding')}>
              Open Full 7-Step Wizard
            </Button>
          }
        />

        <Alert tone="info" title="Quick Store Sandbox:">
          Use this view to experiment with layout tweaks locally, or open the full 7-step Store Setup Wizard to auto-save changes to your Cloud Firestore draft.
        </Alert>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT PANEL — Store Settings */}
          <Card className="lg:col-span-5">
            <CardHeader
              title="Store Settings"
              description="Configure your customer-facing identity"
              action={<Badge tone="neutral">Preview Only</Badge>}
            />
            <CardBody>
              <form onSubmit={handlePreviewSave} noValidate className="space-y-4">
                <Input
                  label="Store Name"
                  value={storeName}
                  onChange={(e) => {
                    setStoreName(e.target.value);
                    setSavedNotice(false);
                    if (errors.storeName) {
                      setErrors((prev) => {
                        const next = { ...prev };
                        delete next.storeName;
                        return next;
                      });
                    }
                  }}
                  error={errors.storeName}
                  helperText={`Store link preview: https://${slug}.hustlehub.app`}
                />

                <div className="w-full space-y-1.5">
                  <label
                    htmlFor="store-description-input"
                    className="block text-sm font-medium text-[#0D0F12]"
                  >
                    Store Description
                  </label>
                  <textarea
                    id="store-description-input"
                    rows={3}
                    value={storeDescription}
                    onChange={(e) => {
                      setStoreDescription(e.target.value);
                      setSavedNotice(false);
                      if (errors.storeDescription) {
                        setErrors((prev) => {
                          const next = { ...prev };
                          delete next.storeDescription;
                          return next;
                        });
                      }
                    }}
                    className={[
                      'w-full bg-white text-sm text-[#0D0F12] placeholder:text-[#9CA3AF] px-3.5 py-2.5 rounded-[10px] border transition-colors',
                      'focus:outline-none focus:ring-2 focus:ring-[#FDE047]/60 focus:border-[#0D0F12]',
                      errors.storeDescription ? 'border-[#DC2626]' : 'border-[#E5E5E0]',
                    ].join(' ')}
                  />
                  {errors.storeDescription && (
                    <p className="text-xs text-[#DC2626]" role="alert">
                      {errors.storeDescription}
                    </p>
                  )}
                </div>

                {/* Logo Upload / Placeholder */}
                <div className="space-y-2">
                  <span className="block text-sm font-medium text-[#0D0F12]">
                    Store Logo (Placeholder Upload)
                  </span>
                  <div className="flex flex-wrap items-center gap-3 p-3 rounded-[12px] bg-[#F8F8F6] border border-[#E5E5E0]">
                    <div className="w-11 h-11 rounded-[12px] bg-[#0D0F12] text-[#FDE047] font-heading font-extrabold text-sm flex items-center justify-center overflow-hidden shrink-0">
                      {logoDataUrl ? (
                        <img
                          src={logoDataUrl}
                          alt="Uploaded store logo preview"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        storeInitials
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#0D0F12] truncate">
                        {logoFileName || 'Using monogram placeholder'}
                      </p>
                      <p className="text-[11px] text-[#525866]">
                        Local browser preview only
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E5E5E0] hover:border-[#0D0F12] text-xs font-semibold text-[#0D0F12] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="sr-only"
                      />
                    </label>
                    {logoDataUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setLogoDataUrl(null);
                          setLogoFileName('');
                        }}
                        className="text-xs font-medium text-[#DC2626] hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  {errors.logo && (
                    <p className="text-xs text-[#DC2626]" role="alert">
                      {errors.logo}
                    </p>
                  )}
                </div>

                {/* Theme Selector */}
                <div className="space-y-2">
                  <span className="block text-sm font-medium text-[#0D0F12]">
                    Theme Selection
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {THEME_OPTIONS.map((opt) => {
                      const active = opt.id === themeId;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setThemeId(opt.id);
                            setSavedNotice(false);
                          }}
                          className={`p-2.5 rounded-[12px] border text-left flex items-center gap-2 transition-colors cursor-pointer ${
                            active
                              ? 'border-[#0D0F12] bg-[#FEFCE8]'
                              : 'border-[#E5E5E0] bg-white hover:bg-[#F8F8F6]'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-full border shrink-0 ${opt.swatchClass}`}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-semibold text-[#0D0F12] truncate">
                            {opt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Contact Email"
                    type="email"
                    value={contactEmail}
                    onChange={(e) => {
                      setContactEmail(e.target.value);
                      setSavedNotice(false);
                      if (errors.contactEmail) {
                        setErrors((prev) => {
                          const next = { ...prev };
                          delete next.contactEmail;
                          return next;
                        });
                      }
                    }}
                    error={errors.contactEmail}
                  />
                  <Input
                    label="Contact Phone"
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => {
                      setContactPhone(e.target.value);
                      setSavedNotice(false);
                      if (errors.contactPhone) {
                        setErrors((prev) => {
                          const next = { ...prev };
                          delete next.contactPhone;
                          return next;
                        });
                      }
                    }}
                    error={errors.contactPhone}
                  />
                </div>

                <div className="pt-2 flex flex-col gap-2">
                  <Button type="submit" variant="primary" fullWidth>
                    Save Changes (Preview)
                  </Button>
                  {savedNotice && (
                    <p
                      role="status"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#065F46]"
                    >
                      <Check className="w-4 h-4 shrink-0" />
                      <span>
                        Preview changes saved locally (live publishing is not active in Milestone 1).
                      </span>
                    </p>
                  )}
                </div>
              </form>
            </CardBody>
          </Card>

          {/* RIGHT PANEL — Live Preview */}
          <Card className="lg:col-span-7" elevated>
            <CardHeader
              title="Live Preview"
              description={`https://${slug}.hustlehub.app`}
              action={
                <div className="inline-flex items-center p-1 rounded-full bg-[#F8F8F6] border border-[#E5E5E0]">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('desktop')}
                    aria-label="Desktop preview mode"
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      previewMode === 'desktop'
                        ? 'bg-[#0D0F12] text-white'
                        : 'text-[#525866] hover:text-[#0D0F12]'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Desktop</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('mobile')}
                    aria-label="Mobile preview mode"
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      previewMode === 'mobile'
                        ? 'bg-[#0D0F12] text-white'
                        : 'text-[#525866] hover:text-[#0D0F12]'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mobile</span>
                  </button>
                </div>
              }
            />
            <CardBody>
              <div
                className={`mx-auto transition-all duration-200 rounded-[20px] border border-[#E5E5E0] overflow-hidden bg-[#F8F8F6] ${
                  previewMode === 'mobile' ? 'max-w-[360px]' : 'w-full'
                }`}
              >
                {/* Preview Storefront Top Bar */}
                <div className="bg-[#0D0F12] text-white px-5 py-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-[10px] bg-[#FDE047] text-[#0D0F12] font-heading font-extrabold text-xs flex items-center justify-center overflow-hidden shrink-0">
                      {logoDataUrl ? (
                        <img
                          src={logoDataUrl}
                          alt="Store logo"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        storeInitials
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-heading text-sm font-bold text-white truncate">
                        {storeName || 'Your Storefront'}
                      </p>
                      <p className="text-[11px] font-mono text-[#A1A7B3] truncate">
                        {slug}.hustlehub.app
                      </p>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-[#A1A7B3] shrink-0" aria-hidden="true" />
                </div>

                {/* Preview Hero */}
                <div className="p-5 sm:p-6 bg-white border-b border-[#E5E5E0] space-y-3">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${activeTheme.accentBadgeClass}`}
                  >
                    Demo Customer Storefront
                  </span>
                  <h3 className="font-heading text-xl font-extrabold text-[#0D0F12]">
                    {storeName || 'Your Storefront'}
                  </h3>
                  <p className="text-sm text-[#525866] leading-relaxed">
                    {storeDescription || 'Add a concise description of your digital storefront.'}
                  </p>
                  <div className="pt-1">
                    <span
                      className={`inline-flex items-center px-4 py-2 text-xs font-bold rounded-full ${activeTheme.buttonClass}`}
                    >
                      Browse Products
                    </span>
                  </div>
                </div>

                {/* Preview Products Grid */}
                <div className="p-5 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#525866]">
                    Featured Store Products (Demo)
                  </p>
                  <div
                    className={`grid gap-3 ${
                      previewMode === 'mobile' ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'
                    }`}
                  >
                    {PREVIEW_STORE_PRODUCTS.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-[14px] bg-white border border-[#E5E5E0] p-3.5 flex flex-col justify-between space-y-2.5"
                      >
                        <div>
                          <p className="text-[11px] text-[#525866]">{item.category}</p>
                          <p className="text-xs font-bold text-[#0D0F12] mt-0.5">{item.name}</p>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E5E0]">
                          <span className="font-mono text-xs font-extrabold text-[#0D0F12] tabular-nums">
                            {formatNairaCurrency(item.priceNaira)}
                          </span>
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${activeTheme.buttonClass}`}
                          >
                            Buy
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Preview Contact Footer */}
                <div className="px-5 py-3 bg-white border-t border-[#E5E5E0] text-[11px] text-[#525866] flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{contactEmail || 'support@yourstore.example'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 shrink-0">
                    <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{contactPhone || '+234 800 000 0000'}</span>
                  </span>
                </div>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
