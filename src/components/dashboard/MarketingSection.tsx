import React, { useCallback, useEffect, useState } from 'react';
import { Gift, Link2, Megaphone, MousePointerClick, QrCode, Receipt, RefreshCw, ShoppingBag, Users } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  LoadingState,
  PageHeader,
} from '../../design-system';
import { useAuth } from '../../lib/AuthContext';
import {
  ANALYTICS_DATE_PRESETS,
  type AnalyticsDatePreset,
  type ResolvedAnalyticsDateRange,
} from '../../lib/analytics';
import { apiRequest } from '../../lib/firebase';
import type { StoreNoticeRecord, TrackingLinkRecord } from '../../lib/marketing';
import { formatKoboAsNaira } from '../../lib/payments';
import type { DashboardSectionId } from '../layout/DashboardShell';

export interface MarketingOverviewResponse {
  storeSlug: string;
  isPublicStoreActive: boolean;
  dateRange?: ResolvedAnalyticsDateRange;
  summary: {
    totalVisits: number;
    uniqueVisits: number;
    qrVisits: number;
    totalCustomers: number;
    attributedOrders: number;
    conversionRatePercent: number;
    qualifiedReferralsCount: number;
    referralRewardsKobo: number;
  };
  links: TrackingLinkRecord[];
  notice: StoreNoticeRecord | null;
}

interface MarketingSectionProps {
  onNavigateSection: (section: DashboardSectionId) => void;
}

