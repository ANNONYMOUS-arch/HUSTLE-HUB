import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Clock,
  Eye,
  Gamepad2,
  Gift,
  Lock,
  Mail,
  Megaphone,
  Package,
  Phone,
  Plane,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Input,
  LoadingState,
  Modal,
  PageHeader,
} from '../design-system';
import { DashboardShell } from '../components/layout/DashboardShell';
import { ALL_DIGITAL_CATEGORIES, type AccessTier } from '../data/mockCatalog';
import { useAuth } from '../lib/AuthContext';
import {
  buildProductAssistantRecommendations,
  CANONICAL_DEMO_PRODUCTS,
  type FulfilmentMethod,
  type ProductAvailability,
  type PublicCatalogProduct,
  type SupplierProfile,
} from '../lib/catalog';
import { apiRequest } from '../lib/firebase';
import { formatKoboAsNaira, nairaToKobo } from '../lib/payments';
import { useRouter } from '../lib/RouterContext';
import { type StoreDraftState } from '../lib/storeWizard';
import { VirtualNumbersHub } from '../components/marketplace/VirtualNumbersHub';

type TierFilter = 'All' | AccessTier;
type MarketplaceTab = 'catalog' | 'virtual-numbers' | 'supplier-portal';

function CategoryIcon({ category }: { category: string }) {
  const cls = 'w-4 h-4 text-[#0D0F12]';
  switch (category) {
    case 'Virtual numbers':
      return <Phone className={cls} aria-hidden="true" />;
    case 'Mobile airtime and data':
      return <Smartphone className={cls} aria-hidden="true" />;
    case 'Social media services':
      return <Megaphone className={cls} aria-hidden="true" />;
    case 'Gaming products':
      return <Gamepad2 className={cls} aria-hidden="true" />;
    case 'Digital gift cards':
      return <Gift className={cls} aria-hidden="true" />;
    case 'USA eSIM services':
      return <Plane className={cls} aria-hidden="true" />;
    case 'Email addresses':
      return <Mail className={cls} aria-hidden="true" />;
    case 'Proxy services':
      return <Shield className={cls} aria-hidden="true" />;
    default:
      return <Package className={cls} aria-hidden="true" />;
  }
}

function getAvailabilityBadge(avail: ProductAvailability): {
  label: string;
  tone: 'emerald' | 'yellow' | 'red';
} {
  if (avail === 'in_stock') return { label: 'In Stock', tone: 'emerald' };
  if (avail === 'low_stock') return { label: 'Low Stock', tone: 'yellow' };
  return { label: 'Out of Stock', tone: 'red' };
}

