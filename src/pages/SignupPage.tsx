import React, { useMemo, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { Alert, Badge, Button, Card, Input, Logo } from '../design-system';
import {
  BillingPeriod,
  calculateIntroMonthlyPricing,
  calculatePlanPricing,
  PLAN_DEFINITIONS,
  PlanId,
} from '../data/pricing';
import { Link, useRouter } from '../lib/RouterContext';
import { useAuth } from '../lib/AuthContext';
import { ApiClientError, apiRequest, auth, googleProvider } from '../lib/firebase';
import { CURRENT_PRIVACY_VERSION, CURRENT_TERMS_VERSION } from '../data/legalPolicies';
import { validateSignupForm } from '../lib/validation';

function parsePlanSelection(search: string): { planId: PlanId; billing: BillingPeriod } | null {
  const params = new URLSearchParams(search);
  const rawPlan = params.get('plan');
  const rawBilling = params.get('billing');
  if (rawPlan !== 'starter' && rawPlan !== 'pro') return null;
  const billing: BillingPeriod =
    rawBilling === 'quarterly' || rawBilling === 'yearly' ? rawBilling : 'monthly';
  return { planId: rawPlan, billing };
}

function mapFirebaseSignupError(err: unknown): string {
  if (err instanceof ApiClientError) {
    return err.message;
  }
  const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters with letters and numbers.';
    case 'auth/operation-not-allowed':
      return 'Email/password registration is not enabled in Firebase Authentication yet. Enable Email/Password under Authentication > Sign-in method in Firebase Console, or use Google sign-in below.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to authentication. Check your connection and try again.';
    default:
      return err instanceof Error ? err.message : 'Unable to create your account right now.';
  }
}

