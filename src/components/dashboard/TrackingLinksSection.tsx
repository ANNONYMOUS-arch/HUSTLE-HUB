import React, { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  Link2,
  PauseCircle,
  PlayCircle,
  Printer,
  QrCode,
  RefreshCw,
} from 'lucide-react';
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
import { buildStorefrontQrUrl, type TrackingLinkRecord } from '../../lib/marketing';
import { formatKoboAsNaira } from '../../lib/payments';
import type { MarketingOverviewResponse } from './MarketingSection';

export function TrackingLinksSection() {
  const { getIdToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<MarketingOverviewResponse | null>(null);
  const [label, setLabel] = useState('');
  const [campaign, setCampaign] = useState('');
  const [channel, setChannel] = useState<TrackingLinkRecord['channel']>('whatsapp');
  const [busy, setBusy] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'info' | 'success' | 'error'; text: string } | null>(
    null,
  );

  // QR Code Modal state
  const [qrLink, setQrLink] = useState<TrackingLinkRecord | null>(null);
  const [qrPngUrl, setQrPngUrl] = useState<string>('');
  const [qrSvgMarkup, setQrSvgMarkup] = useState<string>('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      const res = await apiRequest<MarketingOverviewResponse>('/api/v1/marketing/overview', {
        idToken: token,
      });
      setOverview(res);
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to load tracking links.',
      });
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleOpenQrModal = async (link: TrackingLinkRecord) => {
    setQrLink(link);
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://hustlehub.app';
    const fullUrl = buildStorefrontQrUrl(origin, link.storeSlug, link.token);
    try {
      const [png, svg] = await Promise.all([
        QRCode.toDataURL(fullUrl, { width: 420, margin: 2, color: { dark: '#0D0F12', light: '#FFFFFF' } }),
        QRCode.toString(fullUrl, { type: 'svg', width: 320, margin: 2, color: { dark: '#0D0F12', light: '#FFFFFF' } }),
      ]);
      setQrPngUrl(png);
      setQrSvgMarkup(svg);
    } catch {
      setQrPngUrl('');
      setQrSvgMarkup('');
    }
  };

  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (label.trim().length < 2 || campaign.trim().length < 2) {
      setFeedback({ tone: 'error', text: 'Enter both a link label and campaign identifier.' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      await apiRequest<{ link: TrackingLinkRecord }>('/api/v1/marketing/links', {
        method: 'POST',
        idToken: token,
        body: {
          label: label.trim(),
          campaign: campaign.trim(),
          channel,
        },
      });
      setLabel('');
      setCampaign('');
      setFeedback({
        tone: 'success',
        text: 'Created new campaign tracking link with QR storefront URL.',
      });
      await loadData();
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to create tracking link.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleLink = async (link: TrackingLinkRecord) => {
    setTogglingId(link.linkId);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      await apiRequest(`/api/v1/marketing/links/${link.linkId}`, {
        method: 'PATCH',
        idToken: token,
        body: { active: !link.active },
      });
      setFeedback({
        tone: 'info',
        text: `Tracking link "${link.label}" is now ${!link.active ? 'Active' : 'Paused'}.`,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to toggle tracking link.',
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleCopyUrl = async (link: TrackingLinkRecord) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://hustlehub.app';
    const fullUrl = `${origin}${link.destinationPath}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedId(link.linkId);
      window.setTimeout(() => setCopiedId((prev) => (prev === link.linkId ? null : prev)), 2000);
    } catch {
      setFeedback({ tone: 'info', text: `Tracking URL: ${fullUrl}` });
    }
  };

  const handleDownloadPng = () => {
    if (!qrPngUrl || !qrLink) return;
    const anchor = document.createElement('a');
    anchor.href = qrPngUrl;
    anchor.download = `${qrLink.storeSlug}-${qrLink.campaign}-qr.png`;
    anchor.click();
  };

  const handleDownloadSvg = () => {
    if (!qrSvgMarkup || !qrLink) return;
    const blob = new Blob([qrSvgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${qrLink.storeSlug}-${qrLink.campaign}-qr.svg`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const links = overview?.links ?? [];
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://hustlehub.app';

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="M8 Campaign Links & Scannable QR Storefront"
        title="Tracking Links & QR Generator"
        description="Generate campaign-tagged storefront URLs with deduplicated visit tracking, scannable QR codes (PNG & SVG export), and instant active/paused controls."
        action={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => void loadData()}
          >
            Refresh
          </Button>
        }
      />

      {overview && !overview.isPublicStoreActive && (
        <Alert tone="warning" title="Private Draft Store Gate:">
          Tracking links and public QR codes require an active Starter or Pro sandbox subscription. Private draft stores cannot publish public QR flyers.
        </Alert>
      )}

      {feedback && (
        <Alert tone={feedback.tone} title="Tracking Link Update">
          {feedback.text}
        </Alert>
      )}

      <Card>
        <CardHeader
          title="Create Campaign Tracking Link"
          description="Use unique links per channel (WhatsApp status, Instagram bio, TikTok, or printed QR flyers)."
        />
        <CardBody>
          <form onSubmit={(e) => void handleCreateLink(e)} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <Input
              label="Campaign Label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. WhatsApp Broadcast Dec"
            />
            <Input
              label="Campaign Code"
              value={campaign}
              onChange={(e) => setCampaign(e.target.value)}
              placeholder="e.g. dec-whatsapp"
            />
            <div>
              <label htmlFor="trk-channel" className="block text-sm font-medium text-[#0D0F12] mb-1.5">
                Channel
              </label>
              <select
                id="trk-channel"
                value={channel}
                onChange={(e) => setChannel(e.target.value as TrackingLinkRecord['channel'])}
                className="w-full h-10 px-3 rounded-[10px] border border-[#E5E5E0] bg-white text-sm text-[#0D0F12]"
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="instagram">Instagram</option>
                <option value="tiktok">TikTok</option>
                <option value="qr_print">QR Print Flyer</option>
                <option value="direct">Direct Share</option>
                <option value="other">Other</option>
              </select>
            </div>
            <Button
              type="submit"
              variant="primary"
              isLoading={busy}
              disabled={overview ? !overview.isPublicStoreActive : false}
              leftIcon={<Link2 className="w-4 h-4" />}
            >
              Generate Link &amp; QR
            </Button>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Active & Paused Tracking Links"
          description="Copy destination links or generate printable QR assets."
          action={<Badge tone="neutral">{links.length} Links</Badge>}
        />
        <CardBody>
          {loading ? (
            <LoadingState rows={3} label="Loading tracking links..." />
          ) : links.length === 0 ? (
            <EmptyState
              icon={<QrCode className="w-5 h-5" />}
              title="No tracking links yet"
              description="Create your first campaign link above to generate scannable QR storefront codes and measure attributed checkout conversion."
            />
          ) : (
            <div className="divide-y divide-[#E5E5E0]">
              {links.map((link) => (
                <div
                  key={link.linkId}
                  className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#0D0F12]">{link.label}</span>
                      <Badge tone="neutral">{link.channel}</Badge>
                      <Badge tone={link.active ? 'emerald' : 'neutral'}>
                        {link.active ? 'Active' : 'Paused'}
                      </Badge>
                    </div>
                    <p className="text-xs font-mono text-[#525866] break-all">
                      {origin}
                      {link.destinationPath}
                    </p>
                    <p className="text-xs text-[#525866]">
                      Unique Visits: <strong className="text-[#0D0F12]">{link.uniqueVisits}</strong> · Total:{' '}
                      <strong className="text-[#0D0F12]">{link.totalVisits}</strong> · Attributed Orders:{' '}
                      <strong className="text-[#0D0F12]">{link.attributedOrders}</strong> (
                      {formatKoboAsNaira(link.attributedRevenueKobo)})
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={copiedId === link.linkId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      onClick={() => void handleCopyUrl(link)}
                    >
                      {copiedId === link.linkId ? 'Copied' : 'Copy URL'}
                    </Button>
                    <Button
                      size="sm"
                      variant="highlight"
                      leftIcon={<QrCode className="w-3.5 h-3.5" />}
                      onClick={() => void handleOpenQrModal(link)}
                    >
                      QR Code
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      isLoading={togglingId === link.linkId}
                      leftIcon={
                        link.active ? (
                          <PauseCircle className="w-3.5 h-3.5" />
                        ) : (
                          <PlayCircle className="w-3.5 h-3.5" />
                        )
                      }
                      onClick={() => void handleToggleLink(link)}
                    >
                      {link.active ? 'Pause' : 'Resume'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      <Modal
        isOpen={Boolean(qrLink)}
        onClose={() => setQrLink(null)}
        title={qrLink ? `QR Code: ${qrLink.label}` : 'Storefront QR Code'}
        description={qrLink ? `Campaign: ${qrLink.campaign} · Token: ${qrLink.token}` : ''}
        footer={
          <Button variant="primary" size="sm" onClick={() => setQrLink(null)}>
            Close
          </Button>
        }
      >
        {qrLink && (
          <div className="space-y-4">
            <div className="rounded-[16px] border border-[#E5E5E0] bg-white p-6 flex flex-col items-center text-center space-y-3 print:border-0">
              <Badge tone="yellow">{qrLink.storeSlug}.hustlehub.app</Badge>
              {qrPngUrl ? (
                <img
                  src={qrPngUrl}
                  alt={`QR code for ${qrLink.label}`}
                  className="w-52 h-52 rounded-[12px] border border-[#E5E5E0]"
                />
              ) : (
                <div className="w-52 h-52 flex items-center justify-center bg-[#F8F8F6] rounded-[12px] text-xs text-[#525866]">
                  Generating QR...
                </div>
              )}
              <p className="text-sm font-bold text-[#0D0F12]">Scan to Shop Digital Services</p>
              <p className="text-[11px] font-mono text-[#525866] break-all max-w-xs">
                {buildStorefrontQrUrl(origin, qrLink.storeSlug, qrLink.token)}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2 print:hidden">
              <Button
                size="sm"
                variant="primary"
                leftIcon={<Download className="w-3.5 h-3.5" />}
                onClick={handleDownloadPng}
                disabled={!qrPngUrl}
              >
                Download PNG
              </Button>
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Download className="w-3.5 h-3.5" />}
                onClick={handleDownloadSvg}
                disabled={!qrSvgMarkup}
              >
                Download SVG
              </Button>
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Printer className="w-3.5 h-3.5" />}
                onClick={() => window.print()}
              >
                Print Flyer
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
