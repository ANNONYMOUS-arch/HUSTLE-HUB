import { useEffect, useState } from 'react';
import { AdminLayout, AdminSubscriptionsView } from '../components/admin';
import { useAuth } from '../lib/AuthContext';
import { apiRequest } from '../lib/firebase';

export function AdminSubscriptionsPage() {
  const { getIdToken } = useAuth();
  const [adminAuthority, setAdminAuthority] = useState<'admin_marker' | 'bootstrap_email' | 'none'>('none');

  useEffect(() => {
    let active = true;
    const loadAuthority = async () => {
      try {
        const token = await getIdToken();
        if (!token) return;
        const overview = await apiRequest<{
          adminAuthority?: 'admin_marker' | 'bootstrap_email' | 'none';
        }>('/api/v1/admin/overview', { idToken: token });
        if (active) setAdminAuthority(overview.adminAuthority ?? 'none');
      } catch {
        // AdminSubscriptionsView surfaces API errors clearly
      }
    };
    void loadAuthority();
    return () => {
      active = false;
    };
  }, [getIdToken]);

  return (
    <AdminLayout activeSection="subscriptions" adminAuthority={adminAuthority}>
      <AdminSubscriptionsView getIdToken={getIdToken} />
    </AdminLayout>
  );
}
