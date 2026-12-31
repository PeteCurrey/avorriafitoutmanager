import type { Offer } from '../lib/sam/contract';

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

export type LocationType =
  | 'mobile_workshop'
  | 'warehouse'
  | 'main_workshop'
  | 'storage_unit'
  | 'office'
  | 'supplier'
  | 'other';

export type LocationStatus = 'active' | 'inactive';

export type VehicleStatus =
  | 'operational'
  | 'fitout_in_progress'
  | 'maintenance'
  | 'off_road'
  | 'retired';

export type AssetStatus =
  | 'in_stock'
  | 'available'
  | 'assigned'
  | 'in_transit'
  | 'under_maintenance'
  | 'awaiting_repair'
  | 'lost'
  | 'retired'
  | 'disposed';

export type AssetCondition =
  | 'new'
  | 'excellent'
  | 'good'
  | 'fair'
  | 'poor'
  | 'damaged';

export type MaintenanceStatus = 'ok' | 'due_soon' | 'overdue' | 'in_repair';
export type MaintenanceType = 'inspection' | 'calibration' | 'repair' | 'service';
export type DocumentType =
  | 'receipt'
  | 'warranty'
  | 'manual'
  | 'service_record'
  | 'inspection_cert'
  | 'calibration_cert'
  | 'other';

export type TransferStatus = 'draft' | 'in_transit' | 'completed' | 'cancelled';