export function MarketingSection({ onNavigateSection }: MarketingSectionProps) {
  const { getIdToken } = useAuth();
  const [preset, setPreset] = useState<AnalyticsDatePreset>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<MarketingOverviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      const qs = new URLSearchParams({ preset });
      if (preset === 'custom' && customStart && customEnd) {
        qs.set('startDate', customStart);
        qs.set('endDate', customEnd);
      }
      const res = await apiRequest<MarketingOverviewResponse>(
        `/api/v1/marketing/overview?${qs.toString()}`,
        { idToken: token },
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load marketing analytics.');
    } finally {
      setLoading(false);
    }
  }, [customEnd, customStart, getIdToken, preset]);

  useEffect(() => {
    if (preset === 'custom' && (!customStart || !customEnd)) return;
    void loadOverview();
  }, [customEnd, customStart, loadOverview, preset]);

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="M8 Growth & Attribution Analytics"
        title="Marketing & Traffic Overview"
        description="Measure deduplicated campaign visits, QR scans, conversion rate, attributed orders (excluding failed/refunded), and referral programme impact across UTC date ranges."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Marketing Date Range (UTC)"
              value={preset}
              onChange={(e) => setPreset(e.target.value as AnalyticsDatePreset)}
              className="rounded-[10px] border border-[#E5E5E0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D0F12]"
            >
              {ANALYTICS_DATE_PRESETS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            {preset === 'custom' && (
              <>
                <input
                  type="date"
                  aria-label="Marketing Custom Start Date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="rounded-[10px] border border-[#E5E5E0] bg-white px-2.5 py-1.5 text-xs text-[#0D0F12]"
                />
                <input
                  type="date"
                  aria-label="Marketing Custom End Date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="rounded-[10px] border border-[#E5E5E0] bg-white px-2.5 py-1.5 text-xs text-[#0D0F12]"
                />
              </>
            )}
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
              onClick={() => void loadOverview()}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {error && (
        <Alert tone="error" title="Marketing Telemetry">
          {error}
        </Alert>
      )}

      {data && !data.isPublicStoreActive && (
        <Alert tone="warning" title="Private Draft Store Gate Active:">
          Public tracking links, QR scans, and public store notices remain blocked while your store has no active Starter or Pro sandbox subscription. Activate a sandbox plan first to publish storefront growth campaigns.
        </Alert>
      )}

      {loading && !data ? (
        <LoadingState rows={4} label="Loading marketing analytics..." />
      ) : data ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#525866]">Unique Visits / Total</span>
                <MousePointerClick className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                {data.summary.uniqueVisits}{' '}
                <span className="text-sm font-medium text-[#525866]">/ {data.summary.totalVisits}</span>
              </p>
              <p className="mt-1 text-xs text-[#525866]">UTC-day deduplicated visitor tokens</p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#525866]">QR Code Visits</span>
                <QrCode className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                {data.summary.qrVisits}
              </p>
              <p className="mt-1 text-xs text-[#525866]">From printable QR channels</p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#525866]">Attributed Orders &amp; Rate</span>
                <ShoppingBag className="w-4 h-4 text-[#065F46]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                {data.summary.attributedOrders}{' '}
                <span className="text-sm font-semibold text-[#065F46]">
                  ({data.summary.conversionRatePercent}%)
                </span>
              </p>
              <p className="mt-1 text-xs text-[#525866]">Excludes failed &amp; refunded orders</p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#525866]">Total Store Customers</span>
                <Users className="w-4 h-4 text-[#525866]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#0D0F12] tabular-nums">
                {data.summary.totalCustomers}
              </p>
              <p className="mt-1 text-xs text-[#525866]">Derived from store order history</p>
            </Card>

            <Card tone="dark" padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#D1D5DB]">Qualified Referrals</span>
                <Gift className="w-4 h-4 text-[#FDE047]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#FDE047] tabular-nums">
                {formatKoboAsNaira(data.summary.referralRewardsKobo)}
              </p>
              <p className="mt-1 text-xs text-[#D1D5DB]">
                {data.summary.qualifiedReferralsCount} qualified referral awards
              </p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#525866]">Quick Growth Tools</span>
                <Megaphone className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="primary" leftIcon={<Link2 className="w-3.5 h-3.5" />} onClick={() => onNavigateSection('tracking-links')}>
                  Links &amp; QR
                </Button>
                <Button size="sm" variant="outline" leftIcon={<Receipt className="w-3.5 h-3.5" />} onClick={() => onNavigateSection('store-notice')}>
                  Notice
                </Button>
                <Button size="sm" variant="outline" leftIcon={<Gift className="w-3.5 h-3.5" />} onClick={() => onNavigateSection('referrals')}>
                  Referrals
                </Button>
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Campaign & Channel Attribution"
              description={`Store slug: ${data.storeSlug}.hustlehub.app`}
              action={
                <Button size="sm" variant="highlight" onClick={() => onNavigateSection('tracking-links')}>
                  Create Tracking Link
                </Button>
              }
            />
            <CardBody>
              {data.links.length === 0 ? (
                <EmptyState
                  icon={<Link2 className="w-5 h-5" />}
                  title="No tracking links created yet"
                  description="Create campaign links for WhatsApp, Instagram, TikTok, or printable QR flyers to measure visits and attributed orders."
                  action={
                    <Button size="sm" variant="primary" onClick={() => onNavigateSection('tracking-links')}>
                      Open Tracking Links &amp; QR
                    </Button>
                  }
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E5E0] text-xs font-medium text-[#525866]">
                        <th className="py-2.5 pr-4">Campaign / Label</th>
                        <th className="py-2.5 pr-4">Channel</th>
                        <th className="py-2.5 pr-4 text-right">Unique / Total Visits</th>
                        <th className="py-2.5 pr-4 text-right">Attributed Orders</th>
                        <th className="py-2.5 pr-4 text-right">Revenue</th>
                        <th className="py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E0] text-sm">
                      {data.links.map((link) => (
                        <tr key={link.linkId} className="hover:bg-[#F8F8F6]">
                          <td className="py-3 pr-4">
                            <p className="font-semibold text-[#0D0F12]">{link.label}</p>
                            <p className="text-xs text-[#525866] font-mono">{link.campaign}</p>
                          </td>
                          <td className="py-3 pr-4">
                            <Badge tone="neutral">{link.channel}</Badge>
                          </td>
                          <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums">
                            {link.uniqueVisits} / {link.totalVisits}
                          </td>
                          <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums">
                            {link.attributedOrders}
                          </td>
                          <td className="py-3 pr-4 text-right font-mono font-semibold text-xs tabular-nums text-[#0D0F12]">
                            {formatKoboAsNaira(link.attributedRevenueKobo)}
                          </td>
                          <td className="py-3">
                            <Badge tone={link.active ? 'emerald' : 'neutral'}>
                              {link.active ? 'Active' : 'Paused'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardBody>
          </Card>
        </>
      ) : null}
    </div>
  );
}
