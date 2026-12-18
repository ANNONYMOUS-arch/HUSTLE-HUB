import React from 'react';
import { Button, Card, Logo } from '../design-system';
import { Link, useRouter } from '../lib/RouterContext';

export function NotFoundPage() {
  const { navigate } = useRouter();

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center px-4 py-12">
      <div className="mb-8">
        <Link to="/" aria-label="HUSTLE HUB home">
          <Logo />
        </Link>
      </div>
      <Card elevated padding="lg" className="max-w-md w-full text-center space-y-4">
        <p className="text-xs font-mono font-semibold text-[#667085]">404</p>
        <h1 className="font-heading text-2xl font-bold text-[#101828]">Page not found</h1>
        <p className="text-sm text-[#667085]">
          The requested route does not exist in the Milestone M1 foundation.
        </p>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <Button variant="primary" onClick={() => navigate('/')}>
            Marketing Home
          </Button>
          <Button variant="outline" onClick={() => navigate('/dashboard')}>
            Reseller Dashboard
          </Button>
        </div>
      </Card>
    </div>
  );
}
