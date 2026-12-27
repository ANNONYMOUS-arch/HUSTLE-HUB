import React, { Suspense, lazy } from 'react';
import { AuthProvider } from './lib/AuthContext';
import { RouterProvider, useRouter } from './lib/RouterContext';
import { matchAppRoute } from './lib/router';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { HomePage } from './pages/HomePage';

const PricingPage = lazy(() =>
  import('./pages/PricingPage').then((m) => ({ default: m.PricingPage })),
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })),
);
const HelpPage = lazy(() =>
  import('./pages/HelpPage').then((m) => ({ default: m.HelpPage })),
);
const TermsPage = lazy(() =>
  import('./pages/TermsPage').then((m) => ({ default: m.TermsPage })),
);
const PrivacyPage = lazy(() =>
  import('./pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage })),
);
const RefundPolicyPage = lazy(() =>
  import('./pages/RefundPolicyPage').then((m) => ({ default: m.RefundPolicyPage })),
);
const AcceptableUsePage = lazy(() =>
  import('./pages/AcceptableUsePage').then((m) => ({ default: m.AcceptableUsePage })),
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })),
);
const VirtualNumbersPage = lazy(() =>
  import('./pages/VirtualNumbersPage').then((m) => ({ default: m.VirtualNumbersPage })),
);
const AirtimeDataPage = lazy(() =>
  import('./pages/AirtimeDataPage').then((m) => ({ default: m.AirtimeDataPage })),
);
const GiftCardsPage = lazy(() =>
  import('./pages/GiftCardsPage').then((m) => ({ default: m.GiftCardsPage })),
);
const GamingPage = lazy(() =>
  import('./pages/GamingPage').then((m) => ({ default: m.GamingPage })),
);
const UsaEsimPage = lazy(() =>
  import('./pages/UsaEsimPage').then((m) => ({ default: m.UsaEsimPage })),
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const SignupPage = lazy(() =>
  import('./pages/SignupPage').then((m) => ({ default: m.SignupPage })),
);
const VerifyEmailPage = lazy(() =>
  import('./pages/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
);
const ResetPasswordPage = lazy(() =>
  import('./pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
);
const OnboardingPage = lazy(() =>
  import('./pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage })),
);
const CheckoutPage = lazy(() =>
  import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })),
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const StoreBuilderPage = lazy(() =>
  import('./pages/StoreBuilderPage').then((m) => ({ default: m.StoreBuilderPage })),
);
const MarketplacePage = lazy(() =>
  import('./pages/MarketplacePage').then((m) => ({ default: m.MarketplacePage })),
);
const CustomerOrdersPage = lazy(() =>
  import('./pages/CustomerOrdersPage').then((m) => ({ default: m.CustomerOrdersPage })),
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })),
);
const AdminUsersPage = lazy(() =>
  import('./pages/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage })),
);
const AdminSubscriptionsPage = lazy(() =>
  import('./pages/AdminSubscriptionsPage').then((m) => ({ default: m.AdminSubscriptionsPage })),
);
const AdminSuppliersPage = lazy(() =>
  import('./pages/AdminSuppliersPage').then((m) => ({ default: m.AdminSuppliersPage })),
);
const AdminProductsPage = lazy(() =>
  import('./pages/AdminProductsPage').then((m) => ({ default: m.AdminProductsPage })),
);
const AdminFinancePage = lazy(() =>
  import('./pages/AdminFinancePage').then((m) => ({ default: m.AdminFinancePage })),
);
const AdminTransactionsPage = lazy(() =>
  import('./pages/AdminTransactionsPage').then((m) => ({ default: m.AdminTransactionsPage })),
);
const AdminWalletsPage = lazy(() =>
  import('./pages/AdminWalletsPage').then((m) => ({ default: m.AdminWalletsPage })),
);
const AdminWithdrawalsPage = lazy(() =>
  import('./pages/AdminWithdrawalsPage').then((m) => ({ default: m.AdminWithdrawalsPage })),
);
const AdminSupportPage = lazy(() =>
  import('./pages/AdminSupportPage').then((m) => ({ default: m.AdminSupportPage })),
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);

function RouteLoadingFallback() {
  return (
    <div
      className="min-h-screen bg-[#F8F8F6] flex items-center justify-center p-6"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3 text-sm font-medium text-[#525866]">
        <span className="h-4 w-4 rounded-full border-2 border-[#0D0F12]/20 border-t-[#0D0F12] animate-spin" />
        <span>Loading page...</span>
      </div>
    </div>
  );
}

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
    return (
      <Suspense fallback={<RouteLoadingFallback />}>
        <NotFoundPage />
      </Suspense>
    );
  }

  if (matched.path === '/') {
    return <HomePage />;
  }

  let content: React.ReactNode;
  switch (matched.path) {
    case '/pricing':
      content = <PricingPage />;
      break;
    case '/about':
      content = <AboutPage />;
      break;
    case '/help':
      content = <HelpPage />;
      break;
    case '/terms':
      content = <TermsPage />;
      break;
    case '/privacy':
      content = <PrivacyPage />;
      break;
    case '/refund-policy':
      content = <RefundPolicyPage />;
      break;
    case '/acceptable-use':
      content = <AcceptableUsePage />;
      break;
    case '/contact':
      content = <ContactPage />;
      break;
    case '/virtual-numbers':
      content = <VirtualNumbersPage />;
      break;
    case '/airtime-data':
      content = <AirtimeDataPage />;
      break;
    case '/gift-cards':
      content = <GiftCardsPage />;
      break;
    case '/gaming':
      content = <GamingPage />;
      break;
    case '/usa-esim':
      content = <UsaEsimPage />;
      break;
    case '/login':
      content = <LoginPage />;
      break;
    case '/signup':
      content = <SignupPage />;
      break;
    case '/verify-email':
      content = <VerifyEmailPage />;
      break;
    case '/forgot-password':
      content = <ForgotPasswordPage />;
      break;
    case '/reset-password':
      content = <ResetPasswordPage />;
      break;
    case '/onboarding':
      content = (
        <ProtectedRoute>
          <OnboardingPage />
        </ProtectedRoute>
      );
      break;
    case '/checkout':
      content = (
        <ProtectedRoute>
          <CheckoutPage />
        </ProtectedRoute>
      );
      break;
    case '/dashboard':
      content = (
        <ProtectedRoute>
          <DashboardPage />
        </ProtectedRoute>
      );
      break;
    case '/store-builder':
      content = (
        <ProtectedRoute>
          <StoreBuilderPage />
        </ProtectedRoute>
      );
      break;
    case '/marketplace':
      content = (
        <ProtectedRoute>
          <MarketplacePage />
        </ProtectedRoute>
      );
      break;
    case '/orders':
      content = (
        <ProtectedRoute>
          <CustomerOrdersPage />
        </ProtectedRoute>
      );
      break;
    case '/admin':
      content = (
        <ProtectedRoute requireRole="admin">
          <AdminPage />
        </ProtectedRoute>
      );
      break;
    case '/admin/users':
      content = (
        <ProtectedRoute requireRole="admin">
          <AdminUsersPage />
        </ProtectedRoute>
      );
      break;
    case '/admin/subscriptions':
      content = (
        <ProtectedRoute requireRole="admin">
          <AdminSubscriptionsPage />
        </ProtectedRoute>
      );
      break;
    case '/admin/suppliers':
      content = (
        <ProtectedRoute requireRole="admin">
          <AdminSuppliersPage />
        </ProtectedRoute>
      );
      break;
    case '/admin/products':
      content = (
        <ProtectedRoute requireRole="admin">
          <AdminProductsPage />
        </ProtectedRoute>
      );
      break;
    case '/admin/finance':
      content = (
        <ProtectedRoute requireRole="admin">
          <AdminFinancePage />
        </ProtectedRoute>
      );
      break;
    case '/admin/transactions':
      content = (
        <ProtectedRoute requireRole="admin">
          <AdminTransactionsPage />
        </ProtectedRoute>
      );
      break;
    case '/admin/wallets':
      content = (
        <ProtectedRoute requireRole="admin">
          <AdminWalletsPage />
        </ProtectedRoute>
      );
      break;
    case '/admin/withdrawals':
      content = (
        <ProtectedRoute requireRole="admin">
          <AdminWithdrawalsPage />
        </ProtectedRoute>
      );
      break;
    case '/admin/support':
      content = (
        <ProtectedRoute requireRole="admin">
          <AdminSupportPage />
        </ProtectedRoute>
      );
      break;
    default:
      content = <NotFoundPage />;
      break;
  }

  return <Suspense fallback={<RouteLoadingFallback />}>{content}</Suspense>;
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