export function SignupPage() {
  const { navigate, search } = useRouter();
  const { refreshSession } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedPlanSummary = useMemo(() => {
    const parsed = parsePlanSelection(search);
    if (!parsed) return null;
    const plan = PLAN_DEFINITIONS[parsed.planId];
    const calc = calculatePlanPricing(parsed.planId, parsed.billing);
    const intro = parsed.billing === 'monthly' ? calculateIntroMonthlyPricing(parsed.planId) : null;
    return { parsed, plan, calc, intro };
  }, [search]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const result = validateSignupForm({
      fullName,
      email,
      password,
      confirmPassword,
      acceptedTerms,
    });

    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const trimmedName = fullName.trim();
      await updateProfile(credential.user, { displayName: trimmedName });

      const idToken = await credential.user.getIdToken(true);
      await apiRequest('/api/v1/auth/register-profile', {
        method: 'POST',
        idToken,
        body: {
          fullName: trimmedName,
          acceptedTerms: true,
          termsVersion: CURRENT_TERMS_VERSION,
          privacyPolicyVersion: CURRENT_PRIVACY_VERSION,
          acceptanceSource: 'signup_email',
          intendedPlanId: selectedPlanSummary?.parsed.planId,
          intendedBillingPeriod: selectedPlanSummary?.parsed.billing,
        },
      });

      try {
        await sendEmailVerification(credential.user, {
          url: `${window.location.origin}/verify-email`,
        });
      } catch {
        // Fallback if continue URL domain has not been added to Firebase Authorized Domains yet
        await sendEmailVerification(credential.user);
      }

      await refreshSession(true);
      navigate('/verify-email');
    } catch (err) {
      setFormError(mapFirebaseSignupError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignup = async () => {
    setFormError(null);
    if (!acceptedTerms) {
      setErrors({
        acceptedTerms: 'Please accept the Terms of Service and Privacy Policy before continuing with Google.',
      });
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const idToken = await credential.user.getIdToken(true);
      const displayName =
        credential.user.displayName?.trim() ||
        fullName.trim() ||
        credential.user.email?.split('@')[0] ||
        'Reseller';

      await apiRequest('/api/v1/auth/register-profile', {
        method: 'POST',
        idToken,
        body: {
          fullName: displayName,
          acceptedTerms: true,
          termsVersion: CURRENT_TERMS_VERSION,
          privacyPolicyVersion: CURRENT_PRIVACY_VERSION,
          acceptanceSource: 'signup_google',
          intendedPlanId: selectedPlanSummary?.parsed.planId,
          intendedBillingPeriod: selectedPlanSummary?.parsed.billing,
        },
      });

      const session = await refreshSession(true);
      if (!session.user?.emailVerified) {
        navigate('/verify-email');
        return;
      }
      if (session.profile?.onboardingCompleted) {
        navigate('/dashboard');
      } else {
        navigate('/onboarding');
      }
    } catch (err) {
      setFormError(mapFirebaseSignupError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F8F6] flex flex-col justify-between px-4 py-8 sm:px-6">
      <div className="max-w-lg w-full mx-auto flex items-center justify-between">
        <Link to="/" aria-label="Back to HUSTLE HUB home">
          <Logo />
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#525866] hover:text-[#0D0F12]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to site</span>
        </Link>
      </div>

      <div className="max-w-lg w-full mx-auto my-8 space-y-4">
        <Card elevated padding="lg">
          <div className="space-y-2 mb-6">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#0D0F12]">Your Hustle. Your Business.</p>
              <Badge tone="yellow">Reseller Onboarding</Badge>
            </div>
            <h1 className="font-heading text-2xl font-bold text-[#0D0F12]">
              Create your HUSTLE HUB account
            </h1>
            <p className="text-sm text-[#525866]">
              Register your account, verify your email, and configure your private storefront draft in the Store Setup Wizard.
            </p>
          </div>

          {selectedPlanSummary && (
            <div className="mb-5 rounded-[14px] bg-[#FEFCE8] border border-[#FDE047] px-4 py-3 text-xs text-[#0D0F12] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">
                  Saved Plan Intent: {selectedPlanSummary.plan.name} (
                  {selectedPlanSummary.calc.durationLabel})
                </span>
                {selectedPlanSummary.intro ? (
                  <span className="flex items-center gap-1.5 font-mono tabular-nums">
                    <span className="text-[#525866] line-through">
                      {selectedPlanSummary.intro.formattedRegularMonthly}
                    </span>
                    <span className="font-bold text-[#0D0F12]">
                      {selectedPlanSummary.intro.formattedFirstMonthTotal}
                    </span>
                  </span>
                ) : (
                  <span className="font-mono font-bold tabular-nums">
                    {selectedPlanSummary.calc.formattedTotal}
                  </span>
                )}
              </div>
              {selectedPlanSummary.intro && (
                <p className="font-semibold text-[#065F46]">
                  15% off first month ({selectedPlanSummary.intro.formattedDiscount} off) for eligible new subscribers · {selectedPlanSummary.intro.renewalNote}
                </p>
              )}
              <p className="text-[#525866]">
                Plan intent is saved to your profile without activating paid billing yet. Eligibility is verified server-side at checkout.
              </p>
            </div>
          )}

          {(formError || Object.keys(errors).length > 0) && (
            <div className="mb-4">
              <Alert tone="error" title="Unable to create account">
                {formError || 'Please correct the highlighted fields below to continue.'}
              </Alert>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <Input
              label="Full Name"
              type="text"
              name="fullName"
              autoComplete="name"
              placeholder="Amara Okafor"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              error={errors.fullName}
              disabled={submitting}
              leftAdornment={<User className="w-4 h-4" />}
            />

            <Input
              label="Email Address"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="amara@yourstore.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              disabled={submitting}
              leftAdornment={<Mail className="w-4 h-4" />}
            />

            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              name="password"
              autoComplete="new-password"
              placeholder="Minimum 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              disabled={submitting}
              leftAdornment={<Lock className="w-4 h-4" />}
              rightAdornment={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="text-[#525866] hover:text-[#0D0F12] p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />

            <Input
              label="Confirm Password"
              type={showConfirmPassword ? 'text' : 'password'}
              name="confirmPassword"
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={errors.confirmPassword}
              disabled={submitting}
              leftAdornment={<Lock className="w-4 h-4" />}
              rightAdornment={
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="text-[#525866] hover:text-[#0D0F12] p-1 cursor-pointer"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />

            <div className="space-y-1.5 pt-1">
              <label className="flex items-start gap-2.5 text-xs text-[#525866] cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  disabled={submitting}
                  className="mt-0.5 w-4 h-4 rounded border-[#E5E5E0] text-[#0D0F12] focus:ring-[#FDE047]"
                />
                <span>
                  I agree to the HUSTLE HUB{' '}
                  <Link
                    to="/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#0D0F12] underline underline-offset-2 hover:text-[#525866]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Terms of Service
                  </Link>{' '}
                  and{' '}
                  <Link
                    to="/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#0D0F12] underline underline-offset-2 hover:text-[#525866]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Privacy Policy
                  </Link>
                  , and confirm my store will only offer legitimate digital products and authorised services.
                </span>
              </label>
              {errors.acceptedTerms && (
                <p className="text-xs text-[#DC2626]" role="alert">
                  {errors.acceptedTerms}
                </p>
              )}
            </div>

            <div className="pt-2 space-y-3">
              <Button type="submit" variant="primary" fullWidth size="lg" isLoading={submitting}>
                Create Account &amp; Verify Email
              </Button>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-[#E5E5E0]" />
                <span className="shrink mx-3 text-xs text-[#525866]">or</span>
                <div className="flex-grow border-t border-[#E5E5E0]" />
              </div>

              <Button
                type="button"
                variant="outline"
                fullWidth
                onClick={handleGoogleSignup}
                disabled={submitting}
              >
                Continue with Google
              </Button>
            </div>
          </form>

          <div className="mt-6 pt-5 border-t border-[#E5E5E0] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-[#525866]">
            <span>Already have an account?</span>
            <Link to="/login" className="font-semibold text-[#0D0F12] hover:underline">
              Sign in here
            </Link>
          </div>
        </Card>
      </div>

      <p className="text-center text-xs text-[#525866]">
        Secured with Firebase Authentication. Subscription payments and public publishing remain inactive until activation.
      </p>
    </div>
  );
}
