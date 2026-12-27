export type FinanceBadgeTone = 'emerald' | 'yellow' | 'red' | 'neutral';

export function financeStatusTone(status: string): FinanceBadgeTone {
  const s = status.toLowerCase();
  if (
    s === 'completed' ||
    s === 'successful' ||
    s === 'paid' ||
    s === 'fulfilled' ||
    s === 'posted' ||
    s === 'approved_recorded' ||
    s === 'derived_active'
  ) {
    return 'emerald';
  }
  if (
    s === 'pending' ||
    s === 'pending_payment' ||
    s === 'pending_review' ||
    s === 'requested' ||
    s === 'processing' ||
    s === 'approved' ||
    s === 'refund_pending'
  ) {
    return 'yellow';
  }
  if (
    s === 'failed' ||
    s === 'rejected' ||
    s === 'expired' ||
    s === 'refunded' ||
    s === 'negative_deficit'
  ) {
    return 'red';
  }
  return 'neutral';
}

export function formatFinanceDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleDateString('en-NG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatFinanceDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleString('en-NG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function humanizeFinanceLabel(value: string): string {
  if (!value) return '—';
  return value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
