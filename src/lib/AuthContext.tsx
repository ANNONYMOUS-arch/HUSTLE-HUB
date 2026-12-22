import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { apiRequest, auth } from './firebase';
import type { BillingPeriod, PlanId } from '../data/pricing';
import type { SubscriptionEntitlements, SubscriptionRecord } from './payments';
import { createInitialStoreDraft, type StoreDraftState } from './storeWizard';

export interface UserProfile {
  uid: string;
  email: string;
  fullName: string;
  role: 'reseller' | 'supplier' | 'admin';
  emailVerified: boolean;
  onboardingCompleted: boolean;
  onboardingStep: 'verify-email' | 'store-wizard' | 'completed';
  intendedPlanId?: PlanId;
  intendedBillingPeriod?: BillingPeriod;
  activeSubscriptionStatus: 'none' | 'pending_payment';
}

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  storeDraft: StoreDraftState | null;
  subscription: SubscriptionRecord | null;
  subscriptionEntitlements: SubscriptionEntitlements | null;
  setStoreDraft: React.Dispatch<React.SetStateAction<StoreDraftState | null>>;
  refreshSession: (forceTokenRefresh?: boolean) => Promise<{
    user: User | null;
    profile: UserProfile | null;
    draft: StoreDraftState | null;
  }>;
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
  signOutUser: () => Promise<void>;
  isAdminUser: boolean;
  adminAuthority: 'admin_marker' | 'bootstrap_email' | 'none';
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [storeDraft, setStoreDraft] = useState<StoreDraftState | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionRecord | null>(null);
  const [subscriptionEntitlements, setSubscriptionEntitlements] =
    useState<SubscriptionEntitlements | null>(null);
  const [serverIsAdmin, setServerIsAdmin] = useState(false);
  const [adminAuthority, setAdminAuthority] = useState<'admin_marker' | 'bootstrap_email' | 'none'>('none');

  const hydrateUserSession = useCallback(
    async (user: User | null, forceRefresh = false) => {
      if (!user) {
        setFirebaseUser(null);
        setUserProfile(null);
        setStoreDraft(null);
        setSubscription(null);
        setSubscriptionEntitlements(null);
        setServerIsAdmin(false);
        setAdminAuthority('none');
        setAuthReady(true);
        return { user: null, profile: null, draft: null };
      }

      if (forceRefresh) {
        await user.reload();
      }
      const activeUser = auth.currentUser ?? user;
      setFirebaseUser(activeUser);

      try {
        const token = await activeUser.getIdToken(forceRefresh);
        const meRes = await apiRequest<{
          uid: string;
          email: string;
          emailVerified: boolean;
          profile: UserProfile | null;
          isAdmin?: boolean;
          adminAuthority?: 'admin_marker' | 'bootstrap_email' | 'none';
        }>('/api/v1/auth/me', { idToken: token });

        setServerIsAdmin(meRes.isAdmin === true);
        setAdminAuthority(meRes.adminAuthority ?? 'none');

        let resolvedProfile = meRes.profile;
        if (!resolvedProfile && activeUser.emailVerified) {
          const synced = await apiRequest<{ profile: UserProfile }>('/api/v1/auth/sync-verification', {
            method: 'POST',
            idToken: token,
          });
          resolvedProfile = synced.profile;
        }
        setUserProfile(resolvedProfile);

        let resolvedDraft: StoreDraftState | null = null;
        if (activeUser.emailVerified) {
          const [draftRes, subRes] = await Promise.all([
            apiRequest<{ storeDraft: StoreDraftState | null }>('/api/v1/stores/my-draft', {
              idToken: token,
            }),
            apiRequest<{
              subscription: SubscriptionRecord | null;
              entitlements: SubscriptionEntitlements;
            }>('/api/v1/subscriptions/me', { idToken: token }).catch(() => null),
          ]);
          resolvedDraft =
            draftRes.storeDraft ??
            createInitialStoreDraft({
              uid: activeUser.uid,
              email: activeUser.email,
              fullName: resolvedProfile?.fullName ?? activeUser.displayName,
              intendedPlanId: resolvedProfile?.intendedPlanId ?? 'starter',
              intendedBillingPeriod: resolvedProfile?.intendedBillingPeriod ?? 'monthly',
            });
          if (subRes) {
            setSubscription(subRes.subscription);
            setSubscriptionEntitlements(subRes.entitlements);
          }
        }
        setStoreDraft(resolvedDraft);
        setAuthReady(true);
        return { user: activeUser, profile: resolvedProfile, draft: resolvedDraft };
      } catch (err) {
        console.error('Failed to hydrate user session:', err);
        setAuthReady(true);
        return { user: activeUser, profile: null, draft: null };
      }
    },
    [],
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      void hydrateUserSession(user, false);
    });
    return () => unsubscribe();
  }, [hydrateUserSession]);

  const refreshSession = useCallback(
    async (forceTokenRefresh = false) => {
      return hydrateUserSession(auth.currentUser, forceTokenRefresh);
    },
    [hydrateUserSession],
  );

  const getIdToken = useCallback(async (forceRefresh = false) => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken(forceRefresh);
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setFirebaseUser(null);
    setUserProfile(null);
    setStoreDraft(null);
    setSubscription(null);
    setSubscriptionEntitlements(null);
    setServerIsAdmin(false);
    setAdminAuthority('none');
  }, []);

  const isAdminUser = Boolean(firebaseUser?.emailVerified && serverIsAdmin);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        userProfile,
        storeDraft,
        subscription,
        subscriptionEntitlements,
        setStoreDraft,
        refreshSession,
        getIdToken,
        signOutUser,
        isAdminUser,
        adminAuthority,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
