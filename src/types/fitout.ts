export type ItemStatus =
  | 'not_acquired'
  | 'partially_acquired'
  | 'owned'
  | 'ordered'
  | 'not_required';

export type ItemPriority = 'essential' | 'important' | 'advanced';

export type ZoneInstallationStatus =
  | 'not_started'
  | 'in_progress'
  | 'installed'
  | 'verified';

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'blocked';

export type PurchaseStatus =
  | 'ordered'
  | 'partially_received'
  | 'received'
  | 'cancelled';

export interface FitoutCategory {
  id: string;
  code: string;
  name: string;
  description: string | null;
  sort_order: number;
  created_at: string;
}

export interface FitoutZone {
  id: string;
  code: string;
  name: string;
  description: string | null;
  installation_status: ZoneInstallationStatus;
  storage_notes: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface FitoutSupplier {
  id: string;
  name: string;
  website: string | null;
  account_reference: string | null;
  contact_info: string | null;
  purchasing_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface FitoutItem {
  id: string;
  name: string;
  description: string | null;
  category_id: string;
  subcategory: string | null;
  manufacturer: string | null;
  model_sku: string | null;
  required_qty: number;
  owned_qty: number;
  ordered_qty: number;
  outstanding_qty: number;
  status: ItemStatus;
  priority: ItemPriority;
  estimated_unit_price: number | null;
  actual_unit_price: number | null;
  supplier_id: string | null;
  supplier_url: string | null;
  zone_id: string | null;
  storage_location: string | null;
  purchase_date: string | null;
  notes: string | null;
  image_url: string | null;
  is_consumable: boolean;
  is_specialist: boolean;
  created_at: string;
  updated_at: string;
}

export interface FitoutPurchaseRecord {
  id: string;
  item_id: string;
  supplier_id: string | null;
  quantity: number;
  received_qty: number;
  unit_price: number;
  purchase_status: PurchaseStatus;
  order_reference: string | null;
  purchase_date: string;
  received_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface FitoutTask {
  id: string;
  title: string;
  zone_id: string | null;
  priority: ItemPriority;
  status: TaskStatus;
  target_date: string | null;
  completion_date: string | null;
  notes: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export const STATUS_LABELS: Record<ItemStatus, string> = {
  not_acquired: 'Not acquired',
  partially_acquired: 'Partially acquired',
  owned: 'Owned',
  ordered: 'Ordered',
  not_required: 'Not required',
};

export const PRIORITY_LABELS: Record<ItemPriority, string> = {
  essential: 'Essential',
  important: 'Important',
  advanced: 'Advanced',
};

export const ZONE_STATUS_LABELS: Record<ZoneInstallationStatus, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  installed: 'Installed',
  verified: 'Verified',
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  pending: 'Pending',
  in_progress: 'In progress',
  completed: 'Completed',
  blocked: 'Blocked',
};

export function calcOutstanding(item: Pick<FitoutItem, 'required_qty' | 'owned_qty' | 'ordered_qty' | 'status'>): number {
  if (item.status === 'not_required') return 0;
  return Math.max(0, item.required_qty - item.owned_qty - item.ordered_qty);
}

export function deriveStatus(
  requiredQty: number,
  ownedQty: number,
  orderedQty: number,
  currentStatus: ItemStatus
): ItemStatus {
  if (currentStatus === 'not_required') return 'not_required';
  if (requiredQty > 0 && ownedQty >= requiredQty) return 'owned';
  if (ownedQty > 0) return 'partially_acquired';
  if (orderedQty > 0) return 'ordered';
  return 'not_acquired';
}

export function formatGBP(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—';
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
