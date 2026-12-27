import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Badge, Card, CardBody, CardHeader } from '../../../design-system';
import {
  buildAdminReadinessSummary,
  type AdminImplementationStatus,
  type AdminLaunchCheckStatus,
  type AdminOperationalReadiness,
} from '../../../lib/adminReadiness';

function implTone(status: AdminImplementationStatus): 'emerald' | 'yellow' | 'neutral' {
  if (status === 'implemented') return 'emerald';
  if (status === 'partial') return 'yellow';
  return 'neutral';
}

function implLabel(status: AdminImplementationStatus): string {
  if (status === 'implemented') return 'Implemented';
  if (status === 'partial') return 'Partial';
  return 'Not implemented';
}

function readinessLabel(status: AdminOperationalReadiness): string {
  switch (status) {
    case 'sandbox_only':
      return 'Sandbox only';
    case 'pending_verification':
      return 'Pending verification';
    case 'not_connected':
      return 'Not connected';
    case 'deferred':
      return 'Deferred';
  }
}

function checklistTone(status: AdminLaunchCheckStatus): 'red' | 'yellow' | 'neutral' {
  if (status === 'outstanding') return 'red';
  if (status === 'sandbox_only') return 'yellow';
  return 'neutral';
}

function checklistLabel(status: AdminLaunchCheckStatus): string {
  if (status === 'outstanding') return 'Outstanding';
  if (status === 'sandbox_only') return 'Sandbox only';
  return 'Pending review';
}

export function AdminReadinessSummary() {
  const [checklistOpen, setChecklistOpen] = useState(false);
  const summary = buildAdminReadinessSummary();

  return (
    <Card>
      <CardHeader
        title="Control Centre Readiness Summary"
        description={`${summary.implementedModuleCount} admin modules implemented · ${summary.deferredModuleCount} dedicated module deferred (/admin/orders). Implementation status is distinct from live operational readiness.`}
        action={<Badge tone="yellow">Not production-ready</Badge>}
      />
      <CardBody>
        <div className="divide-y divide-[#E5E5E0]/70">
          {summary.items.map((item) => (
            <div
              key={item.key}
              className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-semibold text-[#0D0F12]">{item.label}</p>
                <p className="text-[11px] text-[#525866] leading-relaxed">{item.summary}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0 text-[11px] whitespace-nowrap">
                <Badge tone={implTone(item.implementationStatus)}>
                  {implLabel(item.implementationStatus)}
                </Badge>
                <span className="text-[#525866]">· {readinessLabel(item.operationalReadiness)}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 pt-3 border-t border-[#E5E5E0]">
          <button
            type="button"
            aria-expanded={checklistOpen}
            onClick={() => setChecklistOpen((open) => !open)}
            className="w-full flex items-center justify-between gap-3 text-left text-xs font-semibold text-[#0D0F12] hover:text-[#0D0F12]/80 cursor-pointer py-1"
          >
            <span>Launch-readiness checklist ({summary.launchChecklist.length} open items)</span>
            <ChevronDown
              className={`w-4 h-4 text-[#525866] shrink-0 transition-transform duration-150 ${
                checklistOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {checklistOpen && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E5E0] text-[#525866]">
                    <th className="py-2 pr-4 font-semibold">Launch item</th>
                    <th className="py-2 pr-4 font-semibold">Status</th>
                    <th className="py-2 pr-4 font-semibold">Evidence available</th>
                    <th className="py-2 font-semibold">Still outstanding</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]/70">
                  {summary.launchChecklist.map((entry) => (
                    <tr key={entry.key} className="align-top">
                      <td className="py-2.5 pr-4 font-medium text-[#0D0F12] whitespace-nowrap">
                        {entry.title}
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        <Badge tone={checklistTone(entry.status)}>
                          {checklistLabel(entry.status)}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-4 text-[11px] text-[#525866] leading-relaxed min-w-[200px]">
                        {entry.evidence}
                      </td>
                      <td className="py-2.5 text-[11px] text-[#0D0F12] leading-relaxed min-w-[220px]">
                        {entry.outstanding}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
