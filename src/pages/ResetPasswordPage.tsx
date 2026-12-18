import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock } from 'lucide-react';
import { confirmPasswordReset, verifyPasswordResetCode } from 'firebase/auth';
import { Alert, Badge, Button, Card, Input, LoadingState, Logo } from '../design-system';
import { Link, useRouter } from '../lib/RouterContext';
import { auth } from '../lib/firebase';

export function ResetPasswordPage() {
  const { search } = useRouter();
  const oobCode = useMemo(() => new URLSearchParams(search).get('oobCode') ?? '', [search]);

  const [verifyingCode, setVerifyingCode] = useState(Boolean(oobCode));
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(
    oobCode ? null : 'Missing or invalid password reset code. Request a new password reset link.',
  );

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!oobCode) return;
    let cancelled = false;
    setVerifyingCode(true);
    verifyPasswordResetCode(auth, oobCode)
      .then((email) => {
        if (!cancelled) {
          setAccountEmail(email);
          setCodeError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCodeError('This password reset link is invalid or has expired. Please request a new one.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setVerifyingCode(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [oobCode]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);

    if (!password || password.length < 8) {
      setSubmitError('Choose a new password with at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setSubmitError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await confirmPasswordReset(auth, oobCode, password);
      setCompleted(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Could not reset password. Request a new reset link and try again.',
      );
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
          to="/login"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#525866] hover:text-[#0D0F12]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to sign in</span>
        </Link>
      </div>

      <div className="max-w-md w-full mx-auto my-8">
        <Card elevated padding="lg">
          <div className="space-y-2 mb-6">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#0D0F12]">Account Recovery</p>
              <Badge tone="neutral">New Password</Badge>
            </div>
            <h1 className="font-heading text-2xl font-bold text-[#0D0F12]">
              Set a new password
            </h1>
            {accountEmail && (
              <p className="text-sm text-[#525866]">
                Updating credentials for <span className="font-semibold text-[#0D0F12]">{accountEmail}</span>
              </p>
            )}
          </div>

          {verifyingCode ? (
            <LoadingState rows={3} label="Validating password reset link" />
          ) : codeError ? (
            <div className="space-y-4">
              <Alert tone="error" title="Invalid reset link">
                {codeError}
              </Alert>
              <Link
                to="/forgot-password"
                className="inline-flex w-full items-center justify-center rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-5 py-3 text-sm font-semibold transition-colors"
              >
                Request a New Reset Link
              </Link>
            </div>
          ) : completed ? (
            <div className="space-y-4">
              <Alert tone="success" title="Password updated">
                Your password has been updated. You can now sign in with your new credentials.
              </Alert>
              <Link
                to="/login"
                className="inline-flex w-full items-center justify-center rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-5 py-3 text-sm font-semibold transition-colors"
              >
                Sign In Now
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {submitError && (
                <Alert tone="error" title="Unable to update password">
                  {submitError}
                </Alert>
              )}

              <Input
                label="New Password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="new-password"
                placeholder="Minimum 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
                label="Confirm New Password"
                type={showPassword ? 'text' : 'password'}
                name="confirmPassword"
                autoComplete="new-password"
                placeholder="Re-enter your new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={submitting}
                leftAdornment={<Lock className="w-4 h-4" />}
              />

              <Button type="submit" variant="primary" fullWidth size="lg" isLoading={submitting}>
                Save New Password
              </Button>
            </form>
          )}
        </Card>
      </div>

      <p className="text-center text-xs text-[#525866]">
        Secured by Firebase Authentication.
      </p>
    </div>
  );
}
