import { useEffect, useState } from 'react';
import { AdminLayout, AdminWithdrawalsView } from '../components/admin';
import { useAuth } from '../lib/AuthContext';
import { apiRequest } from '../lib/firebase';

export function AdminWithdrawalsPage() {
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
        // AdminWithdrawalsView surfaces errors directly
      }
    };
    void loadAuthority();
    return () => {
      active = false;
    };
  }, [getIdToken]);

  return (
    <AdminLayout activeSection="withdrawals" adminAuthority={adminAuthority}>
      <AdminWithdrawalsView getIdToken={getIdToken} />
    </AdminLayout>
  );
}
