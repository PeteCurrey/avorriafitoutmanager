import { useCallback, useEffect, useMemo, useState } from 'react';
import { OWNER_EMAIL, supabase } from '../lib/supabase';
import {
  calcOutstanding,
  deriveStatus,
  type FitoutAsset,
  type FitoutAssetDocument,
  type FitoutAssetMaintenance,
  type FitoutCategory,
  type FitoutItem,
  type FitoutLocation,
  type FitoutLocationStock,
  type FitoutMovementHistory,
  type FitoutPurchaseRecord,
  type FitoutStockAdjustment,
  type FitoutStocktake,
  type FitoutStocktakeLine,
  type FitoutSupplier,
  type FitoutTask,
  type FitoutTransfer,
  type FitoutTransferItem,
  type FitoutVehicle,
  type FitoutVehicleReadinessItem,
  type FitoutZone,
  type ItemStatus,
  type StockAdjustmentReason,
  type TransferStatus,
} from '../types/fitout';

export interface OperationalAlert {
  id: string;
  severity: 'critical' | 'warning';
  title: string;
  detail: string;
  target: 'assets' | 'transfers' | 'stocktake' | 'locations';
}

export interface DashboardMetrics {
  totalRecords: number;
  activeRecords: number;
  totalRequiredQty: number;
  totalOwnedQty: number;
  itemsOwned: number;
  itemsPartiallyOwned: number;
  itemsNotAcquired: number;
  itemsOrdered: number;
  itemsNotRequired: number;
  essentialOutstandingCount: number;
  estimatedTotalBudget: number;
  estimatedOutstandingCost: number;
  actualExpenditure: number;
  completionPct: number;
  tasksTotal: number;
  tasksCompleted: number;
  totalAssets: number;
  totalAssetValue: number;
  activeLocationsCount: number;
  vehiclesCount: number;
  openTransfersCount: number;
}

