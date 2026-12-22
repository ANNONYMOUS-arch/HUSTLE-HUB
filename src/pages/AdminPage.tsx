import React, { useCallback, useEffect, useState } from 'react';
import { Ban, Check, ClipboardList, RefreshCw, RotateCcw, ShieldCheck, Store, Users, XCircle } from 'lucide-react';
import { Alert, Badge, Button, Card, CardBody, CardHeader, Modal, PageHeader } from '../design-system';
import { DashboardShell } from '../components/layout/DashboardShell';
import { useAuth } from '../lib/AuthContext';
import type { PublicCatalogProduct, SupplierProfile } from '../lib/catalog';
import { apiRequest } from '../lib/firebase';
import type { ReferralRecord } from '../lib/marketing';
import type { RefundRecord } from '../lib/orders';
import { formatKoboAsNaira } from '../lib/payments';
import { useRouter } from '../lib/RouterContext';
import type { WithdrawalRecord } from '../lib/withdrawals';

interface AuditLogEntry {
  logId: string;
  actorUid: string;
  action: string;
  resourceType: string;
  resourceId: string;
  summary: string;
  createdAt?: string;
}

export function AdminPage() {
  const { navigate } = useRouter();
  const { getIdToken } = useAuth();
  const [serverVerifiedAdmin, setServerVerifiedAdmin] = useState(false);
  const [adminAuthority, setAdminAuthority] = useState<'admin_marker' | 'bootstrap_email' | 'none'>('none');
  const [suppliers, setSuppliers] = useState<SupplierProfile[]>([]);
  const [products, setProducts] = useState<PublicCatalogProduct[]>([]);
  const [refunds, setRefunds] = useState<RefundRecord[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loadingModeration, setLoadingModeration] = useState(true);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // M11 Phase 1 Supplier Suspension dialog state
  const [suspendTarget, setSuspendTarget] = useState<SupplierProfile | null>(null);
  const [suspendReason, setSuspendReason] = useState('');

  // Admin M6 Manual Adjustment inputs
  const [adjResellerId, setAdjResellerId] = useState('');
  const [adjDirection, setAdjDirection] = useState<'credit' | 'debit'>('credit');
  const [adjAmountNaira, setAdjAmountNaira] = useState('1000');
  const [adjReason, setAdjReason] = useState('');

  const loadAdminWorkspace = useCallback(async () => {
    setLoadingModeration(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const overview = await apiRequest<{
        status: string;
        adminAuthority?: 'admin_marker' | 'bootstrap_email' | 'none';
      }>('/api/v1/admin/overview', { idToken: token });
      setServerVerifiedAdmin(true);
      setAdminAuthority(overview.adminAuthority ?? 'none');

      const [modRes, refRes, wdRes, m8RefRes] = await Promise.all([
        apiRequest<{
          suppliers: SupplierProfile[];
          products: PublicCatalogProduct[];
        }>('/api/v1/admin/catalog-moderation', { idToken: token }),
        apiRequest<{
          refunds: RefundRecord[];
          auditLogs: AuditLogEntry[];
        }>('/api/v1/admin/refunds', { idToken: token }),
        apiRequest<{
          withdrawals: WithdrawalRecord[];
        }>('/api/v1/admin/withdrawals', { idToken: token }),
        apiRequest<{
          referrals: ReferralRecord[];
        }>('/api/v1/admin/referrals', { idToken: token }),
      ]);
      setSuppliers(modRes.suppliers);
      setProducts(modRes.products);
      setRefunds(refRes.refunds);
      setAuditLogs(refRes.auditLogs);
      setWithdrawals(wdRes.withdrawals);
      setReferrals(m8RefRes.referrals);
    } catch {
      setServerVerifiedAdmin(false);
    } finally {
      setLoadingModeration(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadAdminWorkspace();
  }, [loadAdminWorkspace]);

  const handleReviewSupplier = async (
    supplierId: string,
    decision: 'approved' | 'rejected' | 'suspended',
    reviewNotes?: string,
  ) => {
    setActionBusyId(supplierId);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await apiRequest<{
        deactivatedProductCount?: number;
      }>(`/api/v1/admin/suppliers/${supplierId}/review`, {
        method: 'POST',
        idToken: token,
        body: {
          decision,
          reviewNotes: reviewNotes?.trim() || `Admin set supplier to ${decision}`,
        },
      });
      if (decision === 'suspended') {
        const pausedCount = res.deactivatedProductCount ?? 0;
        setFeedback(
          `Supplier ${supplierId} suspended. Paused ${pausedCount} active listing(s). Historical orders remain unchanged.`,
        );
        setSuspendTarget(null);
        setSuspendReason('');
      } else {
        setFeedback(`Supplier ${supplierId} marked as ${decision}.`);
      }
      await loadAdminWorkspace();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to review supplier.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleReviewProduct = async (
    productId: string,
    decision: 'active' | 'rejected',
  ) => {
    setActionBusyId(productId);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest(`/api/v1/admin/products/${productId}/review`, {
        method: 'POST',
        idToken: token,
        body: { decision, reviewNotes: `Admin set product to ${decision}` },
      });
      setFeedback(`Product ${productId} marked as ${decision}.`);
      await loadAdminWorkspace();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to review product.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleReviewRefund = async (
    refundId: string,
    decision: 'approved_recorded' | 'rejected',
  ) => {
    setActionBusyId(refundId);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest(`/api/v1/admin/refunds/${refundId}/review`, {
        method: 'POST',
        idToken: token,
        body: { decision, reviewNotes: `Admin recorded refund decision: ${decision}` },
      });
      setFeedback(`Refund ${refundId} marked as ${decision} (sandbox ledger only).`);
      await loadAdminWorkspace();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to review refund.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleReviewWithdrawal = async (
    withdrawalId: string,
    decision: 'approved' | 'processing' | 'completed' | 'rejected' | 'failed',
  ) => {
    setActionBusyId(withdrawalId);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest(`/api/v1/admin/withdrawals/${withdrawalId}/review`, {
        method: 'POST',
        idToken: token,
        body: {
          decision,
          rejectionReason:
            decision === 'rejected' || decision === 'failed'
              ? `Admin marked ${decision} during sandbox review.`
              : '',
          adminNote: `Sandbox withdrawal moved to ${decision} (no real transfer executed).`,
        },
      });
      setFeedback(`Withdrawal ${withdrawalId} marked ${decision} (SANDBOX MODE — no real bank transfer).`);
      await loadAdminWorkspace();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update withdrawal status.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handlePostLedgerAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjResellerId.trim() || adjReason.trim().length < 5) {
      setFeedback('Reseller UID and at least 5-character adjustment reason are required.');
      return;
    }
    setActionBusyId('ledger-adj');
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest('/api/v1/admin/ledger/adjustments', {
        method: 'POST',
        idToken: token,
        body: {
          resellerId: adjResellerId.trim(),
          direction: adjDirection,
          amountKobo: Math.round((Number(adjAmountNaira) || 0) * 100),
          reason: adjReason.trim(),
        },
      });
      setAdjReason('');
      setFeedback(`Posted balanced ${adjDirection} ledger adjustment for ${adjResellerId.trim()}.`);
      await loadAdminWorkspace();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to post ledger adjustment.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleReviewReferral = async (
    referralId: string,
    decision: 'qualified' | 'rejected_abuse',
  ) => {
    setActionBusyId(referralId);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest(`/api/v1/admin/referrals/${referralId}/review`, {
        method: 'POST',
        idToken: token,
        body: {
          decision,
          rejectionReason:
            decision === 'rejected_abuse'
              ? 'Flagged for referral policy abuse during admin review.'
              : '',
        },
      });
      setFeedback(`Referral ${referralId} marked as ${decision}.`);
      await loadAdminWorkspace();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to review referral.');
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <DashboardShell
      pageTitle="Super Admin Console"
      breadcrumb="Platform Governance / Super Admin"
      environmentMode="admin"
      headerAction={
        <Button variant="outline" size="sm" onClick={() => navigate('/dashboard')}>
          Switch to Reseller View
        </Button>
      }
    >
      <div className="space-y-6">
        <PageHeader
          kicker="Platform Governance"
          title="Super Admin Console"
          description="Approve supplier applications, moderate digital catalog listings, process sandbox refund approvals, and inspect immutable audit logs."
          action={
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loadingModeration ? 'animate-spin' : ''}`} />}
                onClick={() => void loadAdminWorkspace()}
              >
                Refresh
              </Button>
              <Badge tone={serverVerifiedAdmin ? (adminAuthority === 'admin_marker' ? 'emerald' : 'yellow') : 'yellow'}>
                {serverVerifiedAdmin
                  ? adminAuthority === 'admin_marker'
                    ? 'Admin Marker Verified'
                    : 'Bootstrap Admin Session'
                  : 'Admin Gate Active'}
              </Badge>
            </div>
          }
        />

        {feedback && (
          <Alert tone="info" title="Moderation Action">
            {feedback}
          </Alert>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card padding="md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#525866]">Supplier Applications</span>
              <Users className="w-4 h-4 text-[#525866]" aria-hidden="true" />
            </div>
            <p className="mt-2 font-heading text-2xl font-bold text-[#0D0F12] tabular-nums">
              {suppliers.length}
            </p>
            <p className="mt-1 text-xs text-[#525866]">
              {suppliers.filter((s) => s.approvalStatus === 'pending_review').length} awaiting review
            </p>
          </Card>

          <Card padding="md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#525866]">Submitted Products</span>
              <Store className="w-4 h-4 text-[#525866]" aria-hidden="true" />
            </div>
            <p className="mt-2 font-heading text-2xl font-bold text-[#0D0F12] tabular-nums">
              {products.length}
            </p>
            <p className="mt-1 text-xs text-[#525866]">
              {products.filter((p) => p.status === 'pending_approval').length} pending approval
            </p>
          </Card>

          <Card padding="md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#525866]">Refund Requests</span>
              <RotateCcw className="w-4 h-4 text-[#525866]" aria-hidden="true" />
            </div>
            <p className="mt-2 font-heading text-2xl font-bold text-[#0D0F12] tabular-nums">
              {refunds.length}
            </p>
            <p className="mt-1 text-xs text-[#525866]">
              {refunds.filter((r) => r.refundStatus === 'requested').length} awaiting decision
            </p>
          </Card>

          <Card padding="md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#525866]">Audit Trail Events</span>
              <ShieldCheck className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
            </div>
            <p className="mt-2 font-heading text-2xl font-bold text-[#0D0F12] tabular-nums">
              {auditLogs.length}
            </p>
            <p className="mt-1 text-xs text-[#525866]">Immutable sandbox logs</p>
          </Card>
        </div>

        {/* Supplier Approvals Table */}
        <Card>
          <CardHeader
            title="Supplier Approval Queue"
            description="Only admin-approved suppliers can submit digital catalog listings."
          />
          <CardBody>
            {suppliers.length === 0 ? (
              <p className="text-xs text-[#525866]">
                No supplier onboarding applications submitted in Firestore yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E5E0] text-xs font-medium text-[#525866]">
                      <th className="py-2.5 pr-4">Business Name</th>
                      <th className="py-2.5 pr-4">Confidential Contact</th>
                      <th className="py-2.5 pr-4">Categories</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E0] text-sm">
                    {suppliers.map((sup) => (
                      <tr key={sup.supplierId} className="hover:bg-[#F8F8F6]">
                        <td className="py-3 pr-4 font-medium text-[#0D0F12]">{sup.businessName}</td>
                        <td className="py-3 pr-4 text-xs text-[#525866]">
                          {sup.contactEmail} · {sup.contactPhone}
                        </td>
                        <td className="py-3 pr-4 text-xs text-[#525866]">
                          {(sup.categoriesSupported ?? []).join(', ')}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            tone={
                              sup.approvalStatus === 'approved'
                                ? 'emerald'
                                : sup.approvalStatus === 'rejected' || sup.approvalStatus === 'suspended'
                                  ? 'red'
                                  : 'yellow'
                            }
                          >
                            {sup.approvalStatus}
                          </Badge>
                        </td>
                        <td className="py-3 text-right space-x-2 whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={actionBusyId === sup.supplierId || sup.approvalStatus === 'approved'}
                            leftIcon={<Check className="w-3.5 h-3.5" />}
                            onClick={() => void handleReviewSupplier(sup.supplierId, 'approved')}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={actionBusyId === sup.supplierId || sup.approvalStatus === 'suspended'}
                            leftIcon={<Ban className="w-3.5 h-3.5" />}
                            onClick={() => {
                              setSuspendTarget(sup);
                              setSuspendReason('');
                            }}
                          >
                            Suspend
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={actionBusyId === sup.supplierId || sup.approvalStatus === 'rejected'}
                            leftIcon={<XCircle className="w-3.5 h-3.5" />}
                            onClick={() => void handleReviewSupplier(sup.supplierId, 'rejected')}
                          >
                            Reject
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

        {/* Product Moderation Table */}
        <Card>
          <CardHeader
            title="Supplier Product Moderation"
            description="Review submitted products before they become selectable by resellers."
          />
          <CardBody>
            {products.length === 0 ? (
              <p className="text-xs text-[#525866]">No custom supplier products submitted yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E5E0] text-xs font-medium text-[#525866]">
                      <th className="py-2.5 pr-4">Product</th>
                      <th className="py-2.5 pr-4">Category &amp; Tier</th>
                      <th className="py-2.5 pr-4">Wholesale / Suggested</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E0] text-sm">
                    {products.map((prod) => (
                      <tr key={prod.productId} className="hover:bg-[#F8F8F6]">
                        <td className="py-3 pr-4">
                          <p className="font-medium text-[#0D0F12]">{prod.name}</p>
                          <p className="text-xs text-[#525866]">{prod.supplierDisplayName}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-[#525866]">
                          {prod.category} ({prod.subscriptionEligibility})
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-[#0D0F12]">
                          {formatKoboAsNaira(prod.supplierCostKobo)} /{' '}
                          {formatKoboAsNaira(prod.suggestedSellingPriceKobo)}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            tone={
                              prod.status === 'active'
                                ? 'emerald'
                                : prod.status === 'rejected'
                                  ? 'red'
                                  : 'yellow'
                            }
                          >
                            {prod.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-right space-x-2 whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={actionBusyId === prod.productId || prod.status === 'active'}
                            onClick={() => void handleReviewProduct(prod.productId, 'active')}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={actionBusyId === prod.productId || prod.status === 'rejected'}
                            onClick={() => void handleReviewProduct(prod.productId, 'rejected')}
                          >
                            Reject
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

        {/* Refund Moderation Queue */}
        <Card>
          <CardHeader
            title="Sandbox Refund Moderation Queue"
            description="Approving a refund records a ledger refund state without executing live bank payouts."
          />
          <CardBody>
            {refunds.length === 0 ? (
              <p className="text-xs text-[#525866]">No refund requests submitted yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E5E0] text-xs font-medium text-[#525866]">
                      <th className="py-2.5 pr-4">Refund / Order</th>
                      <th className="py-2.5 pr-4">Reason</th>
                      <th className="py-2.5 pr-4 text-right">Amount</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E0] text-sm">
                    {refunds.map((ref) => (
                      <tr key={ref.refundId} className="hover:bg-[#F8F8F6]">
                        <td className="py-3 pr-4 font-mono text-xs text-[#0D0F12]">
                          <p>{ref.refundId}</p>
                          <p className="text-[#525866]">{ref.orderId}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-[#525866]">{ref.refundReason}</td>
                        <td className="py-3 pr-4 text-right font-mono text-xs font-bold text-[#0D0F12]">
                          {formatKoboAsNaira(ref.refundAmountKobo)}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            tone={
                              ref.refundStatus === 'approved_recorded'
                                ? 'emerald'
                                : ref.refundStatus === 'rejected'
                                  ? 'red'
                                  : 'yellow'
                            }
                          >
                            {ref.refundStatus}
                          </Badge>
                        </td>
                        <td className="py-3 text-right space-x-2 whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={
                              actionBusyId === ref.refundId || ref.refundStatus !== 'requested'
                            }
                            onClick={() => void handleReviewRefund(ref.refundId, 'approved_recorded')}
                          >
                            Approve Refund
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={
                              actionBusyId === ref.refundId || ref.refundStatus !== 'requested'
                            }
                            onClick={() => void handleReviewRefund(ref.refundId, 'rejected')}
                          >
                            Reject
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

        {/* Sandbox Withdrawal Moderation Queue (M7) */}
        <Card>
          <CardHeader
            title="Sandbox Withdrawal Approval Queue (No Live Bank Transfer)"
            description="Review reseller withdrawal requests. Rejections release reserved funds back to Available Balance; Completed records sandbox payout settlement."
            action={<Badge tone="yellow">SANDBOX ONLY</Badge>}
          />
          <CardBody>
            {withdrawals.length === 0 ? (
              <p className="text-xs text-[#525866]">No sandbox withdrawal requests submitted yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E5E0] text-xs font-medium text-[#525866]">
                      <th className="py-2.5 pr-4">Withdrawal / Reseller</th>
                      <th className="py-2.5 pr-4">Masked Bank</th>
                      <th className="py-2.5 pr-4 text-right">Gross / Net</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Sandbox Review</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E0] text-sm">
                    {withdrawals.map((wd) => (
                      <tr key={wd.withdrawalId} className="hover:bg-[#F8F8F6]">
                        <td className="py-3 pr-4 font-mono text-xs text-[#0D0F12]">
                          <p>{wd.withdrawalId}</p>
                          <p className="text-[#525866]">{wd.resellerId}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <p className="font-semibold text-[#0D0F12]">{wd.bankName}</p>
                          <p className="font-mono text-[#525866]">
                            {wd.maskedAccountNumber} · {wd.accountHolderName}
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums">
                          <p className="font-bold text-[#0D0F12]">{formatKoboAsNaira(wd.grossAmountKobo)}</p>
                          <p className="text-[#525866]">Net {formatKoboAsNaira(wd.netPayoutKobo)}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            tone={
                              wd.status === 'completed'
                                ? 'emerald'
                                : wd.status === 'rejected' || wd.status === 'failed'
                                  ? 'red'
                                  : 'yellow'
                            }
                          >
                            {wd.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                          {(wd.status === 'pending_review' || wd.status === 'requested') && (
                            <>
                              <Button
                                size="sm"
                                variant="primary"
                                disabled={actionBusyId === wd.withdrawalId}
                                onClick={() => void handleReviewWithdrawal(wd.withdrawalId, 'approved')}
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={actionBusyId === wd.withdrawalId}
                                onClick={() => void handleReviewWithdrawal(wd.withdrawalId, 'rejected')}
                              >
                                Reject
                              </Button>
                            </>
                          )}
                          {wd.status === 'approved' && (
                            <Button
                              size="sm"
                              variant="primary"
                              disabled={actionBusyId === wd.withdrawalId}
                              onClick={() => void handleReviewWithdrawal(wd.withdrawalId, 'processing')}
                            >
                              Mark Processing
                            </Button>
                          )}
                          {wd.status === 'processing' && (
                            <>
                              <Button
                                size="sm"
                                variant="primary"
                                disabled={actionBusyId === wd.withdrawalId}
                                onClick={() => void handleReviewWithdrawal(wd.withdrawalId, 'completed')}
                              >
                                Complete Sandbox
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={actionBusyId === wd.withdrawalId}
                                onClick={() => void handleReviewWithdrawal(wd.withdrawalId, 'failed')}
                              >
                                Mark Failed
                              </Button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>

        {/* Admin Manual Ledger Adjustment (M6) */}
        <Card>
          <CardHeader
            title="Manual Ledger Adjustment (M6 Double-Entry Admin Tool)"
            description="Post balanced credit or debit adjustments against a reseller's Available Balance with mandatory reason and audit log."
          />
          <CardBody>
            <form onSubmit={(e) => void handlePostLedgerAdjustment(e)} className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-[#0D0F12] mb-1">Reseller UID</label>
                <input
                  type="text"
                  value={adjResellerId}
                  onChange={(e) => setAdjResellerId(e.target.value)}
                  placeholder="Firebase user UID"
                  className="w-full h-9 px-3 rounded-[10px] border border-[#E5E5E0] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0D0F12] mb-1">Direction</label>
                <select
                  value={adjDirection}
                  onChange={(e) => setAdjDirection(e.target.value as 'credit' | 'debit')}
                  className="w-full h-9 px-3 rounded-[10px] border border-[#E5E5E0] text-xs bg-white"
                >
                  <option value="credit">Credit Available</option>
                  <option value="debit">Debit Available</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0D0F12] mb-1">Amount (₦)</label>
                <input
                  type="number"
                  min="1"
                  value={adjAmountNaira}
                  onChange={(e) => setAdjAmountNaira(e.target.value)}
                  className="w-full h-9 px-3 rounded-[10px] border border-[#E5E5E0] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0D0F12] mb-1">Reason</label>
                <input
                  type="text"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="Reconciliation reason..."
                  className="w-full h-9 px-3 rounded-[10px] border border-[#E5E5E0] text-xs"
                />
              </div>
              <Button type="submit" size="sm" variant="primary" isLoading={actionBusyId === 'ledger-adj'}>
                Post Adjustment
              </Button>
            </form>
          </CardBody>
        </Card>

        {/* Referral Moderation Queue (M8) */}
        <Card>
          <CardHeader
            title="Referral Anti-Abuse Moderation Queue (M8)"
            description="Inspect referral attributions across stores and reject abusive claims or restore qualified status."
          />
          <CardBody>
            {referrals.length === 0 ? (
              <p className="text-xs text-[#525866]">No referral attributions recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E5E0] text-xs font-medium text-[#525866]">
                      <th className="py-2.5 pr-4">Code / Order</th>
                      <th className="py-2.5 pr-4">Referrer → Buyer</th>
                      <th className="py-2.5 pr-4 text-right">Capped Reward</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Moderation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E0] text-sm">
                    {referrals.map((ref) => (
                      <tr key={ref.referralId} className="hover:bg-[#F8F8F6]">
                        <td className="py-3 pr-4 font-mono text-xs text-[#0D0F12]">
                          <p className="font-bold">{ref.referralCode}</p>
                          <p className="text-[#525866]">{ref.orderId}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-[#525866]">
                          {ref.referrerEmail} → {ref.referredCustomerEmail}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-xs font-bold text-[#0D0F12]">
                          {formatKoboAsNaira(ref.rewardAmountKobo)}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            tone={
                              ref.status === 'qualified'
                                ? 'emerald'
                                : ref.status === 'rejected_abuse' || ref.status === 'reversed_refund'
                                  ? 'red'
                                  : 'yellow'
                            }
                          >
                            {ref.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-right space-x-2 whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={actionBusyId === ref.referralId || ref.status === 'qualified'}
                            onClick={() => void handleReviewReferral(ref.referralId, 'qualified')}
                          >
                            Mark Qualified
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={actionBusyId === ref.referralId || ref.status === 'rejected_abuse'}
                            onClick={() => void handleReviewReferral(ref.referralId, 'rejected_abuse')}
                          >
                            Flag Abuse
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

        {/* Platform Audit Log */}
        <Card>
          <CardHeader
            title="Platform Audit Logs (Sandbox)"
            description="Chronological trail of payment, catalog, order, refund, and withdrawal governance events."
            action={<ClipboardList className="w-4 h-4 text-[#525866]" />}
          />
          <CardBody>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-[#525866]">No audit events recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#E5E5E0] text-xs">
                {auditLogs.slice(0, 20).map((log) => (
                  <div key={log.logId} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-[#0D0F12] mr-2">{log.action}</span>
                      <span className="text-[#525866]">{log.summary}</span>
                    </div>
                    <span className="font-mono text-[#525866] shrink-0">{log.resourceId}</span>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      <Modal
        isOpen={Boolean(suspendTarget)}
        onClose={() => {
          setSuspendTarget(null);
          setSuspendReason('');
        }}
        title="Suspend Supplier Account"
        description={
          suspendTarget
            ? `Suspending "${suspendTarget.businessName}" will immediately pause all active listings from this supplier and block new orders. Historical orders and financial records remain untouched.`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSuspendTarget(null);
                setSuspendReason('');
              }}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={suspendTarget ? actionBusyId === suspendTarget.supplierId : false}
              disabled={!suspendTarget || suspendReason.trim().length < 5}
              onClick={() => {
                if (suspendTarget) {
                  void handleReviewSupplier(suspendTarget.supplierId, 'suspended', suspendReason);
                }
              }}
            >
              Confirm Suspension
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          <label htmlFor="suspend-reason" className="block text-xs font-semibold text-[#0D0F12]">
            Suspension reason (recorded in audit logs)
          </label>
          <textarea
            id="suspend-reason"
            rows={3}
            value={suspendReason}
            onChange={(e) => setSuspendReason(e.target.value)}
            placeholder="Describe the compliance, SLA, or operational reason (min 5 characters)..."
            className="w-full px-3 py-2 rounded-[10px] border border-[#E5E5E0] text-sm focus:outline-2 focus:outline-[#0D0F12]"
          />
        </div>
      </Modal>
    </DashboardShell>
  );
}
