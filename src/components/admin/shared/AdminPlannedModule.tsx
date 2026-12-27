import { ArrowLeft } from 'lucide-react';
import { Button } from '../../../design-system';
import type { AdminNavItem } from '../navigation';

export interface AdminPlannedModuleProps {
  item: AdminNavItem;
  onReturnToActive: () => void;
}

export function AdminPlannedModule({ item, onReturnToActive }: AdminPlannedModuleProps) {
  const Icon = item.icon;
  return (
    <section
      aria-label={`${item.label} planned module`}
      className="bg-white border border-[#E5E5E0] rounded-xl p-6 sm:p-8"
    >
      <div className="max-w-xl space-y-4">
        <div className="flex items-center gap-2 text-xs text-[#525866]">
          <Icon className="w-4 h-4 text-[#0D0F12]" aria-hidden="true" />
          <span>{item.plannedPhase || 'Upcoming phase'}</span>
          <span aria-hidden="true">·</span>
          <span>Scheduled module</span>
        </div>

        <h2 className="font-heading text-xl font-bold text-[#0D0F12] tracking-tight">
          {item.label} workspace is scheduled for {item.plannedPhase || 'a future milestone'}
        </h2>

        <p className="text-sm text-[#525866] leading-relaxed">{item.description}</p>

        <p className="text-xs text-[#525866] leading-relaxed">
          This dedicated directory has not been built yet. Existing overview, user, subscription,
          supplier, product, finance, refund, withdrawal, ledger adjustment, referral, support, and
          audit log tools remain available in the sidebar.
        </p>

        <div className="pt-2">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
            onClick={onReturnToActive}
          >
            Back to Active Queues
          </Button>
        </div>
      </div>
    </section>
  );
}
