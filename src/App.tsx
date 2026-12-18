import React from 'react';
import { AuthProvider } from './lib/AuthContext';
import { RouterProvider, useRouter } from './lib/RouterContext';
import { matchAppRoute } from './lib/router';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { DashboardPage } from './pages/DashboardPage';
import { StoreBuilderPage } from './pages/StoreBuilderPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { CustomerOrdersPage } from './pages/CustomerOrdersPage';
import { AdminPage } from './pages/AdminPage';
import { NotFoundPage } from './pages/NotFoundPage';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'An unexpected application error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F8F6] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-[16px] bg-white border border-[#E5E5E0] p-6 space-y-3 text-center">
            <h1 className="font-heading text-xl font-bold text-[#0D0F12]">Something went wrong</h1>
            <p className="text-sm text-[#525866]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center rounded-full bg-[#0D0F12] text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function RouteView() {
  const { pathname } = useRouter();
  const matched = matchAppRoute(pathname);

  if (!matched) {
    return <NotFoundPage />;
  }

  switch (matched.path) {
    case '/':
      return <HomePage />;
    case '/login':
      return <LoginPage />;
    case '/signup':
      return <SignupPage />;
    case '/verify-email':
      return <VerifyEmailPage />;
    case '/forgot-password':
      return <ForgotPasswordPage />;
    case '/reset-password':
      return <ResetPasswordPage />;
    case '/onboarding':
      return (
        <ProtectedRoute>
          <OnboardingPage />
        </ProtectedRoute>
      );
    case '/checkout':
      return (
        <ProtectedRoute>
          <CheckoutPage />
        </ProtectedRoute>
      );
    case '/dashboard':
      return (
        <ProtectedRoute>
          <DashboardPage />
        </ProtectedRoute>
      );
    case '/store-builder':
      return (
        <ProtectedRoute>
          <StoreBuilderPage />
        </ProtectedRoute>
      );
    case '/marketplace':
      return (
        <ProtectedRoute>
          <MarketplacePage />
        </ProtectedRoute>
      );
    case '/orders':
      return (
        <ProtectedRoute>
          <CustomerOrdersPage />
        </ProtectedRoute>
      );
    case '/admin':
      return (
        <ProtectedRoute requireRole="admin">
          <AdminPage />
        </ProtectedRoute>
      );
    default:
      return <NotFoundPage />;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <RouterProvider>
        <AuthProvider>
          <RouteView />
        </AuthProvider>
      </RouterProvider>
    </AppErrorBoundary>
  );
}