export function MarketplacePage() {
  const { search, navigate } = useRouter();
  const { getIdToken, storeDraft, setStoreDraft, subscriptionEntitlements } = useAuth();

  const [activeTab, setActiveTab] = useState<MarketplaceTab>(() => {
    const rawTab = new URLSearchParams(search).get('tab')?.trim();
    if (rawTab === 'virtual-numbers' || rawTab === 'supplier-portal') return rawTab;
    return 'catalog';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTier, setSelectedTier] = useState<TierFilter>('All');
  const [selectedCategory, setSelectedCategory] = useState(() => {
    const rawCat = new URLSearchParams(search).get('category')?.trim();
    if (!rawCat || rawCat.toLowerCase() === 'social media services') return 'All';
    const matched = ALL_DIGITAL_CATEGORIES.find(
      (c) => c.name.toLowerCase() === rawCat.toLowerCase(),
    );
    return matched ? matched.name : 'All';
  });

  useEffect(() => {
    const qs = new URLSearchParams(search);
    const rawTab = qs.get('tab')?.trim();
    if (rawTab === 'virtual-numbers' || rawTab === 'supplier-portal') {
      setActiveTab(rawTab);
      return;
    }
    const rawCat = qs.get('category')?.trim();
    if (!rawCat || rawCat.toLowerCase() === 'social media services') return;
    const matched = ALL_DIGITAL_CATEGORIES.find(
      (c) => c.name.toLowerCase() === rawCat.toLowerCase(),
    );
    if (matched) {
      setActiveTab('catalog');
      setSelectedCategory(matched.name);
    }
  }, [search]);

  const [catalogProducts, setCatalogProducts] = useState<PublicCatalogProduct[]>(() =>
    CANONICAL_DEMO_PRODUCTS.map((p) => ({
      ...p,
      eligibleForCaller:
        (subscriptionEntitlements?.planId ?? storeDraft?.intendedPlanId ?? 'starter') === 'pro' ||
        p.subscriptionEligibility === 'starter_and_pro',
    })),
  );
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [detailProduct, setDetailProduct] = useState<PublicCatalogProduct | null>(null);
  const [syncingDraftId, setSyncingDraftId] = useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = useState<{
    tone: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);

  // Supplier Portal State
  const [supplierProfile, setSupplierProfile] = useState<SupplierProfile | null>(null);
  const [supplierProducts, setSupplierProducts] = useState<PublicCatalogProduct[]>([]);
  const [supplierActivity, setSupplierActivity] = useState<
    Array<{ activityId: string; action: string; summary: string; createdAt?: string }>
  >([]);
  const [supBusinessName, setSupBusinessName] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supCategories, setSupCategories] = useState<string[]>(['Virtual numbers']);
  const [supAttested, setSupAttested] = useState(false);
  const [supSubmitting, setSupSubmitting] = useState(false);

  // New Product Submission Form (approved suppliers only)
  const [prodName, setProdName] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodCategory, setProdCategory] = useState('Virtual numbers');
  const [prodCostNaira, setProdCostNaira] = useState('5000');
  const [prodSuggestedNaira, setProdSuggestedNaira] = useState('7500');
  const [prodFulfilmentMethod, setProdFulfilmentMethod] =
    useState<FulfilmentMethod>('instant_digital');
  const [prodEta, setProdEta] = useState('Instant (< 1 minute)');
  const [prodSubmitting, setProdSubmitting] = useState(false);

  const loadMarketplaceData = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setLoadingCatalog(false);
        return;
      }
      const [catRes, supRes] = await Promise.all([
        apiRequest<{ products: PublicCatalogProduct[] }>('/api/v1/catalog/products', {
          idToken: token,
        }),
        apiRequest<{
          supplier: SupplierProfile | null;
          products: PublicCatalogProduct[];
          activity: Array<{ activityId: string; action: string; summary: string; createdAt?: string }>;
        }>('/api/v1/suppliers/me', { idToken: token }).catch(() => null),
      ]);
      setCatalogProducts(catRes.products);
      if (supRes) {
        setSupplierProfile(supRes.supplier);
        setSupplierProducts(supRes.products);
        setSupplierActivity(supRes.activity);
      }
    } catch {
      // Retain seeded canonical fallback on transient error
    } finally {
      setLoadingCatalog(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadMarketplaceData();
  }, [loadMarketplaceData]);

  const effectivePlanId =
    subscriptionEntitlements?.planId ?? storeDraft?.intendedPlanId ?? 'starter';
  const selectedIds = storeDraft?.selectedProductIds ?? ['prod-01', 'prod-02'];

  const visibleCatalogProducts = useMemo(
    () => catalogProducts.filter((item) => item.category !== 'Social media services'),
    [catalogProducts],
  );

  const assistantRecommendations = useMemo(() => {
    return buildProductAssistantRecommendations({
      planId: effectivePlanId,
      catalog: visibleCatalogProducts,
      markupPercent: storeDraft?.defaultMarkupPercent ?? 50,
      priceOverrides: storeDraft?.productPriceOverrides,
    });
  }, [
    effectivePlanId,
    visibleCatalogProducts,
    storeDraft?.defaultMarkupPercent,
    storeDraft?.productPriceOverrides,
  ]);

  const categories = useMemo(() => {
    const pool =
      selectedTier === 'All'
        ? visibleCatalogProducts
        : visibleCatalogProducts.filter((item) => item.accessTier === selectedTier);
    const unique = Array.from(new Set(pool.map((item) => item.category)));
    return ['All', ...unique];
  }, [visibleCatalogProducts, selectedTier]);

  const filteredProducts = useMemo(() => {
    return visibleCatalogProducts.filter((item) => {
      const matchesTier = selectedTier === 'All' || item.accessTier === selectedTier;
      const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.supplierDisplayName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchesTier && matchesCategory && matchesSearch;
    });
  }, [visibleCatalogProducts, searchQuery, selectedTier, selectedCategory]);

  const handleToggleProductInDraft = async (product: PublicCatalogProduct) => {
    if (!product.eligibleForCaller) {
      setBannerMessage({
        tone: 'error',
        text: `${product.category} requires the Pro plan. Upgrade on the Sandbox Checkout page to unlock Pro products.`,
      });
      return;
    }
    if (!storeDraft) return;
    setSyncingDraftId(product.productId);
    setBannerMessage(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired. Sign in again.');
      const exists = storeDraft.selectedProductIds.includes(product.productId);
      const nextIds = exists
        ? storeDraft.selectedProductIds.filter((id) => id !== product.productId)
        : [...storeDraft.selectedProductIds, product.productId];

      const res = await apiRequest<{ storeDraft: StoreDraftState }>('/api/v1/stores/draft', {
        method: 'PUT',
        idToken: token,
        body: {
          ...storeDraft,
          selectedProductIds: nextIds,
          completeWizard: false,
        },
      });
      setStoreDraft(res.storeDraft);
      setBannerMessage({
        tone: 'success',
        text: exists
          ? `Removed "${product.name}" from your saved store draft.`
          : `Synced "${product.name}" to your saved store draft.`,
      });
    } catch (err) {
      setBannerMessage({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to sync product selection.',
      });
    } finally {
      setSyncingDraftId(null);
    }
  };

  const handleRegisterSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setSupSubmitting(true);
    setBannerMessage(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired. Sign in again.');
      await apiRequest('/api/v1/suppliers/register', {
        method: 'POST',
        idToken: token,
        body: {
          businessName: supBusinessName,
          contactEmail: supEmail,
          contactPhone: supPhone,
          categoriesSupported: supCategories,
          complianceAttestationAccepted: supAttested,
        },
      });
      setBannerMessage({
        tone: 'success',
        text: 'Supplier application submitted for administrator review. Publishing remains locked until approved.',
      });
      await loadMarketplaceData();
    } catch (err) {
      setBannerMessage({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not submit supplier application.',
      });
    } finally {
      setSupSubmitting(false);
    }
  };

  const handleCreateSupplierProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setProdSubmitting(true);
    setBannerMessage(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired. Sign in again.');
      await apiRequest('/api/v1/suppliers/products', {
        method: 'POST',
        idToken: token,
        body: {
          name: prodName,
          description: prodDesc,
          category: prodCategory,
          imageUrl: '',
          supplierCostKobo: nairaToKobo(Number(prodCostNaira) || 0),
          suggestedSellingPriceKobo: nairaToKobo(Number(prodSuggestedNaira) || 0),
          availability: 'in_stock',
          fulfilmentMethod: prodFulfilmentMethod,
          estimatedFulfilmentTime: prodEta,
        },
      });
      setProdName('');
      setProdDesc('');
      setBannerMessage({
        tone: 'success',
        text: 'Product submitted to moderation queue (pending_approval). An admin must approve it before resellers see it.',
      });
      await loadMarketplaceData();
    } catch (err) {
      setBannerMessage({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not submit supplier product.',
      });
    } finally {
      setProdSubmitting(false);
    }
  };

  return (
    <DashboardShell
      pageTitle="Product Marketplace & Suppliers"
      breadcrumb="Reseller Workspace / Marketplace"
      headerAction={
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/checkout')}
          >
            Plan: {effectivePlanId.toUpperCase()}
          </Button>
          <Button variant="primary" size="sm" onClick={() => navigate('/onboarding')}>
            Store Draft ({selectedIds.length})
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        <PageHeader
          kicker="M4 Structured Catalog & Approved Supplier Foundation"
          title="Marketplace Catalogue & Assistant"
          description="Starter includes Virtual numbers and Mobile airtime and data. Pro unlocks Gaming products, Digital gift cards, USA eSIM services, Email addresses, and Proxy services. Social media services remain deferred and unavailable."
          action={
            <div className="inline-flex flex-wrap p-1 rounded-full bg-white border border-[#E5E5E0] gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('catalog')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  activeTab === 'catalog'
                    ? 'bg-[#0D0F12] text-white'
                    : 'text-[#525866] hover:text-[#0D0F12]'
                }`}
              >
                Product Catalogue
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('virtual-numbers')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  activeTab === 'virtual-numbers'
                    ? 'bg-[#0D0F12] text-white'
                    : 'text-[#525866] hover:text-[#0D0F12]'
                }`}
              >
                Virtual Numbers (138)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('supplier-portal')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  activeTab === 'supplier-portal'
                    ? 'bg-[#0D0F12] text-white'
                    : 'text-[#525866] hover:text-[#0D0F12]'
                }`}
              >
                Supplier Portal
              </button>
            </div>
          }
        />

        {bannerMessage && (
          <Alert tone={bannerMessage.tone} title="Catalog Update">
            {bannerMessage.text}
          </Alert>
        )}

        {activeTab === 'catalog' ? (
          <>
            <Alert tone="info" title="Demo Supplier Data & Strict Access Boundaries:">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  Seeded supplier items are clearly labelled as Demo Data until live supplier API fulfilment is integrated. Confidential supplier contact details are hidden from resellers.
                </span>
              </span>
            </Alert>

            {/* Product Selection Assistant Summary Bar */}
            <Card padding="md" className="bg-[#FEFCE8]/50 border-[#FDE047]">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#0D0F12]" />
                    <span className="text-sm font-bold text-[#0D0F12]">
                      Product Selection Assistant ({effectivePlanId.toUpperCase()} Tier · {storeDraft?.defaultMarkupPercent ?? 50}% Default Markup)
                    </span>
                    <Badge tone="yellow">Demo Data</Badge>
                  </div>
                  <p className="text-xs text-[#525866]">
                    {assistantRecommendations.filter((r) => r.eligibleForPlan).length} products eligible for your current plan · {assistantRecommendations.filter((r) => r.lockedByPlan).length} Pro-exclusive items locked until Pro upgrade.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate('/checkout?plan=pro&billing=monthly')}
                >
                  {effectivePlanId === 'pro' ? 'Manage Pro Plan' : 'Upgrade to Pro'}
                </Button>
              </div>
            </Card>

            <Card padding="md" className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="w-full md:max-w-sm">
                  <Input
                    label="Search catalogue"
                    placeholder="Search virtual numbers, eSIM, gift cards..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    leftAdornment={<Search className="w-4 h-4" />}
                  />
                </div>

                <div className="inline-flex items-center p-1 rounded-full bg-[#F8F8F6] border border-[#E5E5E0] self-start md:self-auto">
                  {(['All', 'Starter & Pro', 'Pro Only'] as TierFilter[]).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => {
                        setSelectedTier(tier);
                        setSelectedCategory('All');
                      }}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                        selectedTier === tier
                          ? 'bg-[#0D0F12] text-white'
                          : 'text-[#525866] hover:text-[#0D0F12]'
                      }`}
                    >
                      {tier === 'All' ? 'All Tiers' : tier === 'Starter & Pro' ? 'Starter + Pro' : 'Pro'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[#E5E5E0]">
                {categories.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={[
                        'px-3 py-1.5 text-xs font-medium rounded-full border transition-colors cursor-pointer whitespace-nowrap',
                        active
                          ? 'bg-[#0D0F12] text-white border-[#0D0F12]'
                          : 'bg-white text-[#525866] border-[#E5E5E0] hover:bg-[#F8F8F6] hover:text-[#0D0F12]',
                      ].join(' ')}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </Card>

            {loadingCatalog ? (
              <LoadingState rows={4} label="Loading marketplace catalog..." />
            ) : filteredProducts.length === 0 ? (
              <EmptyState
                title="No matching products found"
                description="Adjust your search keyword or reset filters to browse authorised catalog products."
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedTier('All');
                      setSelectedCategory('All');
                    }}
                  >
                    Reset Filters
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProducts.map((product) => {
                  const isAdded = selectedIds.includes(product.productId);
                  const isStarterPro = product.subscriptionEligibility === 'starter_and_pro';
                  const availBadge = getAvailabilityBadge(product.availability);
                  const rec = assistantRecommendations.find(
                    (r) => r.product.productId === product.productId,
                  );

                  return (
                    <Card key={product.productId} className="flex flex-col justify-between">
                      <CardBody className="pt-0 space-y-3">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-2 text-[#525866] font-medium">
                            <span
                              className={`w-7 h-7 rounded-[8px] flex items-center justify-center shrink-0 ${
                                isStarterPro
                                  ? 'bg-[#FDE047]'
                                  : 'bg-[#F8F8F6] border border-[#E5E5E0]'
                              }`}
                            >
                              <CategoryIcon category={product.category} />
                            </span>
                            <span>{product.category}</span>
                          </span>
                          <Badge tone={isStarterPro ? 'yellow' : 'navy'}>
                            {isStarterPro ? 'Starter + Pro' : 'Pro Only'}
                          </Badge>
                        </div>

                        <h3 className="font-heading text-lg font-bold text-[#0D0F12]">
                          {product.name}
                        </h3>

                        <p className="text-xs text-[#525866] line-clamp-2">{product.description}</p>

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <Badge tone={availBadge.tone}>{availBadge.label}</Badge>
                          {product.isDemoData ? (
                            <Badge tone="neutral">Demo Data</Badge>
                          ) : (
                            <Badge tone="emerald">Approved Supplier</Badge>
                          )}
                          <span className="inline-flex items-center gap-1 text-[#525866]">
                            <Clock className="w-3 h-3" />
                            {product.estimatedFulfilmentTime}
                          </span>
                        </div>
                      </CardBody>

                      <div className="pt-4 mt-5 border-t border-[#E5E5E0] space-y-3">
                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <span className="text-[#525866] block">Supply Cost</span>
                            <span className="font-mono font-semibold text-[#0D0F12] tabular-nums">
                              {formatKoboAsNaira(product.supplierCostKobo)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#525866] block">Suggested</span>
                            <span className="font-mono font-semibold text-[#0D0F12] tabular-nums">
                              {formatKoboAsNaira(product.suggestedSellingPriceKobo)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#525866] block">Est. Margin</span>
                            <span className="font-mono font-bold text-[#0D0F12] bg-[#FEF08A] px-1.5 py-0.5 rounded-[4px] inline-block tabular-nums">
                              +{formatKoboAsNaira(rec?.estimatedGrossMarginKobo ?? 0)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<Eye className="w-3.5 h-3.5" />}
                            onClick={() => setDetailProduct(product)}
                          >
                            Details
                          </Button>
                          {product.category === 'Virtual numbers' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setActiveTab('virtual-numbers')}
                            >
                              138 Countries
                            </Button>
                          )}
                          <Button
                            variant={
                              !product.eligibleForCaller
                                ? 'outline'
                                : isAdded
                                  ? 'highlight'
                                  : 'primary'
                            }
                            fullWidth
                            size="sm"
                            isLoading={syncingDraftId === product.productId}
                            leftIcon={
                              !product.eligibleForCaller ? (
                                <Lock className="w-3.5 h-3.5" />
                              ) : isAdded ? (
                                <Check className="w-4 h-4 text-[#0D0F12]" />
                              ) : (
                                <Plus className="w-4 h-4" />
                              )
                            }
                            onClick={() => void handleToggleProductInDraft(product)}
                          >
                            {!product.eligibleForCaller
                              ? 'Pro Plan Only'
                              : isAdded
                                ? 'In Store Draft'
                                : 'Add to Store'}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </>
        ) : activeTab === 'virtual-numbers' ? (
          <VirtualNumbersHub />
        ) : (
          /* SUPPLIER PORTAL TAB */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-6">
              {!supplierProfile ? (
                <Card elevated>
                  <CardHeader
                    title="Apply as an Authorised Supplier"
                    description="Registering starts in pending_review. You cannot publish catalog products until an administrator approves your business."
                    action={<Building2 className="w-5 h-5 text-[#0D0F12]" />}
                  />
                  <CardBody>
                    <form onSubmit={handleRegisterSupplier} className="space-y-4">
                      <Input
                        label="Supplier Business Name"
                        required
                        value={supBusinessName}
                        onChange={(e) => setSupBusinessName(e.target.value)}
                        placeholder="e.g. Horizon Telecom Solutions Ltd"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input
                          label="Confidential Business Email"
                          type="email"
                          required
                          value={supEmail}
                          onChange={(e) => setSupEmail(e.target.value)}
                          placeholder="ops@supplier.com"
                          helperText="Never exposed to resellers"
                        />
                        <Input
                          label="Confidential Support Phone"
                          type="tel"
                          required
                          value={supPhone}
                          onChange={(e) => setSupPhone(e.target.value)}
                          placeholder="+2348001234567"
                        />
                      </div>

                      <div className="space-y-2">
                        <span className="block text-sm font-medium text-[#0D0F12]">
                          Supported Authorised Categories
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {ALL_DIGITAL_CATEGORIES.map((cat) => {
                            const selected = supCategories.includes(cat.name);
                            return (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() =>
                                  setSupCategories((prev) =>
                                    prev.includes(cat.name)
                                      ? prev.filter((c) => c !== cat.name)
                                      : [...prev, cat.name],
                                  )
                                }
                                className={`px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
                                  selected
                                    ? 'bg-[#0D0F12] text-white border-[#0D0F12]'
                                    : 'bg-white text-[#525866] border-[#E5E5E0]'
                                }`}
                              >
                                {cat.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <label className="flex items-start gap-2.5 text-xs text-[#525866] cursor-pointer">
                        <input
                          type="checkbox"
                          required
                          checked={supAttested}
                          onChange={(e) => setSupAttested(e.target.checked)}
                          className="mt-0.5 rounded border-[#E5E5E0]"
                        />
                        <span>
                          I confirm all submitted services are authorised legitimate commercial products (no stolen accounts, cracked software, bypass tools, automated bots, fake engagement, or guaranteed organic growth claims).
                        </span>
                      </label>

                      <Button type="submit" variant="primary" fullWidth isLoading={supSubmitting}>
                        Submit Supplier Application (Pending Admin Approval)
                      </Button>
                    </form>
                  </CardBody>
                </Card>
              ) : (
                <Card elevated>
                  <CardHeader
                    title={`Supplier Profile: ${supplierProfile.businessName}`}
                    description="Supplier publishing requires administrator approval."
                    action={
                      <Badge
                        tone={
                          supplierProfile.approvalStatus === 'approved'
                            ? 'emerald'
                            : supplierProfile.approvalStatus === 'rejected'
                              ? 'red'
                              : 'yellow'
                        }
                      >
                        {supplierProfile.approvalStatus.toUpperCase()}
                      </Badge>
                    }
                  />
                  <CardBody className="space-y-5">
                    {supplierProfile.approvalStatus !== 'approved' ? (
                      <Alert tone="warning" title="Admin Approval Required Before Publishing">
                        Your supplier profile status is currently "{supplierProfile.approvalStatus}". Product submission remains locked until a platform administrator reviews and approves your account in the Super Admin Console.
                      </Alert>
                    ) : (
                      <form onSubmit={handleCreateSupplierProduct} className="space-y-4">
                        <p className="text-sm font-bold text-[#0D0F12]">
                          Submit New Authorised Digital Product
                        </p>
                        <Input
                          label="Product Name"
                          required
                          value={prodName}
                          onChange={(e) => setProdName(e.target.value)}
                          placeholder="e.g. Regional Support Virtual Number"
                        />
                        <div className="space-y-1.5">
                          <label className="block text-sm font-medium text-[#0D0F12]">
                            Description
                          </label>
                          <textarea
                            required
                            rows={2}
                            value={prodDesc}
                            onChange={(e) => setProdDesc(e.target.value)}
                            className="w-full rounded-[10px] border border-[#E5E5E0] px-3 py-2 text-sm"
                            placeholder="Clear commercial service description and redemption notes"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="block text-sm font-medium text-[#0D0F12]">
                              Category
                            </label>
                            <select
                              value={prodCategory}
                              onChange={(e) => setProdCategory(e.target.value)}
                              className="w-full rounded-[10px] border border-[#E5E5E0] bg-white px-3 py-2.5 text-sm"
                            >
                              {ALL_DIGITAL_CATEGORIES.map((c) => (
                                <option key={c.id} value={c.name}>
                                  {c.name} ({c.accessTier})
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-1.5">
                            <label className="block text-sm font-medium text-[#0D0F12]">
                              Fulfilment Method
                            </label>
                            <select
                              value={prodFulfilmentMethod}
                              onChange={(e) =>
                                setProdFulfilmentMethod(e.target.value as FulfilmentMethod)
                              }
                              className="w-full rounded-[10px] border border-[#E5E5E0] bg-white px-3 py-2.5 text-sm"
                            >
                              <option value="instant_digital">Instant Digital</option>
                              <option value="qr_activation">QR Activation</option>
                              <option value="partner_seat">Partner Seat</option>
                              <option value="api_allocation">API Allocation</option>
                            </select>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <Input
                            label="Supplier Cost (₦)"
                            type="number"
                            min={10}
                            value={prodCostNaira}
                            onChange={(e) => setProdCostNaira(e.target.value)}
                          />
                          <Input
                            label="Suggested Retail (₦)"
                            type="number"
                            min={10}
                            value={prodSuggestedNaira}
                            onChange={(e) => setProdSuggestedNaira(e.target.value)}
                          />
                          <Input
                            label="Estimated Fulfilment"
                            value={prodEta}
                            onChange={(e) => setProdEta(e.target.value)}
                          />
                        </div>
                        <Button type="submit" variant="primary" fullWidth isLoading={prodSubmitting}>
                          Submit Product for Admin Approval
                        </Button>
                      </form>
                    )}
                  </CardBody>
                </Card>
              )}
            </div>

            <div className="lg:col-span-5 space-y-6">
              <Card>
                <CardHeader
                  title="Your Submitted Products"
                  description="Only admin-approved products appear in reseller catalogues"
                />
                <CardBody className="space-y-2.5">
                  {supplierProducts.length === 0 ? (
                    <p className="text-xs text-[#525866]">No supplier product submissions yet.</p>
                  ) : (
                    supplierProducts.map((p) => (
                      <div
                        key={p.productId}
                        className="py-2 border-b last:border-b-0 border-[#E5E5E0] flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#0D0F12]">{p.name}</p>
                          <p className="text-[#525866]">
                            {p.category} · {formatKoboAsNaira(p.supplierCostKobo)}
                          </p>
                        </div>
                        <Badge tone={p.status === 'active' ? 'emerald' : 'yellow'}>
                          {p.status}
                        </Badge>
                      </div>
                    ))
                  )}
                </CardBody>
              </Card>

              <Card>
                <CardHeader
                  title="Supplier Activity Audit Log"
                  description="Immutable record of onboarding & moderation events"
                />
                <CardBody className="space-y-2 text-xs">
                  {supplierActivity.length === 0 ? (
                    <p className="text-[#525866]">No activity logged yet.</p>
                  ) : (
                    supplierActivity.map((act) => (
                      <div key={act.activityId} className="pb-2 border-b last:border-b-0 border-[#E5E5E0]">
                        <p className="font-mono font-semibold text-[#0D0F12]">{act.action}</p>
                        <p className="text-[#525866]">{act.summary}</p>
                      </div>
                    ))
                  )}
                </CardBody>
              </Card>
            </div>
          </div>
        )}
      </div>

      {/* Product Detail Modal */}
      <Modal
        isOpen={Boolean(detailProduct)}
        onClose={() => setDetailProduct(null)}
        title={detailProduct?.name ?? 'Product Details'}
        description={
          detailProduct
            ? `${detailProduct.category} · Partner: ${detailProduct.supplierDisplayName}`
            : ''
        }
        footer={
          <Button variant="primary" size="sm" onClick={() => setDetailProduct(null)}>
            Close
          </Button>
        }
      >
        {detailProduct && (
          <div className="space-y-3 text-sm">
            <p className="text-[#525866]">{detailProduct.description}</p>
            <div className="divide-y divide-[#E5E5E0] text-xs">
              <div className="py-2 flex justify-between">
                <span className="text-[#525866]">Subscription Tier</span>
                <Badge tone={detailProduct.subscriptionEligibility === 'starter_and_pro' ? 'yellow' : 'navy'}>
                  {detailProduct.subscriptionEligibility === 'starter_and_pro'
                    ? 'Starter + Pro'
                    : 'Pro Only'}
                </Badge>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#525866]">Fulfilment Method</span>
                <span className="font-mono text-[#0D0F12]">{detailProduct.fulfilmentMethod}</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#525866]">Estimated Delivery</span>
                <span className="font-medium text-[#0D0F12]">
                  {detailProduct.estimatedFulfilmentTime}
                </span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#525866]">Wholesale Cost</span>
                <span className="font-mono font-bold text-[#0D0F12]">
                  {formatKoboAsNaira(detailProduct.supplierCostKobo)}
                </span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#525866]">Suggested Retail Price</span>
                <span className="font-mono font-bold text-[#0D0F12]">
                  {formatKoboAsNaira(detailProduct.suggestedSellingPriceKobo)}
                </span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#525866]">Option A Fee Accounting</span>
                <span className="font-medium text-[#0D0F12] text-right">
                  2.5% platform fee + est. Paystack fee (from reseller margin)
                </span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#525866]">Data Source</span>
                <span className="font-semibold text-[#0D0F12]">
                  {detailProduct.isDemoData
                    ? 'Demo Supplier Data (Until Live Supplier API)'
                    : 'Approved Supplier Record'}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}
