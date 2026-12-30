import {
  ASSET_CONDITION_LABELS,
  ASSET_STATUS_LABELS,
  LOCATION_TYPE_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  TASK_STATUS_LABELS,
  TRANSFER_STATUS_LABELS,
  VEHICLE_STATUS_LABELS,
  ZONE_STATUS_LABELS,
  type AssetCondition,
  type AssetStatus,
  type ItemPriority,
  type ItemStatus,
  type LocationType,
  type TaskStatus,
  type TransferStatus,
  type VehicleStatus,
  type ZoneInstallationStatus,
} from '../types/fitout';

const statusStyles: Record<ItemStatus, string> = {
  owned: 'border-[#89917A]/35 bg-[#89917A]/15 text-[#4b523f]',
  partially_acquired: 'border-amber-500/30 bg-amber-500/10 text-amber-800',
  ordered: 'border-sky-600/25 bg-sky-500/10 text-sky-800',
  not_acquired: 'border-[#161819]/10 bg-[#F0F0ED] text-[#5C5E5B]',
  not_required: 'border-[#161819]/8 bg-[#F0F0ED]/60 text-[#848682]',
};

const priorityStyles: Record<ItemPriority, string> = {
  essential: 'border-[#161819]/20 bg-[#161819] text-white',
  important: 'border-[#89917A]/35 bg-[#89917A]/15 text-[#4b523f]',
  advanced: 'border-[#161819]/10 bg-[#F0F0ED] text-[#5C5E5B]',
};

const zoneStyles: Record<ZoneInstallationStatus, string> = {
  not_started: 'border-[#161819]/10 bg-[#F0F0ED] text-[#5C5E5B]',
  in_progress: 'border-amber-500/30 bg-amber-500/10 text-amber-800',
  installed: 'border-sky-600/25 bg-sky-500/10 text-sky-800',
  verified: 'border-[#89917A]/35 bg-[#89917A]/15 text-[#4b523f]',
};

const taskStyles: Record<TaskStatus, string> = {
  pending: 'border-[#161819]/10 bg-[#F0F0ED] text-[#5C5E5B]',
  in_progress: 'border-amber-500/30 bg-amber-500/10 text-amber-800',
  completed: 'border-[#89917A]/35 bg-[#89917A]/15 text-[#4b523f]',
  blocked: 'border-rose-500/30 bg-rose-500/10 text-rose-700',
};

const assetStatusStyles: Record<AssetStatus, string> = {
  in_stock: 'border-[#89917A]/35 bg-[#89917A]/15 text-[#4b523f]',
  available: 'border-[#89917A]/35 bg-[#89917A]/15 text-[#4b523f]',
  assigned: 'border-sky-600/25 bg-sky-500/10 text-sky-800',
  in_transit: 'border-amber-500/30 bg-amber-500/10 text-amber-800',
  under_maintenance: 'border-amber-500/30 bg-amber-500/10 text-amber-800',
  awaiting_repair: 'border-rose-500/30 bg-rose-500/10 text-rose-700',
  lost: 'border-rose-500/40 bg-rose-500/15 text-rose-800',
  retired: 'border-[#161819]/10 bg-[#F0F0ED] text-[#848682]',
  disposed: 'border-[#161819]/10 bg-[#F0F0ED] text-[#848682]',
};

const conditionStyles: Record<AssetCondition, string> = {
  new: 'border-[#89917A]/35 bg-[#89917A]/15 text-[#4b523f]',
  excellent: 'border-[#89917A]/30 bg-[#89917A]/10 text-[#4b523f]',
  good: 'border-[#161819]/10 bg-[#F0F0ED] text-[#161819]/80',
  fair: 'border-amber-500/30 bg-amber-500/10 text-amber-800',
  poor: 'border-rose-500/30 bg-rose-500/10 text-rose-700',
  damaged: 'border-rose-500/40 bg-rose-500/15 text-rose-800',
};

const transferStyles: Record<TransferStatus, string> = {
  draft: 'border-[#161819]/10 bg-[#F0F0ED] text-[#5C5E5B]',
  in_transit: 'border-amber-500/30 bg-amber-500/10 text-amber-800',
  completed: 'border-[#89917A]/35 bg-[#89917A]/15 text-[#4b523f]',
  cancelled: 'border-rose-500/30 bg-rose-500/10 text-rose-700',
};

const vehicleStyles: Record<VehicleStatus, string> = {
  operational: 'border-[#89917A]/35 bg-[#89917A]/15 text-[#4b523f]',
  fitout_in_progress: 'border-amber-500/30 bg-amber-500/10 text-amber-800',
  maintenance: 'border-amber-500/30 bg-amber-500/10 text-amber-800',
  off_road: 'border-rose-500/30 bg-rose-500/10 text-rose-700',
  retired: 'border-[#161819]/10 bg-[#F0F0ED] text-[#848682]',
};

export function StatusBadge({ status }: { status: ItemStatus }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-normal tracking-wide border rounded-full ${statusStyles[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: ItemPriority }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-normal tracking-wide border rounded-full ${priorityStyles[priority]}`}>
      {PRIORITY_LABELS[priority]}
    </span>
  );
}

export function ZoneStatusBadge({ status }: { status: ZoneInstallationStatus }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-normal tracking-wide border rounded-full ${zoneStyles[status]}`}>
      {ZONE_STATUS_LABELS[status]}
    </span>
  );
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-normal tracking-wide border rounded-full ${taskStyles[status]}`}>
      {TASK_STATUS_LABELS[status]}
    </span>
  );
}

export function AssetStatusBadge({ status }: { status: AssetStatus }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-normal tracking-wide border rounded-full ${assetStatusStyles[status]}`}>
      {ASSET_STATUS_LABELS[status]}
    </span>
  );
}

export function AssetConditionBadge({ condition }: { condition: AssetCondition }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-normal tracking-wide border rounded-full ${conditionStyles[condition]}`}>
      {ASSET_CONDITION_LABELS[condition]}
    </span>
  );
}

export function TransferStatusBadge({ status }: { status: TransferStatus }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-normal tracking-wide border rounded-full ${transferStyles[status]}`}>
      {TRANSFER_STATUS_LABELS[status]}
    </span>
  );
}

export function VehicleStatusBadge({ status }: { status: VehicleStatus }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-normal tracking-wide border rounded-full ${vehicleStyles[status]}`}>
      {VEHICLE_STATUS_LABELS[status]}
    </span>
  );
}

export function LocationTypeBadge({ type }: { type: LocationType }) {
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 text-[10px] uppercase tracking-wider border border-[#161819]/10 bg-[#F0F0ED] text-[#5C5E5B] rounded-full">
      {LOCATION_TYPE_LABELS[type]}
    </span>
  );
}
