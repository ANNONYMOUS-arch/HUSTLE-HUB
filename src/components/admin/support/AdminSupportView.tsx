import { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  Lock,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { Alert, Badge, Button, Card, CardBody } from '../../../design-system';
import type { AdminSupportOverviewResponse } from '../../../lib/adminSupport';
import { apiRequest } from '../../../lib/firebase';
import { Link } from '../../../lib/RouterContext';
import { AdminSectionHeader } from '../shared';

export interface AdminSupportViewProps {
  getIdToken: () => Promise<string | null>;
}

type CapabilityFilter = 'all' | 'available' | 'unavailable';

export function AdminSupportView({ getIdToken }: AdminSupportViewProps) {
  const [overview, setOverview] = useState<AdminSupportOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [capabilityFilter, setCapabilityFilter] = useState<CapabilityFilter>('all');
  const [expandedCollection, setExpandedCollection] = useState<string>(
    'supportTickets/{ticketId}',
  );

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await apiRequest<AdminSupportOverviewResponse>(
        '/api/v1/admin/support/overview',
        { idToken: token },
      );
      setOverview(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load customer support overview.',
      );
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const filteredCapabilities = (overview?.capabilityGaps ?? []).filter((item) => {
    if (capabilityFilter === 'all') return true;
    return item.status === capabilityFilter;
  });

  const ticketSummaryCards = [
    {
      label: 'Open tickets',
      value: overview?.metrics.openTickets ?? null,
    },
    {
      label: 'Awaiting customer reply',
      value: overview?.metrics.awaitingCustomerReply ?? null,
    },
    {
      label: 'Resolved tickets',
      value: overview?.metrics.resolvedTickets ?? null,
    },
    {
      label: 'High-priority tickets',
      value: overview?.metrics.highPriorityTickets ?? null,
    },
  ];

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        title="Customer Support"
        description="Support intake status, documented ticket-system gap, proposed minimal Firestore schema, and read-only counts from separate operational queues."
        action={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => void loadOverview()}
          >
            Refresh
          </Button>
        }
      />

      <div className="rounded-xl bg-[#FEF9C3]/70 border border-[#FDE047] px-4 py-2.5 text-xs text-[#0D0F12] flex flex-wrap items-center gap-2">
        <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          <strong>SANDBOX · NO TICKET COLLECTION YET</strong> — Customer support currently operates
          via email only. No new Firestore collections, rules changes, automated emails, or
          financial actions were introduced in Phase 4.6.
        </span>
      </div>

      {error && (
        <Alert tone="error" title="Failed to load support overview">
          {error}
        </Alert>
      )}

      {overview?.meta.truncated && (
        <Alert tone="warning" title="Related queue counts may be incomplete">
          Scan cap ({overview.meta.scanCapPerCollection} docs/collection) reached for:{' '}
          <span className="font-mono">{overview.meta.truncatedSources.join(', ')}</span>.
        </Alert>
      )}

      {/* Ticket Overview Strip (honestly disclosed as unavailable) */}
      <section aria-label="Support ticket overview" className="space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-24 rounded-xl bg-white border border-[#E5E5E0] animate-pulse"
                />
              ))
            : ticketSummaryCards.map((card) => (
                <div
                  key={card.label}
                  className="rounded-xl bg-white border border-[#E5E5E0] p-4 flex flex-col justify-between gap-1.5"
                >
                  <p className="text-xs font-medium text-[#525866]">{card.label}</p>
                  <p className="font-mono text-lg font-bold text-[#0D0F12] tabular-nums">
                    {card.value === null ? 'Unavailable' : String(card.value)}
                  </p>
                  <p className="text-[11px] text-[#525866]">
                    Requires ticket schema approval
                  </p>
                </div>
              ))}
        </div>
        {!loading && overview && (
          <p className="text-xs text-[#525866]">{overview.metricsUnavailableReason}</p>
        )}
      </section>

      {/* Current Email Intake Channel + Separate Operational Queues */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        <Card padding="md" className="lg:col-span-2 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-heading text-base font-bold text-[#0D0F12] flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
                <span>Current Official Contact Channel</span>
              </h2>
              <Badge tone="emerald">Active (Email Only)</Badge>
            </div>

            {loading ? (
              <div className="space-y-2 py-2" aria-busy="true">
                <div className="h-6 w-64 rounded bg-[#E5E5E0]/50 animate-pulse" />
                <div className="h-4 w-full rounded bg-[#E5E5E0]/50 animate-pulse" />
              </div>
            ) : overview ? (
              <>
                <div className="text-xs text-[#525866] flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono font-semibold text-[#0D0F12] select-all">
                    {overview.currentChannel.officialEmail}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Published target: {overview.currentChannel.responseTargetLabel} (not a
                    guaranteed SLA)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E5E5E0]/70">
                  {overview.currentChannel.categories.map((cat) => (
                    <div key={cat.title} className="space-y-0.5 text-xs">
                      <p className="font-semibold text-[#0D0F12]">{cat.title}</p>
                      <p className="text-[11px] text-[#525866] leading-relaxed">
                        {cat.description}
                      </p>
                      <p className="font-mono text-[10px] text-[#525866]">
                        Subject prefix: {cat.subjectPrefix}
                      </p>
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </div>

          {overview && (
            <div className="pt-3 border-t border-[#E5E5E0]/70 flex flex-wrap items-center gap-4 text-xs">
              <Link
                to={overview.currentChannel.contactPageRoute}
                className="inline-flex items-center gap-1 font-semibold text-[#0D0F12] hover:underline underline-offset-2 whitespace-nowrap"
              >
                <span>View public Contact page</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <Link
                to={overview.currentChannel.helpCentreRoute}
                className="inline-flex items-center gap-1 font-semibold text-[#0D0F12] hover:underline underline-offset-2 whitespace-nowrap"
              >
                <span>View Help Centre FAQs</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}
        </Card>

        <Card padding="md" className="flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h2 className="font-heading text-base font-bold text-[#0D0F12]">
              Separate Operational Queues
            </h2>
            <p className="text-xs text-[#525866] leading-relaxed">
              Counts below come from existing Firestore workflows and are not support tickets.
              No financial or moderation actions are available inside Customer Support.
            </p>

            {loading ? (
              <div className="space-y-2 py-2" aria-busy="true">
                <div className="h-14 rounded bg-[#E5E5E0]/50 animate-pulse" />
                <div className="h-14 rounded bg-[#E5E5E0]/50 animate-pulse" />
              </div>
            ) : overview ? (
              <ul className="divide-y divide-[#E5E5E0]/70">
                {overview.relatedOperationalQueues.map((q) => (
                  <li key={q.key} className="py-3 first:pt-1 last:pb-1 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-xs font-semibold text-[#0D0F12]">{q.label}</span>
                      <span className="font-mono text-base font-bold text-[#0D0F12] tabular-nums">
                        {q.count.toLocaleString('en-NG')}
                        {q.truncated ? '+' : ''}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#525866]">{q.note}</p>
                    <Link
                      to={q.route}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0D0F12] hover:underline underline-offset-2 whitespace-nowrap"
                    >
                      <span>Open queue</span>
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <p className="text-[10px] text-[#525866] pt-2 border-t border-[#E5E5E0]/70">
            Scan cap: {overview?.meta.scanCapPerCollection ?? 500} docs/collection. No real emails
            are sent in sandbox mode.
          </p>
        </Card>
      </div>

      {/* Ticket Directory (honest empty state — zero fake rows or dead buttons) */}
      <Card>
        <CardBody>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E5E0]">
            <div>
              <h2 className="font-heading text-base font-bold text-[#0D0F12]">
                Support Ticket Directory
              </h2>
              <p className="text-xs text-[#525866]">
                Ticket search, filters, assignment, status/priority updates, replies, and internal
                notes require an approved Firestore ticket collection.
              </p>
            </div>
            <Badge tone="neutral">Schema Pending</Badge>
          </div>

          <div className="py-10 text-center max-w-xl mx-auto space-y-2">
            <p className="text-sm font-semibold text-[#0D0F12]">
              No in-app support ticket system is active yet
            </p>
            <p className="text-xs text-[#525866] leading-relaxed">
              HUSTLE HUB currently receives customer requests via email only, so there are no
              stored ticket threads, assignments, or activity records to display. Nonfunctional
              controls and sample tickets are intentionally omitted.
            </p>
          </div>
        </CardBody>
      </Card>

      {/* Capability & Gap Matrix */}
      <Card>
        <CardBody>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5E5E0]">
            <div>
              <h2 className="font-heading text-base font-bold text-[#0D0F12]">
                Supported vs. Unavailable Support Features
              </h2>
              <p className="text-xs text-[#525866]">
                Audit of Phase 4.6 capabilities against the current HUSTLE HUB repository.
              </p>
            </div>

            <div
              className="flex items-center gap-1 p-1 bg-[#F8F8F6] border border-[#E5E5E0] rounded-lg shrink-0"
              role="group"
              aria-label="Filter capabilities"
            >
              {(['all', 'available', 'unavailable'] as const).map((key) => {
                const active = capabilityFilter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCapabilityFilter(key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap capitalize ${
                      active
                        ? 'bg-white text-[#0D0F12] shadow-xs'
                        : 'text-[#525866] hover:text-[#0D0F12]'
                    }`}
                  >
                    {key}
                  </button>
                );
              })}
            </div>
          </div>

          {loading ? (
            <div className="space-y-2 py-3" aria-busy="true">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-10 rounded bg-[#E5E5E0]/50 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto mt-2">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E5E0] text-[#525866]">
                    <th className="py-2.5 pr-4 font-semibold">Capability</th>
                    <th className="py-2.5 pr-4 font-semibold">Status</th>
                    <th className="py-2.5 font-semibold">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]/70">
                  {filteredCapabilities.map((item) => (
                    <tr key={item.key}>
                      <td className="py-2.5 pr-4 font-medium text-[#0D0F12] whitespace-nowrap">
                        {item.label}
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        <Badge tone={item.status === 'available' ? 'emerald' : 'neutral'}>
                          {item.status === 'available' ? 'Available' : 'Unavailable'}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-[#525866] leading-relaxed">{item.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>

      {/* Proposed Minimum Data Model */}
      <Card>
        <CardBody>
          <div className="pb-3 border-b border-[#E5E5E0] space-y-1">
            <h2 className="font-heading text-base font-bold text-[#0D0F12]">
              Proposed Minimum Data Model (Not Yet Created)
            </h2>
            <p className="text-xs text-[#525866]">
              Pending approval before creating collections or updating{' '}
              <span className="font-mono">firestore.rules</span> and{' '}
              <span className="font-mono">firebase-blueprint.json</span>. Internal notes are
              placed in a separate admin-only subcollection so customer-facing queries can never
              expose them.
            </p>
          </div>

          <div className="divide-y divide-[#E5E5E0]/70 mt-1">
            {(overview?.proposedDataModel ?? []).map((col) => {
              const isOpen = expandedCollection === col.collectionPath;
              return (
                <div key={col.collectionPath}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setExpandedCollection((prev) =>
                        prev === col.collectionPath ? '' : col.collectionPath,
                      )
                    }
                    className="w-full py-3.5 text-left flex items-center justify-between gap-4 hover:bg-[#F8F8F6]/70 px-1 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-[#0D0F12]">
                        {col.collectionPath}
                      </p>
                      <p className="text-xs text-[#525866] mt-0.5">{col.purpose}</p>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-[#525866] shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {isOpen && (
                    <div className="pb-4 px-1 space-y-3">
                      <p className="text-[11px] text-[#525866]">
                        <strong className="text-[#0D0F12]">Access boundary:</strong>{' '}
                        {col.accessBoundary}
                      </p>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-[11px]">
                          <thead>
                            <tr className="border-b border-[#E5E5E0] text-[#525866]">
                              <th className="py-1.5 pr-4 font-semibold">Field</th>
                              <th className="py-1.5 pr-4 font-semibold">Type</th>
                              <th className="py-1.5 font-semibold">Notes</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E5E5E0]/60">
                            {col.fields.map((f) => (
                              <tr key={f.name}>
                                <td className="py-1.5 pr-4 font-mono text-[#0D0F12] whitespace-nowrap">
                                  {f.name}
                                </td>
                                <td className="py-1.5 pr-4 font-mono text-[#525866] whitespace-nowrap">
                                  {f.type}
                                </td>
                                <td className="py-1.5 text-[#525866]">{f.note}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {overview && (
            <div className="mt-4 pt-3 border-t border-[#E5E5E0] text-xs text-[#525866]">
              <strong className="text-[#0D0F12]">Explicitly excluded from Customer Support:</strong>{' '}
              {overview.excludedFinancialActions.join(' · ')}.
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