export function useFitoutData(enabled: boolean) {
  const [categories, setCategories] = useState<FitoutCategory[]>([]);
  const [zones, setZones] = useState<FitoutZone[]>([]);
  const [suppliers, setSuppliers] = useState<FitoutSupplier[]>([]);
  const [items, setItems] = useState<FitoutItem[]>([]);
  const [purchases, setPurchases] = useState<FitoutPurchaseRecord[]>([]);
  const [tasks, setTasks] = useState<FitoutTask[]>([]);

  // Stage 2-7 Asset & Location state
  const [locations, setLocations] = useState<FitoutLocation[]>([]);
  const [vehicles, setVehicles] = useState<FitoutVehicle[]>([]);
  const [readinessItems, setReadinessItems] = useState<FitoutVehicleReadinessItem[]>([]);
  const [assets, setAssets] = useState<FitoutAsset[]>([]);
  const [maintenance, setMaintenance] = useState<FitoutAssetMaintenance[]>([]);
  const [documents, setDocuments] = useState<FitoutAssetDocument[]>([]);
  const [locationStock, setLocationStock] = useState<FitoutLocationStock[]>([]);
  const [transfers, setTransfers] = useState<FitoutTransfer[]>([]);
  const [transferItems, setTransferItems] = useState<FitoutTransferItem[]>([]);
  const [movements, setMovements] = useState<FitoutMovementHistory[]>([]);
  const [adjustments, setAdjustments] = useState<FitoutStockAdjustment[]>([]);
  const [stocktakes, setStocktakes] = useState<FitoutStocktake[]>([]);
  const [stocktakeLines, setStocktakeLines] = useState<FitoutStocktakeLine[]>([]);
  const [assetModuleReady, setAssetModuleReady] = useState(true);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setError(null);
    try {
      const [catRes, zoneRes, supRes, itemRes, purRes, taskRes] = await Promise.all([
        supabase.from('fitout_categories').select('*').order('sort_order', { ascending: true }),
        supabase.from('fitout_zones').select('*').order('sort_order', { ascending: true }),
        supabase.from('fitout_suppliers').select('*').order('name', { ascending: true }),
        supabase.from('fitout_items').select('*').order('updated_at', { ascending: false }),
        supabase.from('fitout_purchase_records').select('*').order('purchase_date', { ascending: false }),
        supabase.from('fitout_tasks').select('*').order('sort_order', { ascending: true }),
      ]);

      const firstError =
        catRes.error || zoneRes.error || supRes.error || itemRes.error || purRes.error || taskRes.error;
      if (firstError) throw firstError;

      setCategories((catRes.data ?? []) as FitoutCategory[]);
      setZones((zoneRes.data ?? []) as FitoutZone[]);
      setSuppliers((supRes.data ?? []) as FitoutSupplier[]);
      setItems((itemRes.data ?? []) as FitoutItem[]);
      setPurchases((purRes.data ?? []) as FitoutPurchaseRecord[]);
      setTasks((taskRes.data ?? []) as FitoutTask[]);

      // Load extended Location, Asset, Transfer, and Stock tables
      const [
        locRes,
        vehRes,
        readyRes,
        assetRes,
        maintRes,
        docRes,
        stockRes,
        trfRes,
        trfItemRes,
        movRes,
        adjRes,
        stRes,
        stlRes,
      ] = await Promise.all([
        supabase.from('fitout_locations').select('*').order('name', { ascending: true }),
        supabase.from('fitout_vehicles').select('*').order('vehicle_name', { ascending: true }),
        supabase.from('fitout_vehicle_readiness_items').select('*').order('sort_order', { ascending: true }),
        supabase.from('fitout_assets').select('*').order('updated_at', { ascending: false }),
        supabase.from('fitout_asset_maintenance').select('*').order('performed_date', { ascending: false }),
        supabase.from('fitout_asset_documents').select('*').order('created_at', { ascending: false }),
        supabase.from('fitout_location_stock').select('*'),
        supabase.from('fitout_transfers').select('*').order('created_at', { ascending: false }),
        supabase.from('fitout_transfer_items').select('*'),
        supabase.from('fitout_movement_history').select('*').order('occurred_at', { ascending: false }).limit(250),
        supabase.from('fitout_stock_adjustments').select('*').order('created_at', { ascending: false }).limit(150),
        supabase.from('fitout_stocktakes').select('*').order('started_at', { ascending: false }),
        supabase.from('fitout_stocktake_lines').select('*'),
      ]);

      const extErr = locRes.error || vehRes.error || assetRes.error;
      if (extErr) {
        // Migration 0003 not yet applied in Supabase
        setAssetModuleReady(false);
      } else {
        setAssetModuleReady(true);
        setLocations((locRes.data ?? []) as FitoutLocation[]);
        setVehicles((vehRes.data ?? []) as FitoutVehicle[]);
        setReadinessItems((readyRes.data ?? []) as FitoutVehicleReadinessItem[]);
        setAssets((assetRes.data ?? []) as FitoutAsset[]);
        setMaintenance((maintRes.data ?? []) as FitoutAssetMaintenance[]);
        setDocuments((docRes.data ?? []) as FitoutAssetDocument[]);
        setLocationStock((stockRes.data ?? []) as FitoutLocationStock[]);
        setTransfers((trfRes.data ?? []) as FitoutTransfer[]);
        setTransferItems((trfItemRes.data ?? []) as FitoutTransferItem[]);
        setMovements((movRes.data ?? []) as FitoutMovementHistory[]);
        setAdjustments((adjRes.data ?? []) as FitoutStockAdjustment[]);
        setStocktakes((stRes.data ?? []) as FitoutStocktake[]);
        setStocktakeLines((stlRes.data ?? []) as FitoutStocktakeLine[]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workshop data.');
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (enabled) {
      void refresh();
    }
  }, [enabled, refresh]);

  const metrics: DashboardMetrics = useMemo(() => {
    const activeItems = items.filter((i) => i.status !== 'not_required');
    const totalRequiredQty = activeItems.reduce((sum, i) => sum + i.required_qty, 0);
    const totalOwnedQty = activeItems.reduce((sum, i) => sum + Math.min(i.owned_qty, i.required_qty), 0);

    const itemsOwned = items.filter((i) => i.status === 'owned').length;
    const itemsPartiallyOwned = items.filter((i) => i.status === 'partially_acquired').length;
    const itemsNotAcquired = items.filter((i) => i.status === 'not_acquired').length;
    const itemsOrdered = items.filter((i) => i.status === 'ordered').length;
    const itemsNotRequired = items.filter((i) => i.status === 'not_required').length;

    const essentialOutstandingCount = activeItems.filter(
      (i) => i.priority === 'essential' && calcOutstanding(i) > 0
    ).length;

    const estimatedTotalBudget = activeItems.reduce(
      (sum, i) => sum + i.required_qty * (Number(i.estimated_unit_price) || 0),
      0
    );

    const estimatedOutstandingCost = activeItems.reduce(
      (sum, i) => sum + calcOutstanding(i) * (Number(i.estimated_unit_price) || 0),
      0
    );

    const purchaseItemIds = new Set(
      purchases.filter((p) => p.purchase_status !== 'cancelled').map((p) => p.item_id)
    );
    const purchaseSpend = purchases
      .filter((p) => p.purchase_status !== 'cancelled')
      .reduce((sum, p) => sum + p.quantity * Number(p.unit_price), 0);

    const directItemSpend = activeItems
      .filter((i) => !purchaseItemIds.has(i.id) && i.actual_unit_price !== null && i.owned_qty > 0)
      .reduce((sum, i) => sum + i.owned_qty * Number(i.actual_unit_price), 0);

    const actualExpenditure = purchaseSpend + directItemSpend;
    const completionPct =
      totalRequiredQty > 0 ? Math.round((totalOwnedQty / totalRequiredQty) * 100) : 0;

    const totalAssetValue = assets
      .filter((a) => a.status !== 'disposed' && a.status !== 'retired')
      .reduce((sum, a) => sum + (Number(a.current_estimated_value ?? a.purchase_cost) || 0), 0);

    return {
      totalRecords: items.length,
      activeRecords: activeItems.length,
      totalRequiredQty,
      totalOwnedQty,
      itemsOwned,
      itemsPartiallyOwned,
      itemsNotAcquired,
      itemsOrdered,
      itemsNotRequired,
      essentialOutstandingCount,
      estimatedTotalBudget,
      estimatedOutstandingCost,
      actualExpenditure,
      completionPct,
      tasksTotal: tasks.length,
      tasksCompleted: tasks.filter((t) => t.status === 'completed').length,
      totalAssets: assets.length,
      totalAssetValue,
      activeLocationsCount: locations.filter((l) => l.status === 'active').length,
      vehiclesCount: vehicles.length,
      openTransfersCount: transfers.filter((t) => t.status === 'draft' || t.status === 'in_transit').length,
    };
  }, [items, purchases, tasks, assets, locations, vehicles, transfers]);

  const alerts: OperationalAlert[] = useMemo(() => {
    const list: OperationalAlert[] = [];
    const today = new Date().toISOString().slice(0, 10);

    const lostAssets = assets.filter((a) => a.status === 'lost');
    if (lostAssets.length > 0) {
      list.push({
        id: 'lost-assets',
        severity: 'critical',
        title: `${lostAssets.length} Lost Asset${lostAssets.length > 1 ? 's' : ''}`,
        detail: lostAssets.map((a) => a.name).slice(0, 3).join(', '),
        target: 'assets',
      });
    }

    const overdueInspections = assets.filter(
      (a) =>
        a.status !== 'retired' &&
        a.status !== 'disposed' &&
        ((a.next_inspection_date && a.next_inspection_date < today) || a.maintenance_status === 'overdue')
    );
    if (overdueInspections.length > 0) {
      list.push({
        id: 'overdue-inspections',
        severity: 'warning',
        title: `${overdueInspections.length} Overdue Inspection${overdueInspections.length > 1 ? 's' : ''}`,
        detail: overdueInspections.map((a) => a.name).slice(0, 3).join(', '),
        target: 'assets',
      });
    }

    const incompleteTransfers = transfers.filter((t) => t.status === 'in_transit' || t.status === 'draft');
    if (incompleteTransfers.length > 0) {
      list.push({
        id: 'incomplete-transfers',
        severity: 'warning',
        title: `${incompleteTransfers.length} Open Transfer${incompleteTransfers.length > 1 ? 's' : ''}`,
        detail: incompleteTransfers.map((t) => t.transfer_ref).slice(0, 3).join(', '),
        target: 'transfers',
      });
    }

    const lowStock = locationStock.filter((s) => s.min_stock_level > 0 && s.quantity_on_hand < s.min_stock_level);
    if (lowStock.length > 0) {
      list.push({
        id: 'low-stock',
        severity: 'warning',
        title: `${lowStock.length} Low Stock Balance${lowStock.length > 1 ? 's' : ''}`,
        detail: 'Location stock below minimum threshold',
        target: 'stocktake',
      });
    }

    return list;
  }, [assets, transfers, locationStock]);

  // Item CRUD
  const createItem = async (payload: Partial<FitoutItem>) => {
    const req = Math.max(0, payload.required_qty ?? 1);
    const own = Math.max(0, payload.owned_qty ?? 0);
    const ord = Math.max(0, payload.ordered_qty ?? 0);
    const status = payload.status ?? deriveStatus(req, own, ord, 'not_acquired');
    const { error: err } = await supabase.from('fitout_items').insert({
      ...payload,
      required_qty: req,
      owned_qty: own,
      ordered_qty: ord,
      status,
    });
    if (err) throw err;
    await refresh();
  };

  const updateItem = async (id: string, patch: Partial<FitoutItem>) => {
    const existing = items.find((i) => i.id === id);
    if (!existing) return;
    const req = Math.max(0, patch.required_qty ?? existing.required_qty);
    const own = Math.max(0, patch.owned_qty ?? existing.owned_qty);
    const ord = Math.max(0, patch.ordered_qty ?? existing.ordered_qty);
    const nextStatus =
      patch.status !== undefined
        ? patch.status
        : deriveStatus(req, own, ord, existing.status);

    const { error: err } = await supabase
      .from('fitout_items')
      .update({
        ...patch,
        required_qty: req,
        owned_qty: own,
        ordered_qty: ord,
        status: nextStatus,
      })
      .eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const deleteItem = async (id: string) => {
    const { error: err } = await supabase.from('fitout_items').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const duplicateItem = async (item: FitoutItem) => {
    const { id: _id, created_at: _c, updated_at: _u, outstanding_qty: _o, ...rest } = item;
    const { error: err } = await supabase.from('fitout_items').insert({
      ...rest,
      name: `${item.name} (Copy)`,
      owned_qty: 0,
      ordered_qty: 0,
      status: 'not_acquired',
    });
    if (err) throw err;
    await refresh();
  };

  const bulkUpdateStatus = async (ids: string[], status: ItemStatus) => {
    if (ids.length === 0) return;
    const { error: err } = await supabase.from('fitout_items').update({ status }).in('id', ids);
    if (err) throw err;
    await refresh();
  };

  // Purchases
  const createPurchase = async (payload: {
    item_id: string;
    supplier_id?: string | null;
    quantity: number;
    received_qty?: number;
    unit_price: number;
    purchase_status: 'ordered' | 'partially_received' | 'received';
    order_reference?: string | null;
    purchase_date?: string;
    received_date?: string | null;
    notes?: string | null;
  }) => {
    const receivedQty =
      payload.purchase_status === 'received'
        ? payload.quantity
        : Math.min(payload.quantity, Math.max(0, payload.received_qty ?? 0));

    const { error: err } = await supabase.from('fitout_purchase_records').insert({
      ...payload,
      received_qty: receivedQty,
      purchase_date: payload.purchase_date || new Date().toISOString().slice(0, 10),
      received_date:
        payload.purchase_status === 'received'
          ? payload.received_date || new Date().toISOString().slice(0, 10)
          : payload.received_date ?? null,
    });
    if (err) throw err;
    await refresh();
  };

  const updatePurchase = async (id: string, patch: Partial<FitoutPurchaseRecord>) => {
    const { error: err } = await supabase.from('fitout_purchase_records').update(patch).eq('id', id);
    if (err) throw err;
    await refresh();
  };

  // Zones, Tasks, Suppliers
  const updateZone = async (id: string, patch: Partial<FitoutZone>) => {
    const { error: err } = await supabase.from('fitout_zones').update(patch).eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const createTask = async (payload: Partial<FitoutTask>) => {
    const { error: err } = await supabase.from('fitout_tasks').insert(payload);
    if (err) throw err;
    await refresh();
  };

  const updateTask = async (id: string, patch: Partial<FitoutTask>) => {
    const { error: err } = await supabase.from('fitout_tasks').update(patch).eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const deleteTask = async (id: string) => {
    const { error: err } = await supabase.from('fitout_tasks').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const createSupplier = async (payload: Partial<FitoutSupplier>) => {
    const { error: err } = await supabase.from('fitout_suppliers').insert(payload);
    if (err) throw err;
    await refresh();
  };

  const updateSupplier = async (id: string, patch: Partial<FitoutSupplier>) => {
    const { error: err } = await supabase.from('fitout_suppliers').update(patch).eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const deleteSupplier = async (id: string) => {
    const { error: err } = await supabase.from('fitout_suppliers').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  // Locations & Vehicles
  const createLocation = async (
    payload: Partial<FitoutLocation>,
    vehicleProfile?: Partial<FitoutVehicle>
  ) => {
    const qr = payload.qr_code || (payload.reference_code ? `LOC:${payload.reference_code}` : null);
    const { data: loc, error: err } = await supabase
      .from('fitout_locations')
      .insert({ ...payload, qr_code: qr })
      .select()
      .single();
    if (err) throw err;

    if (payload.location_type === 'mobile_workshop' && loc && vehicleProfile) {
      const { error: vErr } = await supabase.from('fitout_vehicles').insert({
        location_id: (loc as FitoutLocation).id,
        vehicle_name: vehicleProfile.vehicle_name || payload.name,
        vehicle_reference: vehicleProfile.vehicle_reference || payload.reference_code,
        registration_number: vehicleProfile.registration_number || null,
        vehicle_type: vehicleProfile.vehicle_type || 'Mobile Workshop Van',
        make_model: vehicleProfile.make_model || null,
        vehicle_status: vehicleProfile.vehicle_status || 'fitout_in_progress',
        assigned_engineer: vehicleProfile.assigned_engineer || payload.responsible_person || null,
        notes: vehicleProfile.notes || null,
      });
      if (vErr) throw vErr;
    }
    await refresh();
  };

  const updateLocation = async (id: string, patch: Partial<FitoutLocation>) => {
    const { error: err } = await supabase.from('fitout_locations').update(patch).eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const updateVehicle = async (id: string, patch: Partial<FitoutVehicle>) => {
    const { error: err } = await supabase.from('fitout_vehicles').update(patch).eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const createReadinessItem = async (payload: Partial<FitoutVehicleReadinessItem>) => {
    const { error: err } = await supabase.from('fitout_vehicle_readiness_items').insert(payload);
    if (err) throw err;
    await refresh();
  };

  const deleteReadinessItem = async (id: string) => {
    const { error: err } = await supabase.from('fitout_vehicle_readiness_items').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  // Assets, Maintenance & Documents
  const createAsset = async (payload: Partial<FitoutAsset>) => {
    const tag = payload.asset_tag?.trim() || `AV-AST-${Date.now().toString().slice(-5)}`;
    const qr = payload.qr_code?.trim() || `AST:${tag}`;
    const { data: created, error: err } = await supabase
      .from('fitout_assets')
      .insert({ ...payload, asset_tag: tag, qr_code: qr })
      .select()
      .single();
    if (err) throw err;

    if (created && (created as FitoutAsset).current_location_id) {
      await supabase.from('fitout_movement_history').insert({
        asset_id: (created as FitoutAsset).id,
        destination_location_id: (created as FitoutAsset).current_location_id,
        quantity: 1,
        responsible_person: (created as FitoutAsset).assigned_person || OWNER_EMAIL,
        new_status: (created as FitoutAsset).status,
        movement_type: 'assignment',
        notes: 'Initial asset registration',
      });
    }
    await refresh();
  };

  const updateAsset = async (id: string, patch: Partial<FitoutAsset>) => {
    const prev = assets.find((a) => a.id === id);
    const { error: err } = await supabase.from('fitout_assets').update(patch).eq('id', id);
    if (err) throw err;

    if (
      prev &&
      ((patch.current_location_id !== undefined && patch.current_location_id !== prev.current_location_id) ||
        (patch.assigned_person !== undefined && patch.assigned_person !== prev.assigned_person))
    ) {
      await supabase.from('fitout_movement_history').insert({
        asset_id: id,
        source_location_id: prev.current_location_id,
        destination_location_id: patch.current_location_id ?? prev.current_location_id,
        quantity: 1,
        responsible_person: patch.assigned_person ?? prev.assigned_person ?? OWNER_EMAIL,
        previous_status: prev.status,
        new_status: patch.status ?? prev.status,
        movement_type: 'assignment',
        notes: 'Direct asset assignment / location update',
      });
    }
    await refresh();
  };

  const deleteAsset = async (id: string) => {
    const { error: err } = await supabase.from('fitout_assets').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  const recordMaintenance = async (payload: Partial<FitoutAssetMaintenance>) => {
    const { error: err } = await supabase.from('fitout_asset_maintenance').insert(payload);
    if (err) throw err;
    if (payload.asset_id && payload.status === 'completed') {
      await supabase
        .from('fitout_assets')
        .update({
          last_inspection_date: payload.performed_date || new Date().toISOString().slice(0, 10),
          next_inspection_date: payload.next_due_date ?? null,
          maintenance_status: 'ok',
        })
        .eq('id', payload.asset_id);
    }
    await refresh();
  };

  const addAssetDocument = async (payload: Partial<FitoutAssetDocument>) => {
    const { error: err } = await supabase.from('fitout_asset_documents').insert({
      ...payload,
      uploaded_by: payload.uploaded_by || OWNER_EMAIL,
    });
    if (err) throw err;
    await refresh();
  };

  const deleteAssetDocument = async (id: string) => {
    const { error: err } = await supabase.from('fitout_asset_documents').delete().eq('id', id);
    if (err) throw err;
    await refresh();
  };

  // Transfers
  const createTransfer = async (payload: {
    source_location_id: string;
    destination_location_id: string;
    carried_out_by?: string;
    notes?: string;
    executeNow?: boolean;
    lines: Array<{ asset_id?: string | null; item_id?: string | null; quantity: number; notes?: string }>;
  }) => {
    const ref = `TRF-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;
    const { data: trf, error: err } = await supabase
      .from('fitout_transfers')
      .insert({
        transfer_ref: ref,
        source_location_id: payload.source_location_id,
        destination_location_id: payload.destination_location_id,
        status: 'draft',
        carried_out_by: payload.carried_out_by || OWNER_EMAIL,
        notes: payload.notes || null,
      })
      .select()
      .single();
    if (err) throw err;

    const lineRows = payload.lines.map((l) => ({
      transfer_id: (trf as FitoutTransfer).id,
      asset_id: l.asset_id ?? null,
      item_id: l.item_id ?? null,
      quantity: l.asset_id ? 1 : Math.max(1, l.quantity),
      notes: l.notes ?? null,
    }));

    const { error: lineErr } = await supabase.from('fitout_transfer_items').insert(lineRows);
    if (lineErr) throw lineErr;

    if (payload.executeNow) {
      const { error: rpcErr } = await supabase.rpc('fitout_execute_transfer', {
        p_transfer_id: (trf as FitoutTransfer).id,
        p_target_status: 'completed',
        p_responsible_person: payload.carried_out_by || OWNER_EMAIL,
      });
      if (rpcErr) throw rpcErr;
    }

    await refresh();
  };

  const executeTransferAction = async (
    transferId: string,
    targetStatus: Exclude<TransferStatus, 'draft'>,
    responsiblePerson = OWNER_EMAIL
  ) => {
    const { error: rpcErr } = await supabase.rpc('fitout_execute_transfer', {
      p_transfer_id: transferId,
      p_target_status: targetStatus,
      p_responsible_person: responsiblePerson,
    });
    if (rpcErr) throw rpcErr;
    await refresh();
  };

  // Location Stock Adjustments & Stocktaking
  const adjustLocationStock = async (payload: {
    item_id: string;
    location_id: string;
    new_qty: number;
    min_stock_level?: number;
    reorder_qty?: number;
    reason: StockAdjustmentReason;
    notes?: string;
  }) => {
    const existing = locationStock.find(
      (s) => s.item_id === payload.item_id && s.location_id === payload.location_id
    );
    const prevQty = existing?.quantity_on_hand ?? 0;
    const safeNewQty = Math.max(0, payload.new_qty);

    const { error: stockErr } = await supabase.from('fitout_location_stock').upsert(
      {
        item_id: payload.item_id,
        location_id: payload.location_id,
        quantity_on_hand: safeNewQty,
        min_stock_level: payload.min_stock_level ?? existing?.min_stock_level ?? 0,
        reorder_qty: payload.reorder_qty ?? existing?.reorder_qty ?? 0,
      },
      { onConflict: 'item_id,location_id' }
    );
    if (stockErr) throw stockErr;

    if (safeNewQty !== prevQty) {
      const { error: adjErr } = await supabase.from('fitout_stock_adjustments').insert({
        item_id: payload.item_id,
        location_id: payload.location_id,
        previous_qty: prevQty,
        adjustment_qty: safeNewQty - prevQty,
        new_qty: safeNewQty,
        reason: payload.reason,
        notes: payload.notes || null,
        adjusted_by: OWNER_EMAIL,
      });
      if (adjErr) throw adjErr;

      await supabase.from('fitout_movement_history').insert({
        item_id: payload.item_id,
        source_location_id: payload.location_id,
        destination_location_id: payload.location_id,
        quantity: Math.max(1, Math.abs(safeNewQty - prevQty)),
        responsible_person: OWNER_EMAIL,
        movement_type: 'stock_adjustment',
        notes: `${payload.reason}: ${prevQty} -> ${safeNewQty}${payload.notes ? ` (${payload.notes})` : ''}`,
      });
    }

    await refresh();
  };

  const startStocktake = async (locationId: string, notes?: string) => {
    const { data: st, error: err } = await supabase
      .from('fitout_stocktakes')
      .insert({
        location_id: locationId,
        status: 'in_progress',
        started_by: OWNER_EMAIL,
        notes: notes || null,
      })
      .select()
      .single();
    if (err) throw err;

    const existingStock = locationStock.filter((s) => s.location_id === locationId);
    if (existingStock.length > 0) {
      const lines = existingStock.map((s) => ({
        stocktake_id: (st as FitoutStocktake).id,
        item_id: s.item_id,
        expected_qty: s.quantity_on_hand,
        counted_qty: s.quantity_on_hand,
      }));
      const { error: lErr } = await supabase.from('fitout_stocktake_lines').insert(lines);
      if (lErr) throw lErr;
    }

    await refresh();
    return st as FitoutStocktake;
  };

  const upsertStocktakeLine = async (
    stocktakeId: string,
    itemId: string,
    expectedQty: number,
    countedQty: number,
    notes?: string
  ) => {
    const { error: err } = await supabase.from('fitout_stocktake_lines').upsert(
      {
        stocktake_id: stocktakeId,
        item_id: itemId,
        expected_qty: Math.max(0, expectedQty),
        counted_qty: Math.max(0, countedQty),
        notes: notes ?? null,
      },
      { onConflict: 'stocktake_id,item_id' }
    );
    if (err) throw err;
    await refresh();
  };

  const confirmStocktake = async (stocktakeId: string) => {
    const { error: rpcErr } = await supabase.rpc('fitout_confirm_stocktake', {
      p_stocktake_id: stocktakeId,
      p_confirmed_by: OWNER_EMAIL,
    });
    if (rpcErr) throw rpcErr;
    await refresh();
  };

  return {
    categories,
    zones,
    suppliers,
    items,
    purchases,
    tasks,
    locations,
    vehicles,
    readinessItems,
    assets,
    maintenance,
    documents,
    locationStock,
    transfers,
    transferItems,
    movements,
    adjustments,
    stocktakes,
    stocktakeLines,
    assetModuleReady,
    alerts,
    metrics,
    loading,
    error,
    refresh,
    createItem,
    updateItem,
    deleteItem,
    duplicateItem,
    bulkUpdateStatus,
    createPurchase,
    updatePurchase,
    updateZone,
    createTask,
    updateTask,
    deleteTask,
    createSupplier,
    updateSupplier,
    deleteSupplier,
    createLocation,
    updateLocation,
    updateVehicle,
    createReadinessItem,
    deleteReadinessItem,
    createAsset,
    updateAsset,
    deleteAsset,
    recordMaintenance,
    addAssetDocument,
    deleteAssetDocument,
    createTransfer,
    executeTransferAction,
    adjustLocationStock,
    startStocktake,
    upsertStocktakeLine,
    confirmStocktake,
  };
}
