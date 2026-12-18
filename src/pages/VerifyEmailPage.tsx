import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, LogOut, MailCheck, RefreshCw } from 'lucide-react';
import { sendEmailVerification } from 'firebase/auth';
import { Alert, Badge, Button, Card, LoadingState, Logo } from '../design-system';
import { Link, useRouter } from '../lib/RouterContext';
import { useAuth } from '../lib/AuthContext';
import { ApiClientError, apiRequest } from '../lib/firebase';

export function VerifyEmailPage() {
  const { navigate } = useRouter();
  const { authReady, firebaseUser, userProfile, refreshSession, signOutUser } = useAuth();
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady) return;
    if (!firebaseUser) {
      navigate('/login', { replace: true });
      return;
    }
    if (firebaseUser.emailVerified) {
      if (userProfile?.onboardingCompleted) {
        navigate('/dashboard', { replace: true });
      } else {
        navigate('/onboarding', { replace: true });
      }
    }
  }, [authReady, firebaseUser, userProfile?.onboardingCompleted, navigate]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const handleCheckVerification = async () => {
    if (!firebaseUser) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setChecking(true);

    try {
      const session = await refreshSession(true);
      if (!session.user?.emailVerified) {
        setErrorMessage(
          'Your email is not marked as verified yet. Open the verification link in your inbox, then click this button again.',
        );
        return;
      }

      const freshToken = await session.user.getIdToken(true);
      await apiRequest('/api/v1/auth/sync-verification', {
        method: 'POST',
        idToken: freshToken,
      });

      const updated = await refreshSession(true);
      navigate(updated.profile?.onboardingCompleted ? '/dashboard' : '/onboarding');
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError || err instanceof Error
          ? err.message
          : 'Could not confirm verification status. Please try again.',
      );
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    if (!firebaseUser || cooldownSeconds > 0) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setResending(true);

    try {
      try {
        await sendEmailVerification(firebaseUser, {
          url: `${window.location.origin}/verify-email`,
        });
      } catch {
        await sendEmailVerification(firebaseUser);
      }
      setCooldownSeconds(60);
      setStatusMessage(
        `A fresh verification email has been sent to ${firebaseUser.email}. Check your inbox and spam folder.`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to resend verification email right now.',
      );
    } finally {
      setResending(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    navigate('/login');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8F8F6] flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <LoadingState rows={4} label="Checking verification status" />
        </div>
      </div>
    );
  }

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

      <div className="max-w-lg w-full mx-auto my-8">
        <Card elevated padding="lg">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="w-11 h-11 rounded-[12px] bg-[#FEF08A] text-[#0D0F12] flex items-center justify-center">
              <MailCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <Badge tone="yellow">Step Before Store Setup</Badge>
          </div>

          <h1 className="font-heading text-2xl font-bold text-[#0D0F12]">
            Verify your email address
          </h1>
          <p className="mt-2 text-sm text-[#525866] leading-relaxed">
            We sent a verification link to{' '}
            <span className="font-semibold text-[#0D0F12]">
              {firebaseUser?.email ?? 'your email address'}
            </span>
            . Verify your inbox to unlock the 7-step Store Setup Wizard.
          </p>

          {statusMessage && (
            <div className="mt-4">
              <Alert tone="success" title="Verification email sent">
                {statusMessage}
              </Alert>
            </div>
          )}

          {errorMessage && (
            <div className="mt-4">
              <Alert tone="warning" title="Verification pending">
                {errorMessage}
              </Alert>
            </div>
          )}

          <div className="mt-6 space-y-3">
            <Button
              type="button"
              variant="primary"
              fullWidth
              size="lg"
              isLoading={checking}
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
              onClick={handleCheckVerification}
            >
              I&apos;ve Verified My Email — Continue
            </Button>

            <Button
              type="button"
              variant="outline"
              fullWidth
              isLoading={resending}
              disabled={cooldownSeconds > 0}
              leftIcon={<RefreshCw className="w-4 h-4" />}
              onClick={handleResend}
            >
              {cooldownSeconds > 0
                ? `Resend Verification Email (${cooldownSeconds}s)`
                : 'Resend Verification Email'}
            </Button>
          </div>

          <div className="mt-6 pt-5 border-t border-[#E5E5E0] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#525866]">
              Used the wrong email address?
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D0F12] hover:underline cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out &amp; switch account</span>
            </button>
          </div>
        </Card>
      </div>

      <p className="text-center text-xs text-[#525866]">
        Email verification is enforced both on the client and on all Store Setup API endpoints.
      </p>
    </div>
  );
}