export type StockAdjustmentReason =
  | 'increase'
  | 'decrease'
  | 'correction'
  | 'damaged'
  | 'missing'
  | 'received'
  | 'write_off'
  | 'stocktake';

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
  /** The order it was placed on, if it came from one. */
  order_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface FitoutOrder {
  id: string;
  number: number;
  supplier_id: string | null;
  supplier_name: string;
  status: 'draft' | 'placed';
  order_reference: string | null;
  placed_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type PriceSource = 'web' | 'last_paid' | 'estimate' | 'owner';

export interface FitoutOrderLine {
  id: string;
  order_id: string;
  item_id: string;
  product_name: string | null;
  sku: string | null;
  quantity: number;
  unit_price: number | null;
  price_source: PriceSource;
  url: string | null;
  note: string | null;
  offers: Offer[];
  checked_at: string | null;
  created_at: string;
}

export interface FitoutAiSettings {
  id: boolean;
  model: string;
  notes: string;
  daily_cap_pence: number;
  monthly_cap_pence: number;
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

export interface FitoutLocation {
  id: string;
  name: string;
  location_type: LocationType;
  reference_code: string;
  description: string | null;
  address: string | null;
  status: LocationStatus;
  responsible_person: string | null;
  notes: string | null;
  parent_location_id: string | null;
  qr_code: string | null;
  created_at: string;
  updated_at: string;
}

export interface FitoutVehicle {
  id: string;
  location_id: string;
  vehicle_name: string;
  vehicle_reference: string;
  registration_number: string | null;
  vehicle_type: string;
  make_model: string | null;
  vehicle_status: VehicleStatus;
  assigned_engineer: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface FitoutVehicleReadinessItem {
  id: string;
  vehicle_id: string;
  title: string;
  category_id: string | null;
  required_qty: number;
  is_essential: boolean;
  notes: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface FitoutAsset {
  id: string;
  asset_tag: string;
  name: string;
  item_id: string | null;
  category_id: string | null;
  manufacturer: string | null;
  model: string | null;
  serial_number: string | null;
  purchase_date: string | null;
  purchase_cost: number | null;
  current_estimated_value: number | null;
  supplier_id: string | null;
  warranty_expiry: string | null;
  current_location_id: string | null;
  assigned_person: string | null;
  status: AssetStatus;
  condition: AssetCondition;
  purchase_record_id: string | null;
  qr_code: string | null;
  image_url: string | null;
  additional_images: string[];
  notes: string | null;
  inspection_frequency_days: number | null;
  last_inspection_date: string | null;
  next_inspection_date: string | null;
  maintenance_status: MaintenanceStatus;
  created_at: string;
  updated_at: string;
}

export interface FitoutAssetMaintenance {
  id: string;
  asset_id: string;
  maintenance_type: MaintenanceType;
  performed_date: string;
  next_due_date: string | null;
  performed_by: string | null;
  cost: number | null;
  status: 'completed' | 'scheduled' | 'in_progress';
  notes: string | null;
  created_at: string;
}

export interface FitoutAssetDocument {
  id: string;
  asset_id: string;
  title: string;
  doc_type: DocumentType;
  file_url: string;
  storage_path: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  uploaded_by: string | null;
  created_at: string;
}

export interface FitoutLocationStock {
  id: string;
  item_id: string;
  location_id: string;
  quantity_on_hand: number;
  quantity_reserved: number;
  min_stock_level: number;
  reorder_qty: number;
  updated_at: string;
}

export interface FitoutTransfer {
  id: string;
  transfer_ref: string;
  source_location_id: string;
  destination_location_id: string;
  status: TransferStatus;
  carried_out_by: string | null;
  notes: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FitoutTransferItem {
  id: string;
  transfer_id: string;
  asset_id: string | null;
  item_id: string | null;
  quantity: number;
  notes: string | null;
  created_at: string;
}

export interface FitoutMovementHistory {
  id: string;
  transfer_id: string | null;
  transfer_ref: string | null;
  asset_id: string | null;
  item_id: string | null;
  source_location_id: string | null;
  destination_location_id: string | null;
  quantity: number;
  responsible_person: string | null;
  previous_status: string | null;
  new_status: string | null;
  movement_type: 'transfer' | 'assignment' | 'stock_adjustment' | 'stocktake';
  notes: string | null;
  occurred_at: string;
}

export interface FitoutStockAdjustment {
  id: string;
  item_id: string;
  location_id: string;
  previous_qty: number;
  adjustment_qty: number;
  new_qty: number;
  reason: StockAdjustmentReason;
  notes: string | null;
  adjusted_by: string | null;
  created_at: string;
}

export interface FitoutStocktake {
  id: string;
  location_id: string;
  status: 'in_progress' | 'completed' | 'cancelled';
  started_by: string | null;
  confirmed_by: string | null;
  notes: string | null;
  started_at: string;
  completed_at: string | null;
}

export interface FitoutStocktakeLine {
  id: string;
  stocktake_id: string;
  item_id: string;
  expected_qty: number;
  counted_qty: number;
  discrepancy: number;
  applied: boolean;
  notes: string | null;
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

export const LOCATION_TYPE_LABELS: Record<LocationType, string> = {
  mobile_workshop: 'Mobile Workshop / Van',
  warehouse: 'Warehouse',
  main_workshop: 'Main Workshop',
  storage_unit: 'Storage Unit',
  office: 'Office',
  supplier: 'Supplier',
  other: 'Other',
};

export const VEHICLE_STATUS_LABELS: Record<VehicleStatus, string> = {
  operational: 'Operational',
  fitout_in_progress: 'Fitout in Progress',
  maintenance: 'Maintenance',
  off_road: 'Off Road',
  retired: 'Retired',
};

export const ASSET_STATUS_LABELS: Record<AssetStatus, string> = {
  in_stock: 'In Stock',
  available: 'Available',
  assigned: 'Assigned',
  in_transit: 'In Transit',
  under_maintenance: 'Under Maintenance',
  awaiting_repair: 'Awaiting Repair',
  lost: 'Lost',
  retired: 'Retired',
  disposed: 'Disposed',
};

export const ASSET_CONDITION_LABELS: Record<AssetCondition, string> = {
  new: 'New',
  excellent: 'Excellent',
  good: 'Good',
  fair: 'Fair',
  poor: 'Poor',
  damaged: 'Damaged',
};

export const TRANSFER_STATUS_LABELS: Record<TransferStatus, string> = {
  draft: 'Draft',
  in_transit: 'In Transit',
  completed: 'Completed',
  cancelled: 'Cancelled',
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

/**
 * Quantities that make a chosen status true, so "Mark owned" really does mean owned.
 * `openOrderQty` is what is still due on recorded purchases, which must stay on order.
 */
export function quantitiesForStatus(
  item: Pick<FitoutItem, 'required_qty' | 'owned_qty' | 'ordered_qty'>,
  status: ItemStatus,
  openOrderQty: number
): Pick<FitoutItem, 'owned_qty' | 'ordered_qty' | 'status'> {
  let owned = item.owned_qty;
  let ordered = item.ordered_qty;
  if (status === 'not_required') return { owned_qty: owned, ordered_qty: ordered, status };
  if (status === 'owned') {
    owned = Math.max(owned, item.required_qty, 1);
    ordered = openOrderQty;
  } else if (status === 'ordered') {
    ordered = Math.max(ordered, item.required_qty - owned);
  } else if (status === 'not_acquired') {
    owned = 0;
    ordered = openOrderQty;
  }
  return {
    owned_qty: owned,
    ordered_qty: ordered,
    status: status === 'owned' ? 'owned' : deriveStatus(item.required_qty, owned, ordered, 'not_acquired'),
  };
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
