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
  owned: 'border-[#89917A]/50 bg-[#89917A]/15 text-[#c7d0b8]',
  partially_acquired: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
  ordered: 'border-sky-400/40 bg-sky-400/10 text-sky-200',
  not_acquired: 'border-[#3a3e40] bg-[#202324] text-[#F4F4F0]/75',
  not_required: 'border-[#292C2D] bg-[#161819] text-[#F4F4F0]/40',
};

const priorityStyles: Record<ItemPriority, string> = {
  essential: 'border-[#F4F4F0]/35 bg-[#F4F4F0]/10 text-[#F4F4F0]',
  important: 'border-[#89917A]/40 bg-[#89917A]/10 text-[#c7d0b8]',
  advanced: 'border-[#3a3e40] bg-[#202324] text-[#F4F4F0]/65',
};

const zoneStyles: Record<ZoneInstallationStatus, string> = {
  not_started: 'border-[#3a3e40] bg-[#202324] text-[#F4F4F0]/70',
  in_progress: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
  installed: 'border-sky-400/40 bg-sky-400/10 text-sky-200',
  verified: 'border-[#89917A]/50 bg-[#89917A]/15 text-[#c7d0b8]',
};

const taskStyles: Record<TaskStatus, string> = {
  pending: 'border-[#3a3e40] bg-[#202324] text-[#F4F4F0]/75',
  in_progress: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
  completed: 'border-[#89917A]/50 bg-[#89917A]/15 text-[#c7d0b8]',
  blocked: 'border-rose-500/40 bg-rose-500/10 text-rose-200',
};

const assetStatusStyles: Record<AssetStatus, string> = {
  in_stock: 'border-[#89917A]/50 bg-[#89917A]/15 text-[#c7d0b8]',
  available: 'border-[#89917A]/50 bg-[#89917A]/15 text-[#c7d0b8]',
  assigned: 'border-sky-400/40 bg-sky-400/10 text-sky-200',
  in_transit: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
  under_maintenance: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
  awaiting_repair: 'border-rose-500/40 bg-rose-500/10 text-rose-200',
  lost: 'border-rose-500/60 bg-rose-500/20 text-rose-200',
  retired: 'border-[#3a3e40] bg-[#161819] text-[#F4F4F0]/45',
  disposed: 'border-[#3a3e40] bg-[#161819] text-[#F4F4F0]/40',
};

const conditionStyles: Record<AssetCondition, string> = {
  new: 'border-[#89917A]/50 bg-[#89917A]/15 text-[#c7d0b8]',
  excellent: 'border-[#89917A]/40 bg-[#89917A]/10 text-[#c7d0b8]',
  good: 'border-[#3a3e40] bg-[#202324] text-[#F4F4F0]/80',
  fair: 'border-amber-500/35 bg-amber-500/10 text-amber-200',
  poor: 'border-rose-500/35 bg-rose-500/10 text-rose-200',
  damaged: 'border-rose-500/50 bg-rose-500/20 text-rose-200',
};

const transferStyles: Record<TransferStatus, string> = {
  draft: 'border-[#3a3e40] bg-[#202324] text-[#F4F4F0]/75',
  in_transit: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
  completed: 'border-[#89917A]/50 bg-[#89917A]/15 text-[#c7d0b8]',
  cancelled: 'border-rose-500/40 bg-rose-500/10 text-rose-200',
};

const vehicleStyles: Record<VehicleStatus, string> = {
  operational: 'border-[#89917A]/50 bg-[#89917A]/15 text-[#c7d0b8]',
  fitout_in_progress: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
  maintenance: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
  off_road: 'border-rose-500/40 bg-rose-500/10 text-rose-200',
  retired: 'border-[#3a3e40] bg-[#161819] text-[#F4F4F0]/45',
};

export function StatusBadge({ status }: { status: ItemStatus }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium tracking-wide border rounded-sm ${statusStyles[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: ItemPriority }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium tracking-wide border rounded-sm ${priorityStyles[priority]}`}>
      {PRIORITY_LABELS[priority]}
    </span>
  );
}

export function ZoneStatusBadge({ status }: { status: ZoneInstallationStatus }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium tracking-wide border rounded-sm ${zoneStyles[status]}`}>
      {ZONE_STATUS_LABELS[status]}
    </span>
  );
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium tracking-wide border rounded-sm ${taskStyles[status]}`}>
      {TASK_STATUS_LABELS[status]}
    </span>
  );
}

export function AssetStatusBadge({ status }: { status: AssetStatus }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium tracking-wide border rounded-sm ${assetStatusStyles[status]}`}>
      {ASSET_STATUS_LABELS[status]}
    </span>
  );
}

export function AssetConditionBadge({ condition }: { condition: AssetCondition }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium tracking-wide border rounded-sm ${conditionStyles[condition]}`}>
      {ASSET_CONDITION_LABELS[condition]}
    </span>
  );
}

export function TransferStatusBadge({ status }: { status: TransferStatus }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium tracking-wide border rounded-sm ${transferStyles[status]}`}>
      {TRANSFER_STATUS_LABELS[status]}
    </span>
  );
}

export function VehicleStatusBadge({ status }: { status: VehicleStatus }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium tracking-wide border rounded-sm ${vehicleStyles[status]}`}>
      {VEHICLE_STATUS_LABELS[status]}
    </span>
  );
}

export function LocationTypeBadge({ type }: { type: LocationType }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 text-[10px] uppercase tracking-wider border border-[#3a3e40] bg-[#161819] text-[#F4F4F0]/75 rounded-sm">
      {LOCATION_TYPE_LABELS[type]}
    </span>
  );
}
