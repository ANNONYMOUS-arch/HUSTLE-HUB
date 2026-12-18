import React, { useCallback, useEffect, useState } from 'react';
import { BellRing, Clock, Info, Megaphone, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Input,
  LoadingState,
  PageHeader,
} from '../../design-system';
import { useAuth } from '../../lib/AuthContext';
import { apiRequest } from '../../lib/firebase';
import type { StoreNoticeRecord } from '../../lib/marketing';
import type { MarketingOverviewResponse } from './MarketingSection';

export function StoreNoticeSection() {
  const { getIdToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isPublicStoreActive, setIsPublicStoreActive] = useState(false);
  const [storeSlug, setStoreSlug] = useState('your-store');
  const [title, setTitle] = useState('Instant Digital Delivery Active');
  const [message, setMessage] = useState('All virtual numbers and airtime bundles deliver cleanly after sandbox confirmation.');
  const [tone, setTone] = useState<StoreNoticeRecord['tone']>('promo');
  const [enabled, setEnabled] = useState(false);
  const [expiresAtInput, setExpiresAtInput] = useState('');
  const [feedback, setFeedback] = useState<{ tone: 'info' | 'success' | 'error'; text: string } | null>(
    null,
  );

  const loadNotice = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      const [noticeRes, mktRes] = await Promise.all([
        apiRequest<{ notice: (StoreNoticeRecord & { isPublicStoreActive?: boolean }) | null }>(
          '/api/v1/marketing/notice',
          { idToken: token },
        ),
        apiRequest<MarketingOverviewResponse>('/api/v1/marketing/overview', { idToken: token }),
      ]);
      setIsPublicStoreActive(mktRes.isPublicStoreActive);
      setStoreSlug(mktRes.storeSlug);
      if (noticeRes.notice) {
        setTitle(noticeRes.notice.title);
        setMessage(noticeRes.notice.message);
        setTone(noticeRes.notice.tone);
        setEnabled(noticeRes.notice.enabled);
        if (noticeRes.notice.expiresAt) {
          const dt = new Date(noticeRes.notice.expiresAt);
          if (!Number.isNaN(dt.getTime())) {
            setExpiresAtInput(dt.toISOString().slice(0, 16));
          }
        }
      }
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to load store notice.',
      });
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadNotice();
  }, [loadNotice]);

  const handleSaveNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');
      const expiresAtIso = expiresAtInput.trim()
        ? new Date(expiresAtInput.trim()).toISOString()
        : '';

      await apiRequest('/api/v1/marketing/notice', {
        method: 'PUT',
        idToken: token,
        body: {
          title: title.trim(),
          message: message.trim(),
          tone,
          enabled,
          expiresAt: expiresAtIso,
        },
      });
      setFeedback({
        tone: 'success',
        text: enabled
          ? 'Store notice saved and enabled for public storefront checkout.'
          : 'Store notice saved (currently disabled).',
      });
      await loadNotice();
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to update store notice.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="M8 Customer Storefront Notice"
        title="Storefront Announcement Banner"
        description="Publish promotional announcements, fulfilment hours, or service updates shown safely on your published customer checkout page."
        action={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => void loadNotice()}
          >
            Refresh
          </Button>
        }
      />

      {!isPublicStoreActive && (
        <Alert tone="warning" title="Private Draft Notice Protection:">
          You can configure and save your notice below, but public storefront visitors will not see any notice until your Starter or Pro sandbox subscription is active.
        </Alert>
      )}

      {feedback && (
        <Alert tone={feedback.tone} title="Store Notice Update">
          {feedback.text}
        </Alert>
      )}

      {loading ? (
        <LoadingState rows={3} label="Loading store notice settings..." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Card className="lg:col-span-7">
            <CardHeader
              title="Configure Storefront Notice"
              description="External URLs, scripts, and off-platform payment instructions are automatically blocked."
            />
            <CardBody>
              <form onSubmit={(e) => void handleSaveNotice(e)} className="space-y-4">
                <Input
                  label="Notice Headline"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={90}
                  placeholder="Holiday Promo Active"
                />

                <div>
                  <label htmlFor="notice-message" className="block text-sm font-medium text-[#0D0F12] mb-1.5">
                    Announcement Message
                  </label>
                  <textarea
                    id="notice-message"
                    rows={3}
                    maxLength={280}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full rounded-[10px] border border-[#E5E5E0] bg-white px-3 py-2 text-sm text-[#0D0F12] focus:outline-none focus:border-[#0D0F12]"
                    placeholder="Share operating hours, support response times, or promo details..."
                  />
                  <p className="mt-1 text-[11px] text-[#525866]">{message.length}/280 characters</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="notice-tone" className="block text-sm font-medium text-[#0D0F12] mb-1.5">
                      Notice Tone
                    </label>
                    <select
                      id="notice-tone"
                      value={tone}
                      onChange={(e) => setTone(e.target.value as StoreNoticeRecord['tone'])}
                      className="w-full h-10 px-3 rounded-[10px] border border-[#E5E5E0] bg-white text-sm text-[#0D0F12]"
                    >
                      <option value="promo">Promotion</option>
                      <option value="info">Information</option>
                      <option value="hours">Service Hours</option>
                    </select>
                  </div>

                  <Input
                    label="Optional Expiry (UTC)"
                    type="datetime-local"
                    value={expiresAtInput}
                    onChange={(e) => setExpiresAtInput(e.target.value)}
                  />
                </div>

                <label className="flex items-center gap-2.5 text-sm text-[#0D0F12] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => setEnabled(e.target.checked)}
                    className="w-4 h-4 accent-[#0D0F12]"
                  />
                  <span>Display this notice publicly when store is active</span>
                </label>

                <Button
                  type="submit"
                  variant="primary"
                  isLoading={saving}
                  leftIcon={<Megaphone className="w-4 h-4" />}
                >
                  Save Store Notice
                </Button>
              </form>
            </CardBody>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader
              title="Live Customer Preview"
              description={`How buyers see announcements on /orders?store=${storeSlug}`}
              action={<Badge tone={enabled ? 'emerald' : 'neutral'}>{enabled ? 'Enabled' : 'Disabled'}</Badge>}
            />
            <CardBody className="space-y-4">
              <div className="rounded-[14px] border border-[#E5E5E0] bg-[#FEFCE8] p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#0D0F12] flex items-center gap-1.5">
                    {tone === 'hours' ? (
                      <Clock className="w-4 h-4" />
                    ) : tone === 'info' ? (
                      <Info className="w-4 h-4" />
                    ) : (
                      <BellRing className="w-4 h-4" />
                    )}
                    <span>{title || 'Notice Headline'}</span>
                  </p>
                  <Badge tone="yellow">{tone}</Badge>
                </div>
                <p className="text-xs text-[#0D0F12]/80 leading-relaxed">
                  {message || 'Your storefront message will appear cleanly here.'}
                </p>
                {expiresAtInput && (
                  <p className="text-[11px] text-[#525866] pt-1">
                    Expires: {new Date(expiresAtInput).toLocaleString('en-NG')}
                  </p>
                )}
              </div>

              <div className="flex items-start gap-2 text-xs text-[#525866]">
                <ShieldCheck className="w-4 h-4 text-[#0D0F12] shrink-0 mt-0.5" />
                <span>
                  Notices are automatically sanitized by the backend and never expose PII or unapproved payment links.
                </span>
              </div>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
