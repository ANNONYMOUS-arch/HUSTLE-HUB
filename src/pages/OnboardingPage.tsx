import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CloudCheck,
  CreditCard,
  Eye,
  Lock,
  LogOut,
  Moon,
  Palette,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Type,
  Upload,
} from 'lucide-react';
import { Alert, Badge, Button, Card, CardBody, CardHeader, Input, Logo } from '../design-system';
import { StorefrontLivePreview } from '../components/store/StorefrontLivePreview';
import { DEMO_CATALOG_PRODUCTS } from '../data/mockCatalog';
import { CANONICAL_DEMO_PRODUCTS } from '../lib/catalog';
import {
  BILLING_PERIOD_OPTIONS,
  calculateIntroMonthlyPricing,
  calculatePlanPricing,
  formatNairaCurrency,
  PLAN_DEFINITIONS,
  type BillingPeriod,
  type PlanId,
} from '../data/pricing';
import { useAuth } from '../lib/AuthContext';
import { ApiClientError, apiRequest } from '../lib/firebase';
import { Link, useRouter } from '../lib/RouterContext';
import {
  calculateMarkupPricing,
  calculateStoreReadiness,
  createInitialStoreDraft,
  getEligibleProductsForPlan,
  getEffectiveProductSellingPrice,
  isProductEligibleForPlan,
  MARKUP_PRESETS,
  STORE_PALETTES,
  STORE_TYPOGRAPHY_OPTIONS,
  type StoreDraftState,
  validateWizardStep,
  WIZARD_STEPS,
} from '../lib/storeWizard';
import { sanitizeStoreSlug } from '../lib/validation';

const MAX_LOGO_DATA_URL_LENGTH = 150000;

async function compressImageFileToDataUrl(file: File): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read selected file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });

  if (rawDataUrl.length <= MAX_LOGO_DATA_URL_LENGTH || file.type === 'image/svg+xml') {
    if (rawDataUrl.length > MAX_LOGO_DATA_URL_LENGTH) {
      throw new Error('SVG logo file is too large. Please upload a smaller image under 120 KB.');
    }
    return rawDataUrl;
  }

  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 256;
      const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
      const width = Math.max(32, Math.round((img.width || maxDim) * scale));
      const height = Math.max(32, Math.round((img.height || maxDim) * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Image compression is unavailable in this browser.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const webpUrl = canvas.toDataURL('image/webp', 0.82);
      if (webpUrl.length <= MAX_LOGO_DATA_URL_LENGTH) {
        resolve(webpUrl);
        return;
      }
      const jpegUrl = canvas.toDataURL('image/jpeg', 0.72);
      if (jpegUrl.length <= MAX_LOGO_DATA_URL_LENGTH) {
        resolve(jpegUrl);
        return;
      }
      reject(new Error('Logo image is still too large after compression. Choose a smaller image.'));
    };
    img.onerror = () => reject(new Error('Unable to decode selected logo image.'));
    img.src = rawDataUrl;
  });
}

