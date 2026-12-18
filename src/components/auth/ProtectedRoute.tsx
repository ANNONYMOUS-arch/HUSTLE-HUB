import React, { useEffect } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Button, Card, LoadingState, Logo } from '../../design-system';
import { useAuth } from '../../lib/AuthContext';
import { Link, useRouter } from '../../lib/RouterContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireVerified?: boolean;
  requireRole?: 'reseller' | 'admin';
}

export function ProtectedRoute({
  children,
  requireVerified = true,
  requireRole,
}: ProtectedRouteProps) {
  const { authReady, firebaseUser, isAdminUser } = useAuth();
  const { pathname, search, navigate } = useRouter();

  useEffect(() => {
    if (!authReady) return;
    if (!firebaseUser) {
      navigate(`/login?next=${encodeURIComponent(`${pathname}${search}`)}`, { replace: true });
      return;
    }
    if (requireVerified && !firebaseUser.emailVerified) {
      navigate('/verify-email', { replace: true });
    }
  }, [authReady, firebaseUser, requireVerified, pathname, search, navigate]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8F8F6] flex flex-col items-center justify-center p-6">
        <div className="mb-6">
          <Logo />
        </div>
        <div className="w-full max-w-md">
          <LoadingState rows={4} label="Checking workspace session" />
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return null;
  }

  if (requireVerified && !firebaseUser.emailVerified) {
    return null;
  }

  if (requireRole === 'admin' && !isAdminUser) {
    return (
      <div className="min-h-screen bg-[#F8F8F6] flex flex-col items-center justify-center px-4 py-12">
        <div className="mb-6">
          <Link to="/" aria-label="HUSTLE HUB home">
            <Logo />
          </Link>
        </div>
        <Card elevated padding="lg" className="max-w-md w-full text-center space-y-4">
          <div className="w-11 h-11 rounded-full bg-[#FEF2F2] text-[#DC2626] mx-auto flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" aria-hidden="true" />
          </div>
          <h1 className="font-heading text-xl font-bold text-[#0D0F12]">Administrator access required</h1>
          <p className="text-sm text-[#525866]">
            Your account is signed in as a reseller and does not have Super Admin permissions.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Button variant="primary" onClick={() => navigate('/dashboard')}>
              Go to Reseller Dashboard
            </Button>
            <Button variant="outline" onClick={() => navigate('/onboarding')}>
              Open Store Setup Wizard
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
