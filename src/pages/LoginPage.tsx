import React, { useMemo, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import { Alert, Badge, Button, Card, Input, Logo } from '../design-system';
import { Link, useRouter } from '../lib/RouterContext';
import { useAuth } from '../lib/AuthContext';
import { auth, googleProvider } from '../lib/firebase';
import { validateLoginForm } from '../lib/validation';

function mapFirebaseLoginError(err: unknown): string {
  const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Invalid email address or password. Check your details or reset your password.';
    case 'auth/too-many-requests':
      return 'Too many failed sign-in attempts. Wait a moment or reset your password.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not enabled in Firebase Authentication yet. Enable it in Firebase Console or sign in with Google.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/network-request-failed':
      return 'Network error while signing in. Check your connection and try again.';
    default:
      return err instanceof Error ? err.message : 'Unable to sign in right now.';
  }
}

export function LoginPage() {
  const { navigate, search } = useRouter();
  const { refreshSession } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const nextPath = useMemo(() => {
    const params = new URLSearchParams(search);
    const rawNext = params.get('next');
    if (rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//')) {
      return rawNext;
    }
    return null;
  }, [search]);

  const routeAfterAuth = (session: Awaited<ReturnType<typeof refreshSession>>) => {
    if (!session.user?.emailVerified) {
      navigate('/verify-email');
      return;
    }
    if (nextPath && nextPath !== '/login' && nextPath !== '/signup') {
      navigate(nextPath);
      return;
    }
    if (session.profile?.role === 'admin' && !session.profile.onboardingCompleted) {
      navigate('/admin');
      return;
    }
    if (session.profile?.onboardingCompleted) {
      navigate('/dashboard');
      return;
    }
    navigate('/onboarding');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const result = validateLoginForm({ email, password });
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      const session = await refreshSession(true);
      routeAfterAuth(session);
    } catch (err) {
      setFormError(mapFirebaseLoginError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setErrors({});
    setSubmitting(true);
    try {
      await signInWithPopup(auth, googleProvider);
      const session = await refreshSession(true);
      routeAfterAuth(session);
    } catch (err) {
      setFormError(mapFirebaseLoginError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F8F6] flex flex-col justify-between px-4 py-8 sm:px-6">
      <div className="max-w-md w-full mx-auto flex items-center justify-between">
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

      <div className="max-w-md w-full mx-auto my-8">
        <Card elevated padding="lg">
          <div className="space-y-2 mb-6">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#0D0F12]">Your Hustle. Your Business.</p>
              <Badge tone="yellow">Firebase Auth</Badge>
            </div>
            <h1 className="font-heading text-2xl font-bold text-[#0D0F12]">Sign in to your workspace</h1>
            <p className="text-sm text-[#525866]">
              Resume your Store Setup Wizard draft, preview your storefront, or open your reseller dashboard.
            </p>
          </div>

          {(formError || Object.keys(errors).length > 0) && (
            <div className="mb-4">
              <Alert tone="error" title="Unable to sign in">
                {formError || 'Check your email address and password below.'}
              </Alert>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="founder@yourstore.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              disabled={submitting}
              leftAdornment={<Mail className="w-4 h-4" />}
            />

            <div className="space-y-1">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                placeholder="Enter your password"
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
              <div className="flex justify-end">
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-[#525866] hover:text-[#0D0F12] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            <div className="pt-2 space-y-3">
              <Button type="submit" variant="primary" fullWidth size="lg" isLoading={submitting}>
                Sign In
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
                onClick={handleGoogleSignIn}
                disabled={submitting}
              >
                Continue with Google
              </Button>
            </div>
          </form>

          <div className="mt-6 pt-5 border-t border-[#E5E5E0] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-[#525866]">
            <span>New to HUSTLE HUB?</span>
            <Link to="/signup" className="font-semibold text-[#0D0F12] hover:underline">
              Create an account
            </Link>
          </div>
        </Card>
      </div>

      <p className="text-center text-xs text-[#525866]">
        Protected with Firebase Authentication and server-verified sessions.
      </p>
    </div>
  );
}