export function OnboardingPage() {
  const { navigate } = useRouter();
  const {
    firebaseUser,
    userProfile,
    storeDraft,
    setStoreDraft,
    getIdToken,
    refreshSession,
    signOutUser,
  } = useAuth();

  const [draft, setDraft] = useState<StoreDraftState>(() =>
    storeDraft ??
    createInitialStoreDraft({
      uid: firebaseUser?.uid ?? '',
      email: firebaseUser?.email,
      fullName: userProfile?.fullName ?? firebaseUser?.displayName,
      intendedPlanId: userProfile?.intendedPlanId ?? 'starter',
      intendedBillingPeriod: userProfile?.intendedBillingPeriod ?? 'monthly',
    }),
  );

  const [hydratedUid, setHydratedUid] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(Boolean(storeDraft?.storeSlug));
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [showMobilePreview, setShowMobilePreview] = useState(false);

  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [lastSavedSignature, setLastSavedSignature] = useState<string>('');
  const [completing, setCompleting] = useState(false);

  const [slugCheckState, setSlugCheckState] = useState<
    'idle' | 'checking' | 'available' | 'taken' | 'invalid'
  >('idle');
  const [slugCheckMessage, setSlugCheckMessage] = useState<string>('');

  const [simulatorProductId, setSimulatorProductId] = useState<string>('prod-01');
  const [customMarkupMode, setCustomMarkupMode] = useState<boolean>(
    !MARKUP_PRESETS.includes(draft.defaultMarkupPercent as (typeof MARKUP_PRESETS)[number]),
  );

  const autosaveTimerRef = useRef<number | null>(null);

  // Hydrate once storeDraft loads from Firestore
  useEffect(() => {
    if (!firebaseUser) return;
    if (storeDraft && hydratedUid !== firebaseUser.uid) {
      setDraft(storeDraft);
      setSlugTouched(Boolean(storeDraft.storeSlug));
      setCustomMarkupMode(
        !MARKUP_PRESETS.includes(
          storeDraft.defaultMarkupPercent as (typeof MARKUP_PRESETS)[number],
        ),
      );
      setLastSavedSignature(JSON.stringify(storeDraft));
      setHydratedUid(firebaseUser.uid);
    }
  }, [firebaseUser, storeDraft, hydratedUid]);

  const draftSignature = useMemo(() => JSON.stringify(draft), [draft]);

  const persistDraft = useCallback(
    async (targetDraft: StoreDraftState, completeWizard = false): Promise<StoreDraftState | null> => {
      if (!firebaseUser) return null;
      setSaveState('saving');
      setSaveMessage(null);
      try {
        const token = await getIdToken();
        if (!token) throw new Error('Your session expired. Sign in again to save your draft.');

        const res = await apiRequest<{ storeDraft: StoreDraftState }>('/api/v1/stores/draft', {
          method: 'PUT',
          idToken: token,
          body: {
            storeName: targetDraft.storeName,
            storeSlug: targetDraft.storeSlug,
            description: targetDraft.description,
            themeMode: targetDraft.themeMode,
            paletteId: targetDraft.paletteId,
            typographyStyle: targetDraft.typographyStyle,
            logoDataUrl: targetDraft.logoDataUrl,
            logoFileName: targetDraft.logoFileName,
            contactEmail: targetDraft.contactEmail,
            contactPhone: targetDraft.contactPhone,
            defaultMarkupPercent: targetDraft.defaultMarkupPercent,
            productPriceOverrides: targetDraft.productPriceOverrides,
            selectedProductIds: targetDraft.selectedProductIds,
            intendedPlanId: targetDraft.intendedPlanId,
            intendedBillingPeriod: targetDraft.intendedBillingPeriod,
            wizardStep: targetDraft.wizardStep,
            completeWizard,
          },
        });

        setStoreDraft(res.storeDraft);
        setLastSavedSignature(JSON.stringify(targetDraft));
        setSaveState('saved');
        return res.storeDraft;
      } catch (err) {
        setSaveState('error');
        if (err instanceof ApiClientError && err.code === 'SLUG_TAKEN') {
          setStepErrors((prev) => ({ ...prev, storeSlug: err.message }));
          setSlugCheckState('taken');
          setSlugCheckMessage(err.message);
        }
        setSaveMessage(err instanceof Error ? err.message : 'Unable to save draft automatically.');
        return null;
      }
    },
    [firebaseUser, getIdToken, setStoreDraft],
  );

  // Automatic debounced draft saving
  useEffect(() => {
    if (!hydratedUid || !firebaseUser) return;
    if (draftSignature === lastSavedSignature) return;

    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
    }

    autosaveTimerRef.current = window.setTimeout(() => {
      void persistDraft(draft, false);
    }, 900);

    return () => {
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
      }
    };
  }, [draft, draftSignature, lastSavedSignature, hydratedUid, firebaseUser, persistDraft]);

  // Debounced live slug availability check
  useEffect(() => {
    if (!firebaseUser) return;
    const cleaned = sanitizeStoreSlug(draft.storeSlug);
    if (!cleaned || cleaned.length < 2) {
      setSlugCheckState(draft.storeSlug.trim() ? 'invalid' : 'idle');
      setSlugCheckMessage(
        draft.storeSlug.trim() ? 'Enter at least 2 lowercase letters or numbers.' : '',
      );
      return;
    }

    let cancelled = false;
    setSlugCheckState('checking');
    setSlugCheckMessage('Checking store URL availability...');

    const timer = window.setTimeout(async () => {
      try {
        const token = await getIdToken();
        if (!token || cancelled) return;
        const result = await apiRequest<{
          slug: string;
          available: boolean;
          ownedByCurrentUser: boolean;
        }>(`/api/v1/stores/check-slug?slug=${encodeURIComponent(cleaned)}`, {
          idToken: token,
        });
        if (cancelled) return;
        if (result.available) {
          setSlugCheckState('available');
          setSlugCheckMessage(
            result.ownedByCurrentUser
              ? `${result.slug}.hustlehub.app is reserved for your draft.`
              : `${result.slug}.hustlehub.app is available.`,
          );
        } else {
          setSlugCheckState('taken');
          setSlugCheckMessage(`${result.slug}.hustlehub.app is already taken by another store.`);
        }
      } catch {
        if (!cancelled) {
          setSlugCheckState('idle');
          setSlugCheckMessage('');
        }
      }
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [draft.storeSlug, firebaseUser, getIdToken]);

  const currentStep = draft.wizardStep;
  const readiness = useMemo(
    () => calculateStoreReadiness(draft, Boolean(firebaseUser?.emailVerified)),
    [draft, firebaseUser?.emailVerified],
  );

  const eligibleProducts = useMemo(
    () => getEligibleProductsForPlan(draft.intendedPlanId),
    [draft.intendedPlanId],
  );

  const simulatorProduct = useMemo(() => {
    return (
      eligibleProducts.find((p) => p.id === simulatorProductId) ??
      eligibleProducts[0] ??
      DEMO_CATALOG_PRODUCTS[0]
    );
  }, [eligibleProducts, simulatorProductId]);

  const simulatorCalc = useMemo(
    () =>
      calculateMarkupPricing({
        supplierCostNaira: simulatorProduct.wholesaleNaira,
        markupPercent: draft.defaultMarkupPercent,
      }),
    [simulatorProduct.wholesaleNaira, draft.defaultMarkupPercent],
  );

  const updateDraft = (updater: (prev: StoreDraftState) => StoreDraftState) => {
    setDraft((prev) => updater(prev));
  };

  const handleStoreNameChange = (value: string) => {
    updateDraft((prev) => ({
      ...prev,
      storeName: value,
      storeSlug: slugTouched ? prev.storeSlug : sanitizeStoreSlug(value),
    }));
    setStepErrors((prev) => {
      const next = { ...prev };
      delete next.storeName;
      if (!slugTouched) delete next.storeSlug;
      return next;
    });
  };

  const handleSlugChange = (value: string) => {
    setSlugTouched(true);
    const cleaned = sanitizeStoreSlug(value);
    updateDraft((prev) => ({
      ...prev,
      storeSlug: cleaned,
    }));
    setStepErrors((prev) => {
      const next = { ...prev };
      delete next.storeSlug;
      return next;
    });
  };

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStepErrors((prev) => ({ ...prev, logo: 'Choose an image file (PNG, JPG, WebP, or SVG).' }));
      return;
    }

    try {
      const compressedDataUrl = await compressImageFileToDataUrl(file);
      updateDraft((prev) => ({
        ...prev,
        logoDataUrl: compressedDataUrl,
        logoFileName: file.name.slice(0, 120),
      }));
      setStepErrors((prev) => {
        const next = { ...prev };
        delete next.logo;
        return next;
      });
    } catch (err) {
      setStepErrors((prev) => ({
        ...prev,
        logo: err instanceof Error ? err.message : 'Unable to process logo file.',
      }));
    }
  };

  const handlePlanChange = (planId: PlanId) => {
    updateDraft((prev) => {
      const nextEligibleIds = new Set(getEligibleProductsForPlan(planId).map((p) => p.id));
      const filteredSelected = prev.selectedProductIds.filter((id) => nextEligibleIds.has(id));
      const ensuredSelected =
        filteredSelected.length > 0
          ? filteredSelected
          : getEligibleProductsForPlan(planId).slice(0, 2).map((p) => p.id);

      const nextOverrides: Record<string, number> = {};
      if (planId === 'pro') {
        for (const [id, price] of Object.entries(prev.productPriceOverrides)) {
          if (nextEligibleIds.has(id)) nextOverrides[id] = price;
        }
      }

      return {
        ...prev,
        intendedPlanId: planId,
        selectedProductIds: ensuredSelected,
        productPriceOverrides: nextOverrides,
      };
    });
  };

  const handleBillingChange = (billing: BillingPeriod) => {
    updateDraft((prev) => ({ ...prev, intendedBillingPeriod: billing }));
  };

  const toggleProductSelection = (productId: string) => {
    updateDraft((prev) => {
      const exists = prev.selectedProductIds.includes(productId);
      const nextIds = exists
        ? prev.selectedProductIds.filter((id) => id !== productId)
        : [...prev.selectedProductIds, productId];
      return {
        ...prev,
        selectedProductIds: nextIds,
      };
    });
    setStepErrors((prev) => {
      const next = { ...prev };
      delete next.selectedProductIds;
      return next;
    });
  };

  const goToStep = async (nextStep: number, validateCurrent = false) => {
    if (validateCurrent) {
      const validation = validateWizardStep(currentStep, draft);
      if (!validation.valid) {
        setStepErrors(validation.errors);
        return;
      }
      if (currentStep === 1 && slugCheckState === 'taken') {
        setStepErrors((prev) => ({
          ...prev,
          storeSlug: 'This store URL is already taken. Choose another slug to continue.',
        }));
        return;
      }
    }

    setStepErrors({});
    const clamped = Math.max(1, Math.min(7, nextStep));
    const nextDraft = { ...draft, wizardStep: clamped };
    setDraft(nextDraft);
    await persistDraft(nextDraft, false);
  };

  const handleCompleteToDashboard = async () => {
    setCompleting(true);
    const saved = await persistDraft({ ...draft, wizardStep: 7 }, true);
    setCompleting(false);
    if (saved) {
      await refreshSession(false);
      navigate('/dashboard');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    navigate('/login');
  };

  const selectedPlanCalc = calculatePlanPricing(draft.intendedPlanId, draft.intendedBillingPeriod);
  const selectedPlanDef = PLAN_DEFINITIONS[draft.intendedPlanId];

  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#0D0F12] flex flex-col">
      {/* Top Wizard Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#E5E5E0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <Link to="/" aria-label="HUSTLE HUB home" className="shrink-0">
              <Logo />
            </Link>
            <div className="hidden sm:flex items-center gap-2 pl-4 border-l border-[#E5E5E0] min-w-0">
              <span className="text-xs font-semibold text-[#0D0F12] truncate">
                Store Setup Wizard
              </span>
              <Badge tone="neutral">Private Draft</Badge>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Save status pill */}
            <div className="hidden md:flex items-center gap-1.5 text-xs font-medium text-[#525866] px-3 py-1.5 rounded-full bg-[#F8F8F6] border border-[#E5E5E0]">
              {saveState === 'saving' ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#0D0F12]" />
                  <span>Saving draft...</span>
                </>
              ) : saveState === 'error' ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span className="text-[#DC2626]">Save issue</span>
                </>
              ) : (
                <>
                  <CloudCheck className="w-3.5 h-3.5 text-[#065F46]" />
                  <span>Draft auto-saved</span>
                </>
              )}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void persistDraft(draft, false)}
              disabled={saveState === 'saving'}
            >
              Save Draft
            </Button>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold text-[#525866] hover:text-[#0D0F12] hover:bg-[#F8F8F6] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* 7-Step Progress Bar */}
        <div className="border-t border-[#E5E5E0] bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
            <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1">
              {WIZARD_STEPS.map((item) => {
                const isCurrent = item.step === currentStep;
                const isPast = item.step < currentStep;
                return (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => void goToStep(item.step, false)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[#0D0F12] text-white'
                        : isPast
                        ? 'bg-[#FEFCE8] text-[#0D0F12] border border-[#FDE047]'
                        : 'bg-[#F8F8F6] text-[#525866] hover:text-[#0D0F12]'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                        isCurrent
                          ? 'bg-[#FDE047] text-[#0D0F12]'
                          : isPast
                          ? 'bg-[#0D0F12] text-[#FDE047]'
                          : 'bg-white text-[#525866] border border-[#E5E5E0]'
                      }`}
                    >
                      {isPast ? <Check className="w-3 h-3" /> : item.step}
                    </span>
                    <span className="hidden md:inline">{item.title}</span>
                    <span className="md:hidden">{item.shortTitle}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {saveMessage && (
          <Alert tone="error" title="Could not sync draft">
            {saveMessage}
          </Alert>
        )}

        {/* Store Readiness Bar + Mobile Preview Toggle */}
        <div className="rounded-[16px] bg-white border border-[#E5E5E0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#525866]">
                Store Readiness Score
              </span>
              <Badge tone={readiness.scorePercent >= 85 ? 'emerald' : 'yellow'}>
                {readiness.scorePercent}% Ready ({readiness.completedCount}/{readiness.totalChecks})
              </Badge>
            </div>
            <div className="w-full max-w-md h-2 rounded-full bg-[#ECECE7] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  ['w-0', 'w-[14%]', 'w-[29%]', 'w-[43%]', 'w-[57%]', 'w-[71%]', 'w-[86%]', 'w-full'][
                    readiness.completedCount
                  ] ?? 'w-0'
                } ${
                  readiness.scorePercent >= 85
                    ? 'bg-[#10B981]'
                    : readiness.scorePercent >= 50
                    ? 'bg-[#FDE047]'
                    : 'bg-[#0D0F12]'
                }`}
              />
            </div>
          </div>

          {currentStep !== 5 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="lg:hidden self-start sm:self-auto"
              leftIcon={<Eye className="w-4 h-4" />}
              onClick={() => setShowMobilePreview((prev) => !prev)}
            >
              {showMobilePreview ? 'Hide Live Preview' : 'Show Live Preview'}
            </Button>
          )}
        </div>

        {/* Mobile Preview Drawer on small screens */}
        {currentStep !== 5 && showMobilePreview && (
          <div className="lg:hidden">
            <StorefrontLivePreview
              draft={draft}
              previewMode="mobile"
              compact
            />
          </div>
        )}

        {/* Step 5 uses full-width layout; all other steps use 2-column Wizard + Persistent Preview */}
        {currentStep === 5 ? (
          <div className="space-y-6">
            <Card elevated>
              <CardHeader
                title="Step 5 — Private Store Preview"
                description="Inspect your customized storefront across desktop and mobile before selecting your plan intent."
                action={<Badge tone="yellow">Private Draft Preview</Badge>}
              />
              <CardBody className="space-y-6">
                <StorefrontLivePreview
                  draft={draft}
                  previewMode={previewMode}
                  onChangePreviewMode={setPreviewMode}
                  compact={false}
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5E5E0]">
                  <Button
                    type="button"
                    variant="outline"
                    leftIcon={<ArrowLeft className="w-4 h-4" />}
                    onClick={() => void goToStep(4, false)}
                  >
                    Keep Editing Products
                  </Button>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => void goToStep(2, false)}
                    >
                      Edit Appearance
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      rightIcon={<ArrowRight className="w-4 h-4" />}
                      onClick={() => void goToStep(6, false)}
                    >
                      Continue to Plan Selection
                    </Button>
                  </div>
                </div>
              </CardBody>
            </Card>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT COLUMN — Active Step Controls */}
            <div className="lg:col-span-7 space-y-6">
              {/* STEP 1 — NAME YOUR STORE */}
              {currentStep === 1 && (
                <Card elevated>
                  <CardHeader
                    title="Step 1 — Name Your Store"
                    description="Choose a memorable storefront name, reserve your unique URL slug, and describe what customers can buy."
                    action={<Badge tone="neutral">Step 1 of 7</Badge>}
                  />
                  <CardBody className="space-y-5">
                    <Input
                      label="Store Name"
                      name="storeName"
                      placeholder="e.g. Lagos Digital Hub"
                      value={draft.storeName}
                      onChange={(e) => handleStoreNameChange(e.target.value)}
                      error={stepErrors.storeName}
                      helperText="Shown at the top of your customer storefront and browser title."
                    />

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="store-slug-input"
                          className="block text-sm font-medium text-[#0D0F12]"
                        >
                          Store URL Slug
                        </label>
                        {slugTouched && draft.storeName.trim().length >= 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSlugTouched(false);
                              updateDraft((prev) => ({
                                ...prev,
                                storeSlug: sanitizeStoreSlug(prev.storeName),
                              }));
                            }}
                            className="text-xs font-semibold text-[#0D0F12] hover:underline cursor-pointer"
                          >
                            Suggest from store name
                          </button>
                        )}
                      </div>
                      <div className="flex items-stretch rounded-[10px] border border-[#E5E5E0] bg-white overflow-hidden focus-within:ring-2 focus-within:ring-[#FDE047]/60 focus-within:border-[#0D0F12]">
                        <input
                          id="store-slug-input"
                          type="text"
                          value={draft.storeSlug}
                          onChange={(e) => handleSlugChange(e.target.value)}
                          placeholder="lagos-digital-hub"
                          className="flex-1 min-w-0 px-3.5 py-2.5 text-sm font-mono text-[#0D0F12] focus:outline-none"
                        />
                        <span className="px-3.5 py-2.5 bg-[#F8F8F6] border-l border-[#E5E5E0] text-xs font-mono text-[#525866] flex items-center shrink-0">
                          .hustlehub.app
                        </span>
                      </div>

                      {stepErrors.storeSlug ? (
                        <p className="text-xs text-[#DC2626]" role="alert">
                          {stepErrors.storeSlug}
                        </p>
                      ) : slugCheckMessage ? (
                        <p
                          className={`text-xs font-medium ${
                            slugCheckState === 'available'
                              ? 'text-[#065F46]'
                              : slugCheckState === 'taken' || slugCheckState === 'invalid'
                              ? 'text-[#DC2626]'
                              : 'text-[#525866]'
                          }`}
                        >
                          {slugCheckMessage}
                        </p>
                      ) : (
                        <p className="text-xs text-[#525866]">
                          Editable anytime before publishing. Duplicate store URLs are prevented automatically.
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="wizard-store-description"
                        className="block text-sm font-medium text-[#0D0F12]"
                      >
                        Short Business Description
                      </label>
                      <textarea
                        id="wizard-store-description"
                        rows={3}
                        value={draft.description}
                        onChange={(e) => {
                          updateDraft((prev) => ({ ...prev, description: e.target.value }));
                          setStepErrors((prev) => {
                            const next = { ...prev };
                            delete next.description;
                            return next;
                          });
                        }}
                        placeholder="Describe your digital store (e.g. Fast local mobile data bundles, virtual numbers, and travel eSIMs with instant support)."
                        className={`w-full bg-white text-sm text-[#0D0F12] placeholder:text-[#9CA3AF] px-3.5 py-2.5 rounded-[10px] border transition-colors focus:outline-none focus:ring-2 focus:ring-[#FDE047]/60 focus:border-[#0D0F12] ${
                          stepErrors.description ? 'border-[#DC2626]' : 'border-[#E5E5E0]'
                        }`}
                      />
                      {stepErrors.description ? (
                        <p className="text-xs text-[#DC2626]" role="alert">
                          {stepErrors.description}
                        </p>
                      ) : (
                        <p className="text-xs text-[#525866]">
                          {draft.description.trim().length}/500 characters
                        </p>
                      )}
                    </div>
                  </CardBody>
                </Card>
              )}

              {/* STEP 2 — CHOOSE YOUR STORE APPEARANCE */}
              {currentStep === 2 && (
                <Card elevated>
                  <CardHeader
                    title="Step 2 — Choose Your Store Appearance"
                    description="Customise theme polarity, colour palette, optional logo, and storefront typography."
                    action={<Badge tone="neutral">Step 2 of 7</Badge>}
                  />
                  <CardBody className="space-y-6">
                    {/* Theme Light / Dark */}
                    <div className="space-y-2">
                      <span className="block text-sm font-medium text-[#0D0F12]">Store Theme Mode</span>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          aria-pressed={draft.themeMode === 'light'}
                          onClick={() => updateDraft((prev) => ({ ...prev, themeMode: 'light' }))}
                          className={`p-3.5 rounded-[14px] border text-left flex items-center gap-3 cursor-pointer transition-colors ${
                            draft.themeMode === 'light'
                              ? 'border-[#0D0F12] bg-[#FEFCE8]'
                              : 'border-[#E5E5E0] bg-white hover:bg-[#F8F8F6]'
                          }`}
                        >
                          <Sun className="w-5 h-5 text-[#0D0F12]" aria-hidden="true" />
                          <div>
                            <p className="text-sm font-bold text-[#0D0F12]">Light Theme</p>
                            <p className="text-xs text-[#525866]">Bright editorial surface</p>
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-pressed={draft.themeMode === 'dark'}
                          onClick={() => updateDraft((prev) => ({ ...prev, themeMode: 'dark' }))}
                          className={`p-3.5 rounded-[14px] border text-left flex items-center gap-3 cursor-pointer transition-colors ${
                            draft.themeMode === 'dark'
                              ? 'border-[#0D0F12] bg-[#FEFCE8]'
                              : 'border-[#E5E5E0] bg-white hover:bg-[#F8F8F6]'
                          }`}
                        >
                          <Moon className="w-5 h-5 text-[#0D0F12]" aria-hidden="true" />
                          <div>
                            <p className="text-sm font-bold text-[#0D0F12]">Dark Theme</p>
                            <p className="text-xs text-[#525866]">Sleek high-contrast storefront</p>
                          </div>
                        </button>
                      </div>
                    </div>

                    {/* Curated Colour Palettes */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Palette className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
                        <span className="text-sm font-medium text-[#0D0F12]">Colour Palette</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {STORE_PALETTES.map((palette) => {
                          const active = draft.paletteId === palette.id;
                          return (
                            <button
                              key={palette.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                updateDraft((prev) => ({ ...prev, paletteId: palette.id }))
                              }
                              className={`p-3 rounded-[12px] border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                                active
                                  ? 'border-[#0D0F12] bg-[#FEFCE8]'
                                  : 'border-[#E5E5E0] bg-white hover:bg-[#F8F8F6]'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className={`w-5 h-5 rounded-full border border-[#0D0F12]/20 shrink-0 ${
                                    {
                                      'amber-noir': 'bg-[#FDE047]',
                                      'emerald-mint': 'bg-[#10B981]',
                                      'cobalt-slate': 'bg-[#2563EB]',
                                      'terracotta-ivory': 'bg-[#C2410C]',
                                      monochrome: 'bg-[#18181B]',
                                    }[palette.id] ?? 'bg-[#FDE047]'
                                  }`}
                                  aria-hidden="true"
                                />
                                <span className="text-xs font-bold text-[#0D0F12] truncate">
                                  {palette.name}
                                </span>
                              </div>
                              {active && <Check className="w-4 h-4 text-[#0D0F12] shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Store Name Typography */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Type className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
                        <span className="text-sm font-medium text-[#0D0F12]">
                          Store Name Typography
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {STORE_TYPOGRAPHY_OPTIONS.map((font) => {
                          const active = draft.typographyStyle === font.id;
                          return (
                            <button
                              key={font.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                updateDraft((prev) => ({ ...prev, typographyStyle: font.id }))
                              }
                              className={`p-3 rounded-[12px] border text-left cursor-pointer transition-colors ${
                                active
                                  ? 'border-[#0D0F12] bg-[#FEFCE8]'
                                  : 'border-[#E5E5E0] bg-white hover:bg-[#F8F8F6]'
                              }`}
                            >
                              <p className={`text-sm text-[#0D0F12] ${font.headingClass}`}>
                                {font.label}
                              </p>
                              <p className="text-[11px] text-[#525866] mt-0.5">
                                {font.previewDescription}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Optional Logo Upload */}
                    <div className="space-y-2">
                      <span className="block text-sm font-medium text-[#0D0F12]">
                        Store Logo (Optional)
                      </span>
                      <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-[12px] bg-[#F8F8F6] border border-[#E5E5E0]">
                        <div className="w-12 h-12 rounded-[12px] bg-[#0D0F12] text-[#FDE047] font-heading font-extrabold text-sm flex items-center justify-center overflow-hidden shrink-0">
                          {draft.logoDataUrl ? (
                            <img
                              src={draft.logoDataUrl}
                              alt="Uploaded store logo"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            (draft.storeName.trim()[0]?.toUpperCase() || 'H') +
                            (draft.storeName.trim().split(/\s+/)[1]?.[0]?.toUpperCase() || 'H')
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-[#0D0F12] truncate">
                            {draft.logoFileName || 'Using monogram initials'}
                          </p>
                          <p className="text-[11px] text-[#525866]">
                            Automatically optimized and stored with your draft
                          </p>
                        </div>
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E5E5E0] hover:border-[#0D0F12] text-xs font-semibold text-[#0D0F12] cursor-pointer">
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Upload Logo</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleLogoUpload}
                            className="sr-only"
                          />
                        </label>
                        {draft.logoDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft((prev) => ({
                                ...prev,
                                logoDataUrl: '',
                                logoFileName: '',
                              }))
                            }
                            className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      {stepErrors.logo && (
                        <p className="text-xs text-[#DC2626]" role="alert">
                          {stepErrors.logo}
                        </p>
                      )}
                    </div>

                    {/* Store Description Edit + Support Email */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Input
                        label="Support Email (Displayed in Footer)"
                        type="email"
                        value={draft.contactEmail}
                        onChange={(e) =>
                          updateDraft((prev) => ({ ...prev, contactEmail: e.target.value }))
                        }
                        placeholder="support@yourstore.com"
                      />
                      <Input
                        label="Support Phone (Optional)"
                        type="tel"
                        value={draft.contactPhone}
                        onChange={(e) =>
                          updateDraft((prev) => ({ ...prev, contactPhone: e.target.value }))
                        }
                        placeholder="+234 800 000 0000"
                      />
                    </div>
                  </CardBody>
                </Card>
              )}

              {/* STEP 3 — CONFIGURE YOUR MARKUP + SMART PROFIT SIMULATOR */}
              {currentStep === 3 && (
                <Card elevated>
                  <CardHeader
                    title="Step 3 — Configure Your Markup"
                    description="Set your default markup percentage and inspect an illustrative margin calculation before choosing products."
                    action={<Badge tone="neutral">Step 3 of 7</Badge>}
                  />
                  <CardBody className="space-y-6">
                    {/* Preset Buttons */}
                    <div className="space-y-2">
                      <span className="block text-sm font-medium text-[#0D0F12]">
                        Default Store Markup
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                        {MARKUP_PRESETS.map((preset) => {
                          const active = !customMarkupMode && draft.defaultMarkupPercent === preset;
                          return (
                            <button
                              key={preset}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                setCustomMarkupMode(false);
                                updateDraft((prev) => ({ ...prev, defaultMarkupPercent: preset }));
                                setStepErrors({});
                              }}
                              className={`py-3 px-3 rounded-[12px] border text-center font-mono text-sm font-bold cursor-pointer transition-colors ${
                                active
                                  ? 'border-[#0D0F12] bg-[#0D0F12] text-[#FDE047]'
                                  : 'border-[#E5E5E0] bg-white text-[#0D0F12] hover:bg-[#F8F8F6]'
                              }`}
                            >
                              {preset}%
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          aria-pressed={customMarkupMode}
                          onClick={() => setCustomMarkupMode(true)}
                          className={`py-3 px-3 rounded-[12px] border text-center text-xs font-bold cursor-pointer transition-colors ${
                            customMarkupMode
                              ? 'border-[#0D0F12] bg-[#FEFCE8] text-[#0D0F12]'
                              : 'border-[#E5E5E0] bg-white text-[#525866] hover:text-[#0D0F12]'
                          }`}
                        >
                          Custom %
                        </button>
                      </div>

                      {customMarkupMode && (
                        <div className="pt-2 max-w-xs">
                          <Input
                            label="Custom Markup Percentage (%)"
                            type="number"
                            min={1}
                            max={500}
                            step={1}
                            value={draft.defaultMarkupPercent}
                            onChange={(e) => {
                              const num = Number(e.target.value);
                              updateDraft((prev) => ({
                                ...prev,
                                defaultMarkupPercent: Number.isFinite(num) ? num : 0,
                              }));
                            }}
                            error={stepErrors.defaultMarkupPercent}
                          />
                        </div>
                      )}
                    </div>

                    {/* Starter vs Pro Pricing Rule Banner */}
                    <div className="rounded-[14px] bg-[#F8F8F6] border border-[#E5E5E0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-[#0D0F12]">
                          {draft.intendedPlanId === 'pro'
                            ? 'Pro Plan Pricing Control Active'
                            : 'Starter Plan Pricing Control'}
                        </p>
                        <p className="text-xs text-[#525866]">
                          {draft.intendedPlanId === 'pro'
                            ? 'Pro lets you apply this default markup AND override selling prices individually per product in Step 4.'
                            : 'Starter uses one storewide default markup percentage across eligible products. Switch to Pro in Step 6 to unlock per-product custom prices.'}
                        </p>
                      </div>
                      <Badge tone={draft.intendedPlanId === 'pro' ? 'yellow' : 'neutral'}>
                        {draft.intendedPlanId === 'pro' ? 'Per-Product Unlocked' : 'Single Store Markup'}
                      </Badge>
                    </div>

                    {/* Smart Profit Simulator */}
                    <div className="rounded-[16px] border border-[#E5E5E0] bg-white overflow-hidden">
                      <div className="px-4 py-3 bg-[#0D0F12] text-white flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-[#FDE047]" aria-hidden="true" />
                          <span className="text-xs font-bold">
                            Smart Profit Simulator (Sample Calculation)
                          </span>
                        </div>
                        <Badge tone="yellow">Illustrative Demo Cost</Badge>
                      </div>

                      <div className="p-4 space-y-4">
                        <div>
                          <label
                            htmlFor="simulator-product-select"
                            className="block text-xs font-medium text-[#525866] mb-1.5"
                          >
                            Preview Calculation With Sample Product
                          </label>
                          <select
                            id="simulator-product-select"
                            value={simulatorProduct.id}
                            onChange={(e) => setSimulatorProductId(e.target.value)}
                            className="w-full rounded-[10px] border border-[#E5E5E0] bg-white px-3 py-2 text-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                          >
                            {eligibleProducts.map((prod) => (
                              <option key={prod.id} value={prod.id}>
                                {prod.title} ({prod.category})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="divide-y divide-[#E5E5E0] text-sm">
                          <div className="py-2.5 flex justify-between gap-4">
                            <span className="text-[#525866]">Supplier Cost (Demo)</span>
                            <span className="font-mono tabular-nums text-[#0D0F12]">
                              {formatNairaCurrency(simulatorCalc.supplierCostNaira)}
                            </span>
                          </div>
                          <div className="py-2.5 flex justify-between gap-4">
                            <span className="text-[#525866]">
                              Markup Amount ({simulatorCalc.markupPercent}%)
                            </span>
                            <span className="font-mono tabular-nums text-[#0D0F12]">
                              +{formatNairaCurrency(simulatorCalc.markupAmountNaira)}
                            </span>
                          </div>
                          <div className="py-2.5 flex justify-between gap-4">
                            <span className="font-semibold text-[#0D0F12]">Customer Selling Price</span>
                            <span className="font-mono font-bold tabular-nums text-[#0D0F12]">
                              {formatNairaCurrency(simulatorCalc.customerSellingPriceNaira)}
                            </span>
                          </div>
                          <div className="py-2.5 flex justify-between gap-4">
                            <span className="text-[#525866]">
                              HUSTLE HUB Platform Fee ({simulatorCalc.estimatedFeePercent}%)
                            </span>
                            <span className="font-mono tabular-nums text-[#525866]">
                              -{formatNairaCurrency(simulatorCalc.estimatedFeeNaira)}
                            </span>
                          </div>
                          <div className="py-2.5 flex justify-between gap-4">
                            <span className="text-[#525866]">
                              Est. Paystack Gateway Fee (1.5% + ₦100 · Sandbox Estimate)
                            </span>
                            <span className="font-mono tabular-nums text-[#525866]">
                              -{formatNairaCurrency(simulatorCalc.estimatedGatewayFeeNaira)}
                            </span>
                          </div>
                          <div className="py-3 flex justify-between gap-4 bg-[#FEFCE8] -mx-4 px-4">
                            <div>
                              <span className="font-bold text-[#0D0F12]">Estimated Net Reseller Margin</span>
                              <p className="text-[11px] text-[#525866]">
                                After supplier cost + both fees (no customer surcharge · sandbox estimate)
                              </p>
                            </div>
                            <div className="text-right">
                              <span
                                className={`font-mono text-base font-extrabold tabular-nums ${
                                  simulatorCalc.estimatedNetMarginAfterGatewayNaira >= 0
                                    ? 'text-[#065F46]'
                                    : 'text-[#B91C1C]'
                                }`}
                              >
                                {formatNairaCurrency(simulatorCalc.estimatedNetMarginAfterGatewayNaira)}
                              </span>
                              <p
                                className={`font-mono text-[11px] tabular-nums ${
                                  simulatorCalc.estimatedNetMarginAfterGatewayNaira >= 0
                                    ? 'text-[#065F46]'
                                    : 'text-[#B91C1C]'
                                }`}
                              >
                                {simulatorCalc.estimatedNetMarginAfterGatewayPercent}% net margin
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardBody>
                </Card>
              )}

              {/* STEP 4 — CHOOSE PRODUCTS (+ PRODUCT SELECTION ASSISTANT) */}
              {currentStep === 4 && (
                <Card elevated>
                  <CardHeader
                    title="Step 4 — Choose Products"
                    description={`Select eligible products for your ${selectedPlanDef.name} storefront draft.`}
                    action={
                      <Badge tone={draft.intendedPlanId === 'pro' ? 'yellow' : 'neutral'}>
                        {draft.selectedProductIds.length} Selected
                      </Badge>
                    }
                  />
                  <CardBody className="space-y-5">
                    {stepErrors.selectedProductIds && (
                      <Alert tone="error" title="Select at least one product">
                        {stepErrors.selectedProductIds}
                      </Alert>
                    )}

                    {/* Product Selection Assistant */}
                    <div className="rounded-[14px] bg-[#FEFCE8] border border-[#FDE047] p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
                          <span className="text-xs font-bold text-[#0D0F12]">
                            Product Selection Assistant
                          </span>
                        </div>
                        <span className="text-[11px] text-[#525866]">
                          Quick-fill by plan eligibility
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              selectedProductIds: getEligibleProductsForPlan(
                                prev.intendedPlanId,
                              ).map((p) => p.id),
                            }))
                          }
                        >
                          Select All Eligible ({eligibleProducts.length})
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              selectedProductIds: DEMO_CATALOG_PRODUCTS.filter(
                                (p) => p.accessTier === 'Starter & Pro',
                              ).map((p) => p.id),
                            }))
                          }
                        >
                          Essentials Only (2)
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            updateDraft((prev) => ({ ...prev, selectedProductIds: [] }))
                          }
                        >
                          Clear Selection
                        </Button>
                      </div>
                    </div>

                    {/* Product Selection Cards */}
                    <div className="space-y-3">
                      {DEMO_CATALOG_PRODUCTS.map((product) => {
                        const eligible = isProductEligibleForPlan(
                          product.accessTier,
                          draft.intendedPlanId,
                        );
                        const selected = eligible && draft.selectedProductIds.includes(product.id);
                        const pricing = getEffectiveProductSellingPrice(product, draft);
                        const hasOverride =
                          draft.intendedPlanId === 'pro' &&
                          typeof draft.productPriceOverrides[product.id] === 'number';

                        return (
                          <div
                            key={product.id}
                            className={`rounded-[14px] border p-4 transition-colors ${
                              !eligible
                                ? 'border-[#E5E5E0] bg-[#F8F8F6] opacity-85'
                                : selected
                                ? 'border-[#0D0F12] bg-white shadow-xs'
                                : 'border-[#E5E5E0] bg-white'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                              <div className="flex items-start gap-3 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  disabled={!eligible}
                                  aria-label={`Select ${product.title}`}
                                  onChange={() => toggleProductSelection(product.id)}
                                  className="mt-1 w-4 h-4 rounded border-[#E5E5E0] text-[#0D0F12] focus:ring-[#FDE047] cursor-pointer disabled:cursor-not-allowed"
                                />
                                <div className="space-y-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-sm font-bold text-[#0D0F12]">{product.title}</p>
                                    <Badge
                                      tone={
                                        product.accessTier === 'Starter & Pro' ? 'yellow' : 'navy'
                                      }
                                    >
                                      {product.accessTier === 'Starter & Pro'
                                        ? 'Starter + Pro'
                                        : 'Pro Only'}
                                    </Badge>
                                    <Badge tone="neutral">Demo Data</Badge>
                                  </div>
                                  <p className="text-xs text-[#525866]">
                                    {product.category} ·{' '}
                                    {CANONICAL_DEMO_PRODUCTS.find((c) => c.productId === product.id)
                                      ?.estimatedFulfilmentTime ?? product.deliveryType}
                                  </p>
                                </div>
                              </div>

                              {!eligible && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handlePlanChange('pro')}
                                >
                                  Switch to Pro Intent
                                </Button>
                              )}
                            </div>

                            {eligible && (
                              <div className="mt-3 pt-3 border-t border-[#E5E5E0] grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                                <div>
                                  <span className="text-[#525866] block">Demo Supplier Cost</span>
                                  <span className="font-mono font-semibold text-[#0D0F12] tabular-nums">
                                    {formatNairaCurrency(pricing.supplierCostNaira)}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[#525866] block">Proposed Selling Price</span>
                                  <span className="font-mono font-bold text-[#0D0F12] tabular-nums">
                                    {formatNairaCurrency(pricing.customerSellingPriceNaira)}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[#525866] block">Est. Gross Margin</span>
                                  <span className="font-mono font-bold text-[#065F46] tabular-nums">
                                    {formatNairaCurrency(pricing.estimatedGrossMarginNaira)} (
                                    {pricing.estimatedGrossMarginPercent}%)
                                  </span>
                                </div>
                              </div>
                            )}

                            {/* Pro Per-Product Price Override */}
                            {eligible && selected && draft.intendedPlanId === 'pro' && (
                              <div className="mt-3 pt-3 border-t border-dashed border-[#E5E5E0] flex flex-wrap items-center gap-3">
                                <label
                                  htmlFor={`override-${product.id}`}
                                  className="text-xs font-medium text-[#525866]"
                                >
                                  Pro Custom Price (₦):
                                </label>
                                <input
                                  id={`override-${product.id}`}
                                  type="number"
                                  min={product.wholesaleNaira}
                                  step={100}
                                  value={
                                    hasOverride
                                      ? draft.productPriceOverrides[product.id]
                                      : pricing.customerSellingPriceNaira
                                  }
                                  onChange={(e) => {
                                    const num = Math.max(0, Math.round(Number(e.target.value) || 0));
                                    updateDraft((prev) => ({
                                      ...prev,
                                      productPriceOverrides: {
                                        ...prev.productPriceOverrides,
                                        [product.id]: num,
                                      },
                                    }));
                                  }}
                                  className="w-32 px-2.5 py-1.5 rounded-[8px] border border-[#E5E5E0] text-xs font-mono font-semibold text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                                />
                                {hasOverride && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateDraft((prev) => {
                                        const nextOverrides = { ...prev.productPriceOverrides };
                                        delete nextOverrides[product.id];
                                        return { ...prev, productPriceOverrides: nextOverrides };
                                      })
                                    }
                                    className="text-xs font-medium text-[#525866] hover:text-[#0D0F12] underline cursor-pointer"
                                  >
                                    Reset to {draft.defaultMarkupPercent}% markup
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </CardBody>
                </Card>
              )}

              {/* STEP 6 — CHOOSE YOUR PLAN */}
              {currentStep === 6 && (
                <Card elevated>
                  <CardHeader
                    title="Step 6 — Choose Your Plan"
                    description="Select your preferred subscription plan and billing cycle. Plan selection saves your intent only without charging you now."
                    action={<Badge tone="neutral">Step 6 of 7</Badge>}
                  />
                  <CardBody className="space-y-6">
                    {/* Billing Period Selector */}
                    <div className="space-y-2">
                      <span className="block text-sm font-medium text-[#0D0F12]">
                        Billing Period
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {BILLING_PERIOD_OPTIONS.map((opt) => {
                          const active = draft.intendedBillingPeriod === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => handleBillingChange(opt.id)}
                              className={`p-3 rounded-[12px] border text-left cursor-pointer transition-colors ${
                                active
                                  ? 'border-[#0D0F12] bg-[#0D0F12] text-white'
                                  : 'border-[#E5E5E0] bg-white text-[#0D0F12] hover:bg-[#F8F8F6]'
                              }`}
                            >
                              <p className="text-xs font-bold">{opt.shortLabel}</p>
                              {opt.badgeText && (
                                <p
                                  className={`text-[11px] mt-0.5 font-semibold ${
                                    active ? 'text-[#FDE047]' : 'text-[#065F46]'
                                  }`}
                                >
                                  {opt.badgeText}
                                </p>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Starter vs Pro Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {(['starter', 'pro'] as const).map((planId) => {
                        const plan = PLAN_DEFINITIONS[planId];
                        const calc = calculatePlanPricing(planId, draft.intendedBillingPeriod);
                        const intro =
                          draft.intendedBillingPeriod === 'monthly'
                            ? calculateIntroMonthlyPricing(planId)
                            : null;
                        const selected = draft.intendedPlanId === planId;
                        return (
                          <div
                            key={planId}
                            className={`rounded-[16px] border p-5 flex flex-col justify-between space-y-4 transition-colors ${
                              selected
                                ? 'border-[#0D0F12] bg-[#FEFCE8]/40 ring-1 ring-[#0D0F12]'
                                : 'border-[#E5E5E0] bg-white'
                            }`}
                          >
                            <div className="space-y-3">
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="font-heading text-lg font-bold text-[#0D0F12]">
                                  {plan.name}
                                </h3>
                                <Badge tone={planId === 'pro' ? 'yellow' : 'neutral'}>
                                  {planId === 'pro' ? 'All 8 Categories' : '2 Core Categories'}
                                </Badge>
                              </div>

                              <div>
                                {intro ? (
                                  <>
                                    <div className="flex flex-wrap items-baseline gap-2">
                                      <p className="font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                                        {intro.formattedFirstMonthTotal}
                                      </p>
                                      <span className="text-xs text-[#525866] line-through tabular-nums">
                                        {intro.formattedRegularMonthly}
                                      </span>
                                    </div>
                                    <p className="text-xs font-semibold text-[#065F46]">
                                      15% off 1st month · {intro.renewalNote}
                                    </p>
                                  </>
                                ) : (
                                  <>
                                    <p className="font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                                      {calc.formattedTotal}
                                    </p>
                                    <p className="text-xs text-[#525866]">
                                      {calc.durationLabel}
                                      {calc.savingsNote ? ` · ${calc.savingsNote}` : ''}
                                    </p>
                                  </>
                                )}
                              </div>

                              <p className="text-xs text-[#525866]">{plan.positioning}</p>

                              <ul className="space-y-1.5 pt-2 border-t border-[#E5E5E0]">
                                {plan.features.slice(0, 5).map((feat) => (
                                  <li
                                    key={feat}
                                    className="flex items-start gap-2 text-xs text-[#0D0F12]"
                                  >
                                    <CheckCircle2
                                      className="w-3.5 h-3.5 text-[#065F46] shrink-0 mt-0.5"
                                      aria-hidden="true"
                                    />
                                    <span>{feat}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>

                            <Button
                              type="button"
                              variant={selected ? 'primary' : 'outline'}
                              fullWidth
                              onClick={() => handlePlanChange(planId)}
                            >
                              {selected ? `Selected (${plan.name})` : `Select ${plan.name} Intent`}
                            </Button>
                          </div>
                        );
                      })}
                    </div>

                    <Alert tone="info" title="Subscription Intent Only">
                      Selecting Starter or Pro here records your preferred plan in your private draft. No subscription is activated and no payment is processed yet.
                    </Alert>
                  </CardBody>
                </Card>
              )}

              {/* STEP 7 — STORE ACTIVATION */}
              {currentStep === 7 && (
                <Card elevated>
                  <CardHeader
                    title="Step 7 — Store Activation"
                    description="Review your private storefront draft, readiness checklist, saved plan intent, and upcoming payment activation workflow."
                    action={<Badge tone="yellow">Private Draft Ready</Badge>}
                  />
                  <CardBody className="space-y-6">
                    {/* Private Draft Status Banner */}
                    <div className="rounded-[16px] bg-[#0D0F12] text-white p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Lock className="w-4 h-4 text-[#FDE047]" aria-hidden="true" />
                          <span className="text-sm font-bold">Store Status: Private Draft</span>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FDE047] text-[#0D0F12]">
                          Not Published Yet
                        </span>
                      </div>
                      <p className="text-xs text-[#D1D5DB] leading-relaxed">
                        Your storefront configuration is safely persisted to Cloud Firestore under your account. Public storefront access and live customer checkout remain disabled until verified subscription payment activation in the next milestone.
                      </p>
                    </div>

                    {/* Readiness Checklist */}
                    <div className="space-y-2.5">
                      <h3 className="text-sm font-bold text-[#0D0F12]">
                        Store Readiness Checklist ({readiness.scorePercent}%)
                      </h3>
                      <div className="divide-y divide-[#E5E5E0] rounded-[14px] border border-[#E5E5E0] bg-white">
                        {readiness.checks.map((item) => (
                          <div
                            key={item.id}
                            className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-2.5">
                              <CheckCircle2
                                className={`w-4 h-4 shrink-0 ${
                                  item.complete ? 'text-[#065F46]' : 'text-[#9CA3AF]'
                                }`}
                                aria-hidden="true"
                              />
                              <span
                                className={
                                  item.complete ? 'text-[#0D0F12] font-medium' : 'text-[#525866]'
                                }
                              >
                                {item.label}
                              </span>
                            </div>
                            {!item.complete && (
                              <button
                                type="button"
                                onClick={() => void goToStep(item.step, false)}
                                className="font-semibold text-[#0D0F12] hover:underline cursor-pointer"
                              >
                                Complete Step {item.step}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Draft & Saved Plan Intent Summary */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="rounded-[14px] border border-[#E5E5E0] bg-[#F8F8F6] p-4 space-y-1.5">
                        <p className="text-xs font-semibold text-[#525866]">Storefront Identity</p>
                        <p className="text-sm font-bold text-[#0D0F12]">
                          {draft.storeName || 'Untitled Store Draft'}
                        </p>
                        <p className="text-xs font-mono text-[#525866]">
                          {(draft.storeSlug || 'your-store')}.hustlehub.app
                        </p>
                        <p className="text-xs text-[#525866]">
                          {draft.selectedProductIds.length} products · {draft.defaultMarkupPercent}% default markup
                        </p>
                      </div>

                      <div className="rounded-[14px] border border-[#E5E5E0] bg-[#F8F8F6] p-4 space-y-1.5">
                        <p className="text-xs font-semibold text-[#525866]">Saved Plan Intent</p>
                        <p className="text-sm font-bold text-[#0D0F12]">
                          {selectedPlanDef.name} ({selectedPlanCalc.durationLabel})
                        </p>
                        {draft.intendedBillingPeriod === 'monthly' ? (
                          (() => {
                            const intro = calculateIntroMonthlyPricing(draft.intendedPlanId);
                            return (
                              <>
                                <p className="font-mono text-sm font-extrabold text-[#0D0F12] tabular-nums">
                                  {intro.formattedFirstMonthTotal}{' '}
                                  <span className="text-xs font-normal text-[#525866] line-through">
                                    {intro.formattedRegularMonthly}
                                  </span>
                                </p>
                                <p className="text-[11px] font-semibold text-[#065F46]">
                                  15% off 1st month (if eligible) · {intro.renewalNote}
                                </p>
                              </>
                            );
                          })()
                        ) : (
                          <p className="font-mono text-sm font-extrabold text-[#0D0F12] tabular-nums">
                            {selectedPlanCalc.formattedTotal}
                          </p>
                        )}
                        <p className="text-xs text-[#525866]">
                          Subscription status: Not activated yet
                        </p>
                      </div>
                    </div>

                    {/* Upcoming Payment Verification Roadmap */}
                    <div className="rounded-[14px] border border-[#E5E5E0] bg-white p-4 space-y-2">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
                        <span className="text-xs font-bold text-[#0D0F12]">
                          Server-Verified Sandbox Payment Flow
                        </span>
                      </div>
                      <p className="text-xs text-[#525866] leading-relaxed">
                        Subscription checkout runs in Sandbox Test Mode with Paystack Bank Transfer and Card simulation: initiate payment → verify transaction server-side → activate sandbox entitlements. No live funds are charged.
                      </p>
                    </div>

                    {/* Activation Actions */}
                    <div className="flex flex-col sm:flex-row gap-3 pt-2">
                      <Button
                        type="button"
                        variant="primary"
                        fullWidth
                        leftIcon={<CreditCard className="w-4 h-4" />}
                        onClick={async () => {
                          const saved = await persistDraft({ ...draft, wizardStep: 7 }, true);
                          if (saved) {
                            navigate(
                              `/checkout?plan=${draft.intendedPlanId}&billing=${draft.intendedBillingPeriod}`,
                            );
                          }
                        }}
                      >
                        Open Sandbox Checkout ({selectedPlanCalc.formattedTotal})
                      </Button>
                      <Button
                        type="button"
                        variant="highlight"
                        fullWidth
                        isLoading={completing}
                        onClick={handleCompleteToDashboard}
                      >
                        Save Draft &amp; Go to Dashboard
                      </Button>
                    </div>
                  </CardBody>
                </Card>
              )}

              {/* Wizard Footer Navigation */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  disabled={currentStep === 1}
                  leftIcon={<ArrowLeft className="w-4 h-4" />}
                  onClick={() => void goToStep(currentStep - 1, false)}
                >
                  Back
                </Button>

                {currentStep < 7 && (
                  <Button
                    type="button"
                    variant="primary"
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                    onClick={() => void goToStep(currentStep + 1, true)}
                  >
                    Continue to Step {currentStep + 1}
                  </Button>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN — Persistent Storefront Live Preview */}
            <aside className="hidden lg:block lg:col-span-5 sticky top-36 space-y-3">
              <div className="rounded-[18px] bg-white border border-[#E5E5E0] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#0D0F12]">Persistent Storefront Preview</p>
                    <p className="text-[11px] text-[#525866]">
                      Updates immediately as you customise your draft
                    </p>
                  </div>
                  <Badge tone="neutral">Live Draft</Badge>
                </div>

                <StorefrontLivePreview
                  draft={draft}
                  previewMode="desktop"
                  compact
                />
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
