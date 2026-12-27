export { AdminSectionHeader, type AdminSectionHeaderProps } from './AdminSectionHeader';
export { AdminPlannedModule, type AdminPlannedModuleProps } from './AdminPlannedModule';

export interface AdminModuleDescriptor {
  id: string;
  label: string;
  plannedMilestone: string;
}
