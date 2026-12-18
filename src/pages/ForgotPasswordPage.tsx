import React, { useState } from 'react';
import { ArrowLeft, Mail } from 'lucide-react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { Alert, Badge, Button, Card, Input, Logo } from '../design-system';
import { Link } from '../lib/RouterContext';
import { auth } from '../lib/firebase';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setServerError(null);
    const trimmed = email.trim();

    if (!trimmed) {
      setFieldError('Email address is required.');
      return;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      setFieldError('Enter a valid email address.');
      return;
    }

    setFieldError(undefined);
    setSubmitting(true);
    try {
      try {
        await sendPasswordResetEmail(auth, trimmed, {
          url: `${window.location.origin}/login`,
        });
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code: unknown }).code)
            : '';
        // Do not enumerate whether email exists (`auth/user-not-found` stays generic success)
        if (code === 'auth/unauthorized-continue-uri' || code === 'auth/invalid-continue-uri') {
          await sendPasswordResetEmail(auth, trimmed);
        } else if (code !== 'auth/user-not-found') {
          throw err;
        }
      }
      setSubmitted(true);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/too-many-requests') {
        setServerError('Too many reset requests. Please wait a few minutes and try again.');
      } else if (code === 'auth/network-request-failed') {
        setServerError('Network error while sending reset email. Check your connection and retry.');
      } else {
        setServerError('Unable to process password reset right now. Please try again.');
      }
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
              <Badge tone="neutral">Password Reset</Badge>
            </div>
            <h1 className="font-heading text-2xl font-bold text-[#0D0F12]">
              Reset your password
            </h1>
            <p className="text-sm text-[#525866]">
              Enter the email address for your HUSTLE HUB account and we will send password recovery instructions.
            </p>
          </div>

          {submitted ? (
            <div className="space-y-4">
              <Alert tone="success" title="Check your inbox">
                If an account matches <span className="font-semibold">{email.trim()}</span>, a password reset link has been sent. Follow the link in your email to choose a new password.
              </Alert>
              <Link
                to="/login"
                className="inline-flex w-full items-center justify-center rounded-full bg-[#0D0F12] text-white hover:bg-[#232730] px-5 py-3 text-sm font-semibold transition-colors"
              >
                Return to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {serverError && (
                <Alert tone="error" title="Reset unavailable">
                  {serverError}
                </Alert>
              )}

              <Input
                label="Email Address"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="founder@yourstore.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={fieldError}
                disabled={submitting}
                leftAdornment={<Mail className="w-4 h-4" />}
              />

              <Button type="submit" variant="primary" fullWidth size="lg" isLoading={submitting}>
                Send Reset Link
              </Button>
            </form>
          )}
        </Card>
      </div>

      <p className="text-center text-xs text-[#525866]">
        Password recovery links expire automatically for account security.
      </p>
    </div>
  );
}
