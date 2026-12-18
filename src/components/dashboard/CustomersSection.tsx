import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { EyeOff, RefreshCw, Search, ShieldCheck, UserCheck, Users } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Input,
  LoadingState,
  Modal,
  PageHeader,
} from '../../design-system';
import { useAuth } from '../../lib/AuthContext';
import { apiRequest } from '../../lib/firebase';
import type { CustomerProfileRecord } from '../../lib/marketing';
import { formatKoboAsNaira } from '../../lib/payments';

interface CustomersResponse {
  privacyNotice: string;
  customers: CustomerProfileRecord[];
}

export function CustomersSection() {
  const { getIdToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<CustomerProfileRecord[]>([]);
  const [privacyNotice, setPrivacyNotice] = useState(
    'Customer records are strictly scoped to your store. Only authorized corrections or privacy anonymization are permitted.',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerProfileRecord | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'info' | 'success' | 'error'; text: string } | null>(
    null,
  );

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      const res = await apiRequest<CustomersResponse>('/api/v1/customers', { idToken: token });
      setCustomers(res.customers);
      if (res.privacyNotice) {
        setPrivacyNotice(res.privacyNotice);
      }
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to load customer directory.',
      });
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.customerName.toLowerCase().includes(q) ||
        c.customerEmail.toLowerCase().includes(q) ||
        c.customerKey.toLowerCase().includes(q),
    );
  }, [customers, searchQuery]);

  const summary = useMemo(() => {
    const totalSpendKobo = customers.reduce((sum, c) => sum + c.totalSpendKobo, 0);
    const totalPaidOrders = customers.reduce((sum, c) => sum + c.paidOrderCount, 0);
    const anonymizedCount = customers.filter((c) => c.status === 'anonymized').length;
    return {
      totalCustomers: customers.length,
      totalPaidOrders,
      totalSpendKobo,
      anonymizedCount,
    };
  }, [customers]);

  const openEditModal = (customer: CustomerProfileRecord) => {
    setSelectedCustomer(customer);
    setEditDisplayName(customer.status === 'anonymized' ? '' : customer.customerName);
    setEditNotes(customer.notes || '');
  };

  const handleSaveCustomer = async (anonymize: boolean) => {
    if (!selectedCustomer) return;
    setBusy(true);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      await apiRequest(`/api/v1/customers/${selectedCustomer.customerKey}`, {
        method: 'PATCH',
        idToken: token,
        body: anonymize
          ? {
              notes: editNotes.trim() || 'Anonymized per customer privacy request.',
              anonymize: true,
            }
          : {
              displayName: editDisplayName.trim() || undefined,
              notes: editNotes.trim(),
              anonymize: false,
            },
      });
      setFeedback({
        tone: anonymize ? 'info' : 'success',
        text: anonymize
          ? `Customer record ${selectedCustomer.customerKey} anonymized.`
          : `Updated customer notes/display name for ${selectedCustomer.customerKey}.`,
      });
      setSelectedCustomer(null);
      await loadCustomers();
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to update customer record.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="M8 Store Customer Directory"
        title="Customers & Spend Analytics"
        description="Track buyers derived from your store orders. Failed and refunded orders are strictly excluded from verified customer spend totals."
        action={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => void loadCustomers()}
          >
            Refresh
          </Button>
        }
      />

      <Alert tone="info" title="Store Privacy & Isolation Notice:">
        {privacyNotice}
      </Alert>

      {feedback && (
        <Alert tone={feedback.tone} title="Customer Directory Update">
          {feedback.text}
        </Alert>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#525866]">Store Customers</span>
            <Users className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
            {summary.totalCustomers}
          </p>
          <p className="mt-1 text-xs text-[#525866]">Isolated to your store</p>
        </Card>

        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#525866]">Verified Paid Orders</span>
            <UserCheck className="w-4 h-4 text-[#065F46]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
            {summary.totalPaidOrders}
          </p>
          <p className="mt-1 text-xs text-[#525866]">Excludes failed &amp; refunded</p>
        </Card>

        <Card tone="dark" padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#D1D5DB]">Net Customer Spend</span>
            <ShieldCheck className="w-4 h-4 text-[#FDE047]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-heading text-2xl font-extrabold text-[#FDE047] tabular-nums">
            {formatKoboAsNaira(summary.totalSpendKobo)}
          </p>
          <p className="mt-1 text-xs text-[#D1D5DB]">Derived from paid store orders</p>
        </Card>

        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#525866]">Anonymized Profiles</span>
            <EyeOff className="w-4 h-4 text-[#525866]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
            {summary.anonymizedCount}
          </p>
          <p className="mt-1 text-xs text-[#525866]">Privacy-redacted records</p>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Store Customer List"
          description="Manage reseller support notes or handle customer privacy anonymization requests."
        />
        <CardBody className="space-y-4">
          <div className="max-w-sm">
            <Input
              label=""
              placeholder="Search customer name, email, or key..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftAdornment={<Search className="w-3.5 h-3.5" />}
            />
          </div>

          {loading ? (
            <LoadingState rows={3} label="Loading store customers..." />
          ) : filteredCustomers.length === 0 ? (
            <EmptyState
              icon={<Users className="w-5 h-5" />}
              title="No store customers recorded yet"
              description="Once buyers place sandbox orders from your store, their non-refunded spend totals and history appear automatically here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E5E0] text-xs font-medium text-[#525866]">
                    <th className="py-2.5 pr-4">Customer</th>
                    <th className="py-2.5 pr-4">First Order</th>
                    <th className="py-2.5 pr-4 text-right">Paid / Total Orders</th>
                    <th className="py-2.5 pr-4 text-right">Verified Spend</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0] text-sm">
                  {filteredCustomers.map((c) => (
                    <tr key={c.customerKey} className="hover:bg-[#F8F8F6]">
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-[#0D0F12]">{c.customerName}</p>
                        <p className="text-xs text-[#525866]">{c.customerEmail}</p>
                        {c.notes && (
                          <p className="text-[11px] text-[#525866] mt-0.5 italic">Note: {c.notes}</p>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-xs text-[#525866] whitespace-nowrap">
                        {new Date(c.registrationDate).toLocaleDateString('en-NG')}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-[#0D0F12]">
                        {c.paidOrderCount} / {c.orderCount}
                        {c.refundedOrderCount > 0 && (
                          <span className="block text-[11px] text-[#525866]">
                            ({c.refundedOrderCount} refunded)
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono font-semibold tabular-nums text-[#0D0F12]">
                        {formatKoboAsNaira(c.totalSpendKobo)}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge tone={c.status === 'anonymized' ? 'neutral' : 'emerald'}>
                          {c.status}
                        </Badge>
                      </td>
                      <td className="py-3 text-right">
                        <Button size="sm" variant="outline" onClick={() => openEditModal(c)}>
                          Manage
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>

      <Modal
        isOpen={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        title={selectedCustomer ? `Customer: ${selectedCustomer.customerName}` : 'Manage Customer'}
        description={selectedCustomer ? `Key: ${selectedCustomer.customerKey}` : ''}
        footer={
          <Button variant="ghost" size="sm" onClick={() => setSelectedCustomer(null)}>
            Close
          </Button>
        }
      >
        {selectedCustomer && (
          <div className="space-y-4">
            <Input
              label="Authorized Display Name Correction"
              value={editDisplayName}
              onChange={(e) => setEditDisplayName(e.target.value)}
              disabled={selectedCustomer.status === 'anonymized'}
              placeholder="Customer display name"
            />
            <Input
              label="Reseller CRM Note"
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder="Optional preference or support note..."
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <Button
                size="sm"
                variant="primary"
                isLoading={busy}
                disabled={selectedCustomer.status === 'anonymized'}
                onClick={() => void handleSaveCustomer(false)}
              >
                Save Customer Notes
              </Button>
              {selectedCustomer.status !== 'anonymized' && (
                <Button
                  size="sm"
                  variant="outline"
                  isLoading={busy}
                  leftIcon={<EyeOff className="w-3.5 h-3.5" />}
                  onClick={() => void handleSaveCustomer(true)}
                >
                  Privacy Anonymize
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
