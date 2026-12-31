import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addDays, todayIso } from '../lib/dates';
import { errorMessage, isMissingTable } from '../lib/errors';
import type { Draft } from '../lib/sam/orders';
import { countPlaced, isAssetActive } from '../lib/stock';
import { OWNER_EMAIL, supabase } from '../lib/supabase';
import {
  calcOutstanding,
  deriveStatus,
  quantitiesForStatus,
  type FitoutAiSettings,
  type FitoutAsset,
  type FitoutAssetDocument,
  type FitoutAssetMaintenance,
  type FitoutCategory,
  type FitoutItem,
  type FitoutLocation,
  type FitoutLocationStock,
  type FitoutMovementHistory,
  type FitoutOrder,
  type FitoutOrderLine,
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

export const MOVEMENT_LOAD_LIMIT = 1000;
const INSPECTION_WARNING_DAYS = 14;

interface Tables {
  categories: FitoutCategory[];
  zones: FitoutZone[];
  suppliers: FitoutSupplier[];
  items: FitoutItem[];
  purchases: FitoutPurchaseRecord[];
  tasks: FitoutTask[];
  locations: FitoutLocation[];
  vehicles: FitoutVehicle[];
  readinessItems: FitoutVehicleReadinessItem[];
  assets: FitoutAsset[];
  maintenance: FitoutAssetMaintenance[];
  documents: FitoutAssetDocument[];
  locationStock: FitoutLocationStock[];
  transfers: FitoutTransfer[];
  transferItems: FitoutTransferItem[];
  movements: FitoutMovementHistory[];
  adjustments: FitoutStockAdjustment[];
  stocktakes: FitoutStocktake[];
  stocktakeLines: FitoutStocktakeLine[];
  orders: FitoutOrder[];
  orderLines: FitoutOrderLine[];
  aiSettings: FitoutAiSettings[];
}

type TableKey = keyof Tables;

interface TableSource {
  table: string;
  order?: string;
  descending?: boolean;
  limit?: number;
  /** Added by the later location & asset migrations, so may be missing on an older database. */
  extended?: boolean;
  /** Added by the orders migration, so may be missing too. */
  forOrders?: boolean;
}

const SOURCES: Record<TableKey, TableSource> = {
  categories: { table: 'fitout_categories', order: 'sort_order' },
  zones: { table: 'fitout_zones', order: 'sort_order' },
  suppliers: { table: 'fitout_suppliers', order: 'name' },
  items: { table: 'fitout_items', order: 'updated_at', descending: true },
  purchases: { table: 'fitout_purchase_records', order: 'purchase_date', descending: true },
  tasks: { table: 'fitout_tasks', order: 'sort_order' },
  locations: { table: 'fitout_locations', order: 'name', extended: true },
  vehicles: { table: 'fitout_vehicles', order: 'vehicle_name', extended: true },
  readinessItems: { table: 'fitout_vehicle_readiness_items', order: 'sort_order', extended: true },
  assets: { table: 'fitout_assets', order: 'updated_at', descending: true, extended: true },
  maintenance: { table: 'fitout_asset_maintenance', order: 'performed_date', descending: true, extended: true },
  documents: { table: 'fitout_asset_documents', order: 'created_at', descending: true, extended: true },
  locationStock: { table: 'fitout_location_stock', extended: true },
  transfers: { table: 'fitout_transfers', order: 'created_at', descending: true, extended: true },
  transferItems: { table: 'fitout_transfer_items', extended: true },
  movements: {
    table: 'fitout_movement_history',
    order: 'occurred_at',
    descending: true,
    limit: MOVEMENT_LOAD_LIMIT,
    extended: true,
  },
  adjustments: {
    table: 'fitout_stock_adjustments',
    order: 'created_at',
    descending: true,
    limit: 150,
    extended: true,
  },
  stocktakes: { table: 'fitout_stocktakes', order: 'started_at', descending: true, extended: true },
  stocktakeLines: { table: 'fitout_stocktake_lines', extended: true },
  orders: { table: 'fitout_orders', order: 'number', descending: true, forOrders: true },
  orderLines: { table: 'fitout_order_lines', order: 'created_at', forOrders: true },
  aiSettings: { table: 'fitout_ai_settings', forOrders: true },
};

const ALL_TABLES = Object.keys(SOURCES) as TableKey[];

const EMPTY_TABLES = Object.fromEntries(ALL_TABLES.map((k) => [k, []])) as unknown as Tables;

async function loadTable(key: TableKey) {
  const { table, order, descending, limit } = SOURCES[key];
  let query = supabase.from(table).select('*');
  if (order) query = query.order(order, { ascending: !descending });
  if (limit) query = query.limit(limit);
  const { data, error } = await query;
  return { key, rows: data ?? [], error };
}

function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

export interface StockLine {
  item_id: string;
  quantity: number;
}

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
  const [tables, setTables] = useState<Tables>(EMPTY_TABLES);
  const {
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
    orders,
    orderLines,
    aiSettings,
  } = tables;
  const [assetModuleReady, setAssetModuleReady] = useState(true);
  const [ordersReady, setOrdersReady] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Newest request per table, so a slow, older response can't overwrite a newer one.
  const loadSeq = useRef<Partial<Record<TableKey, number>>>({});
  // One queue per item: rapid +/- taps are saved in the order they were made.
  const itemSaves = useRef(new Map<string, Promise<unknown>>());

  /** Reloads the named tables (all of them by default). Resolves to false if any failed. */
  const refresh = useCallback(
    async (keys: TableKey[] = ALL_TABLES): Promise<boolean> => {
      if (!enabled) return false;
      const full = keys.length === ALL_TABLES.length;
      if (full) setLoading(true);
      const seq = new Map<TableKey, number>();
      keys.forEach((k) => {
        const next = (loadSeq.current[k] ?? 0) + 1;
        loadSeq.current[k] = next;
        seq.set(k, next);
      });

      try {
        const results = await Promise.all(keys.map(loadTable));
        const missing = results.some((r) => r.error && SOURCES[r.key].extended && isMissingTable(r.error));
        const ordersMissing = results.some((r) => r.error && SOURCES[r.key].forOrders && isMissingTable(r.error));
        const failed = results.find(
          (r) => r.error && !((SOURCES[r.key].extended || SOURCES[r.key].forOrders) && isMissingTable(r.error))
        );

        const loaded: Partial<Tables> = {};
        results.forEach((r) => {
          if (!r.error && loadSeq.current[r.key] === seq.get(r.key)) {
            Object.assign(loaded, { [r.key]: r.rows });
          }
        });
        setTables((prev) => ({ ...prev, ...loaded }));
        if (missing) setAssetModuleReady(false);
        else if (full) setAssetModuleReady(true);
        if (ordersMissing) setOrdersReady(false);
        else if (full) setOrdersReady(true);

        if (failed) {
          setError(`Some workshop data didn’t load, so figures may be out of date. ${errorMessage(failed.error)}`);
        } else if (full) {
          setError(null);
        }
        return !failed;
      } catch (err) {
        setError(errorMessage(err, 'Failed to load workshop data.'));
        return false;
      } finally {
        if (full) setLoading(false);
      }
    },
    [enabled]
  );

  useEffect(() => {
    if (enabled) {
      void refresh();
    }
  }, [enabled, refresh]);

  const openOrderQty = (itemId: string) =>
    purchases
      .filter(
        (p) =>
          p.item_id === itemId &&
          (p.purchase_status === 'ordered' || p.purchase_status === 'partially_received')
      )
      .reduce((sum, p) => sum + p.quantity - p.received_qty, 0);

  /** Reloads after a save. Throws if the save worked but its history entry didn't, so the gap is visible. */
  const finish = async (keys: TableKey[], historyError?: unknown) => {
    await refresh(keys);
    if (historyError) {
      throw new Error(`Saved, but the history entry failed: ${errorMessage(historyError)}`);
    }
  };

  /** After stock or assets are recorded somewhere, make sure "owned" is at least that many. */
  const raiseOwnedToPlaced = async (itemIds: string[]) => {
    for (const ids of chunk([...new Set(itemIds)], 100)) {
      const [itemRes, stockRes, assetRes] = await Promise.all([
        supabase.from('fitout_items').select('*').in('id', ids),
        supabase.from('fitout_location_stock').select('item_id, quantity_on_hand').in('item_id', ids),
        supabase.from('fitout_assets').select('item_id, status').in('item_id', ids),
      ]);
      const readError = itemRes.error || stockRes.error || assetRes.error;
      if (readError) throw readError;
      const placed = countPlaced(
        (stockRes.data ?? []) as Array<Pick<FitoutLocationStock, 'item_id' | 'quantity_on_hand'>>,
        (assetRes.data ?? []) as Array<Pick<FitoutAsset, 'item_id' | 'status'>>
      );
      await Promise.all(
        ((itemRes.data ?? []) as FitoutItem[]).map(async (i) => {
          const owned = placed.get(i.id) ?? 0;
          if (owned <= i.owned_qty) return;
          const { error: err } = await supabase
            .from('fitout_items')
            .update({ owned_qty: owned, status: deriveStatus(i.required_qty, owned, i.ordered_qty, i.status) })
            .eq('id', i.id);
          if (err) throw err;
        })
      );
    }
  };

  /** Adds units to a location's stock, with an adjustment and a movement entry for each item. */
  const addStockAt = async (
    lines: StockLine[],
    locationId: string,
    reason: StockAdjustmentReason,
    notes: string
  ) => {
    for (const part of chunk(lines, 100)) {
      const { data, error: readErr } = await supabase
        .from('fitout_location_stock')
        .select('item_id, quantity_on_hand')
        .eq('location_id', locationId)
        .in('item_id', part.map((l) => l.item_id));
      if (readErr) throw readErr;
      const current = new Map(
        ((data ?? []) as Array<Pick<FitoutLocationStock, 'item_id' | 'quantity_on_hand'>>).map((s) => [
          s.item_id,
          s.quantity_on_hand,
        ])
      );
      const before = (id: string) => current.get(id) ?? 0;

      const { error: stockErr } = await supabase.from('fitout_location_stock').upsert(
        part.map((l) => ({
          item_id: l.item_id,
          location_id: locationId,
          quantity_on_hand: before(l.item_id) + l.quantity,
        })),
        { onConflict: 'item_id,location_id' }
      );
      if (stockErr) throw stockErr;

      const { error: adjErr } = await supabase.from('fitout_stock_adjustments').insert(
        part.map((l) => ({
          item_id: l.item_id,
          location_id: locationId,
          previous_qty: before(l.item_id),
          adjustment_qty: l.quantity,
          new_qty: before(l.item_id) + l.quantity,
          reason,
          notes,
          adjusted_by: OWNER_EMAIL,
        }))
      );
      const { error: movErr } = await supabase.from('fitout_movement_history').insert(
        part.map((l) => ({
          item_id: l.item_id,
          destination_location_id: locationId,
          quantity: l.quantity,
          responsible_person: OWNER_EMAIL,
          movement_type: 'stock_adjustment',
          notes,
        }))
      );
      if (adjErr || movErr) {
        throw new Error(`Stock saved, but its history entry failed: ${errorMessage(adjErr ?? movErr)}`);
      }
    }
  };

  const STOCK_TABLES: TableKey[] = ['items', 'locationStock', 'adjustments', 'movements'];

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
    const today = todayIso();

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

    const soon = addDays(today, INSPECTION_WARNING_DAYS);
    const dueSoon = assets.filter(
      (a) =>
        a.status !== 'retired' &&
        a.status !== 'disposed' &&
        a.next_inspection_date &&
        a.next_inspection_date >= today &&
        a.next_inspection_date <= soon
    );
    if (dueSoon.length > 0) {
      list.push({
        id: 'inspections-due-soon',
        severity: 'warning',
        title: `${dueSoon.length} Inspection${dueSoon.length > 1 ? 's' : ''} Due Soon`,
        detail: dueSoon.map((a) => a.name).slice(0, 3).join(', '),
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
    await refresh(['items']);
  };

  const updateItem = async (id: string, patch: Partial<FitoutItem>) => {
    const existing = items.find((i) => i.id === id);
    if (!existing) return;
    const req = Math.max(0, patch.required_qty ?? existing.required_qty);
    const own = Math.max(0, patch.owned_qty ?? existing.owned_qty);
    const ord = Math.max(0, patch.ordered_qty ?? existing.ordered_qty);
    const changes = {
      ...patch,
      required_qty: req,
      owned_qty: own,
      ordered_qty: ord,
      status: patch.status ?? deriveStatus(req, own, ord, existing.status),
    };
    const replace = (row: Partial<FitoutItem>) =>
      setTables((prev) => ({
        ...prev,
        items: prev.items.map((i) => (i.id === id ? { ...i, ...row } : i)),
      }));

    // Show the change at once, then save it in turn.
    replace(changes);
    const save = (itemSaves.current.get(id) ?? Promise.resolve())
      .catch(() => undefined)
      .then(async () => {
        const { data, error: err } = await supabase
          .from('fitout_items')
          .update(changes)
          .eq('id', id)
          .select()
          .single();
        if (err) throw err;
        return data as FitoutItem;
      });
    itemSaves.current.set(id, save);
    try {
      const saved = await save;
      if (itemSaves.current.get(id) === save) replace(saved);
    } catch (err) {
      await refresh(['items']);
      throw err;
    }
  };

  const deleteItem = async (id: string) => {
    const { error: err } = await supabase.from('fitout_items').delete().eq('id', id);
    if (err) throw err;
    await refresh(['items', 'purchases', 'locationStock', 'assets']);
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
    await refresh(['items']);
  };

  const bulkUpdateStatus = async (ids: string[], status: ItemStatus) => {
    // Items that end up with the same numbers are saved together.
    const groups = new Map<string, { change: Partial<FitoutItem>; ids: string[] }>();
    items
      .filter((i) => ids.includes(i.id))
      .forEach((i) => {
        const change = quantitiesForStatus(i, status, openOrderQty(i.id));
        const key = JSON.stringify(change);
        const group = groups.get(key) ?? { change, ids: [] as string[] };
        group.ids.push(i.id);
        groups.set(key, group);
      });
    try {
      for (const { change, ids: groupIds } of groups.values()) {
        for (const part of chunk(groupIds, 100)) {
          const { error: err } = await supabase.from('fitout_items').update(change).in('id', part);
          if (err) throw err;
        }
      }
    } finally {
      await refresh(['items']);
    }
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
    place_location_id?: string | null;
  }) => {
    const { place_location_id: placeAt, ...record } = payload;
    const receivedQty =
      payload.purchase_status === 'received'
        ? payload.quantity
        : Math.min(payload.quantity, Math.max(0, payload.received_qty ?? 0));

    const { error: err } = await supabase.from('fitout_purchase_records').insert({
      ...record,
      received_qty: receivedQty,
      purchase_date: payload.purchase_date || new Date().toISOString().slice(0, 10),
      received_date:
        payload.purchase_status === 'received'
          ? payload.received_date || new Date().toISOString().slice(0, 10)
          : payload.received_date ?? null,
    });
    if (err) throw err;
    await placeReceived(payload.item_id, receivedQty, placeAt);
  };

  /** Books delivered units into a location, then reloads. The delivery itself is already saved. */
  const placeReceived = async (itemId: string, quantity: number, locationId?: string | null) => {
    let placeError: unknown;
    if (locationId && quantity > 0) {
      try {
        await addStockAt([{ item_id: itemId, quantity }], locationId, 'received', 'Delivery received');
      } catch (err) {
        placeError = err;
      }
    }
    await refresh(['purchases', ...STOCK_TABLES]);
    if (placeError) {
      throw new Error(
        `Delivery recorded, but it may not have been put in its location. Check the location’s stock. ${errorMessage(placeError)}`
      );
    }
  };

  const receivePurchase = async (purchase: FitoutPurchaseRecord, quantity: number, locationId?: string | null) => {
    const arriving = Math.min(quantity, purchase.quantity - purchase.received_qty);
    if (arriving <= 0) return;
    const received = purchase.received_qty + arriving;
    const { error: err } = await supabase
      .from('fitout_purchase_records')
      .update({
        received_qty: received,
        purchase_status: received >= purchase.quantity ? 'received' : 'partially_received',
        received_date: todayIso(),
      })
      .eq('id', purchase.id);
    if (err) throw err;
    await placeReceived(purchase.item_id, arriving, locationId);
  };

  /** Cancels what hasn't arrived. Anything already received stays owned and stays in the spend. */
  const cancelPurchase = async (purchase: FitoutPurchaseRecord) => {
    const undelivered = purchase.quantity - purchase.received_qty;
    const patch: Partial<FitoutPurchaseRecord> =
      purchase.received_qty > 0
        ? {
            quantity: purchase.received_qty,
            purchase_status: 'received',
            notes: [purchase.notes, `${undelivered} undelivered cancelled ${todayIso()}`].filter(Boolean).join(' · '),
          }
        : { purchase_status: 'cancelled' };
    const { error: err } = await supabase.from('fitout_purchase_records').update(patch).eq('id', purchase.id);
    if (err) throw err;
    await refresh(['purchases', 'items']);
  };

  // Supplier orders
  const rpc = async <T>(name: string, args: Record<string, unknown>): Promise<T> => {
    const { data, error: err } = await supabase.rpc(name, args);
    if (err) throw err;
    return data as T;
  };
  const ORDER_TABLES: TableKey[] = ['orders', 'orderLines'];

  const saveDrafts = async (drafts: Draft[]) => {
    await rpc('fitout_save_drafts', { p_orders: drafts });
    await refresh(ORDER_TABLES);
  };

  const updateOrderLine = async (id: string, patch: Partial<FitoutOrderLine>) => {
    const { error: err } = await supabase.from('fitout_order_lines').update(patch).eq('id', id);
    if (err) throw err;
    await refresh(['orderLines']);
  };

  /** Takes a line off a draft, and the draft with it when that was the last one. */
  const deleteOrderLine = async (line: FitoutOrderLine) => {
    const last = orderLines.filter((l) => l.order_id === line.order_id).length === 1;
    const { error: err } = last
      ? await supabase.from('fitout_orders').delete().eq('id', line.order_id).eq('status', 'draft')
      : await supabase.from('fitout_order_lines').delete().eq('id', line.id);
    if (err) throw err;
    await refresh(ORDER_TABLES);
  };

  const deleteDraft = async (id: string) => {
    const { error: err } = await supabase.from('fitout_orders').delete().eq('id', id).eq('status', 'draft');
    if (err) throw err;
    await refresh(ORDER_TABLES);
  };

  const moveOrderLine = async (
    lineId: string,
    supplier: { id: string | null; name: string },
    patch: Partial<FitoutOrderLine> = {}
  ) => {
    await rpc('fitout_move_order_line', {
      p_line_id: lineId,
      p_supplier_id: supplier.id,
      p_supplier_name: supplier.name,
      p_patch: patch,
    });
    await refresh(ORDER_TABLES);
  };

  const placeOrder = async (id: string, reference: string, date: string, website: string | null) => {
    await rpc('fitout_place_order', { p_order_id: id, p_reference: reference, p_date: date, p_website: website });
    await refresh([...ORDER_TABLES, 'purchases', 'items', 'suppliers']);
  };

  const receiveOrder = async (id: string, locationId: string | null) => {
    await rpc('fitout_receive_order', { p_order_id: id, p_location_id: locationId });
    await refresh(['purchases', ...STOCK_TABLES]);
  };

  const recordPaperwork = async (doc: Record<string, unknown>) => {
    const result = await rpc<{ matched: number; added: number }>('fitout_record_paperwork', { p_doc: doc });
    await refresh(['purchases', 'suppliers', ...STOCK_TABLES]);
    return result;
  };

  /** Adds items straight to the list and gives them back, so they can go on an order. */
  const addItems = async (rows: Array<Partial<FitoutItem>>): Promise<FitoutItem[]> => {
    const { data, error: err } = await supabase.from('fitout_items').insert(rows).select();
    if (err) throw err;
    await refresh(['items']);
    return data as FitoutItem[];
  };

  const updateAiSettings = async (patch: Partial<FitoutAiSettings>) => {
    const { error: err } = await supabase.from('fitout_ai_settings').update(patch).eq('id', true);
    if (err) throw err;
    await refresh(['aiSettings']);
  };

  // Zones, Tasks, Suppliers
  const updateZone = async (id: string, patch: Partial<FitoutZone>) => {
    const { error: err } = await supabase.from('fitout_zones').update(patch).eq('id', id);
    if (err) throw err;
    await refresh(['zones']);
  };

  const createTask = async (payload: Partial<FitoutTask>) => {
    const { error: err } = await supabase.from('fitout_tasks').insert(payload);
    if (err) throw err;
    await refresh(['tasks']);
  };

  const updateTask = async (id: string, patch: Partial<FitoutTask>) => {
    const { error: err } = await supabase.from('fitout_tasks').update(patch).eq('id', id);
    if (err) throw err;
    await refresh(['tasks']);
  };

  const deleteTask = async (id: string) => {
    const { error: err } = await supabase.from('fitout_tasks').delete().eq('id', id);
    if (err) throw err;
    await refresh(['tasks']);
  };

  const createSupplier = async (payload: Partial<FitoutSupplier>) => {
    const { error: err } = await supabase.from('fitout_suppliers').insert(payload);
    if (err) throw err;
    await refresh(['suppliers']);
  };

  const updateSupplier = async (id: string, patch: Partial<FitoutSupplier>) => {
    const { error: err } = await supabase.from('fitout_suppliers').update(patch).eq('id', id);
    if (err) throw err;
    await refresh(['suppliers']);
  };

  const deleteSupplier = async (id: string) => {
    const { error: err } = await supabase.from('fitout_suppliers').delete().eq('id', id);
    if (err) throw err;
    await refresh(['suppliers', 'items', 'purchases', 'assets']);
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
    await refresh(['locations', 'vehicles']);
  };

  const updateLocation = async (
    id: string,
    patch: Partial<FitoutLocation>,
    vehicleProfile?: Partial<FitoutVehicle>
  ) => {
    const prev = locations.find((l) => l.id === id);
    const changes = { ...patch };
    if (prev && patch.reference_code && prev.qr_code === `LOC:${prev.reference_code}`) {
      changes.qr_code = `LOC:${patch.reference_code}`;
    }
    const { error: err } = await supabase.from('fitout_locations').update(changes).eq('id', id);
    if (err) throw err;

    if (vehicleProfile) {
      const vehicle = vehicles.find((v) => v.location_id === id);
      const { error: vErr } = vehicle
        ? await supabase.from('fitout_vehicles').update(vehicleProfile).eq('id', vehicle.id)
        : await supabase.from('fitout_vehicles').insert({ ...vehicleProfile, location_id: id });
      if (vErr) {
        await refresh(['locations', 'vehicles']);
        throw vErr;
      }
    }
    await refresh(['locations', 'vehicles']);
  };

  const createReadinessItem = async (payload: Partial<FitoutVehicleReadinessItem>) => {
    const { error: err } = await supabase.from('fitout_vehicle_readiness_items').insert(payload);
    if (err) throw err;
    await refresh(['readinessItems']);
  };

  const deleteReadinessItem = async (id: string) => {
    const { error: err } = await supabase.from('fitout_vehicle_readiness_items').delete().eq('id', id);
    if (err) throw err;
    await refresh(['readinessItems']);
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

    const asset = created as FitoutAsset;
    if (asset.item_id && isAssetActive(asset)) await raiseOwnedToPlaced([asset.item_id]);
    let historyError: unknown;
    if (asset.current_location_id) {
      const { error: movErr } = await supabase.from('fitout_movement_history').insert({
        asset_id: asset.id,
        destination_location_id: asset.current_location_id,
        quantity: 1,
        responsible_person: asset.assigned_person || OWNER_EMAIL,
        new_status: asset.status,
        movement_type: 'assignment',
        notes: 'Initial asset registration',
      });
      historyError = movErr;
    }
    await finish(['assets', 'items', 'movements'], historyError);
  };

  const updateAsset = async (id: string, patch: Partial<FitoutAsset>) => {
    const prev = assets.find((a) => a.id === id);
    const changes = { ...patch };
    if (prev && patch.asset_tag && prev.qr_code === `AST:${prev.asset_tag}`) {
      changes.qr_code = `AST:${patch.asset_tag}`;
    }
    const { data: saved, error: err } = await supabase
      .from('fitout_assets')
      .update(changes)
      .eq('id', id)
      .select()
      .single();
    if (err) throw err;
    const asset = saved as FitoutAsset;
    setTables((t) => ({ ...t, assets: t.assets.map((a) => (a.id === id ? asset : a)) }));

    const touched: TableKey[] = [];
    if (asset.item_id && isAssetActive(asset) && asset.item_id !== prev?.item_id) {
      await raiseOwnedToPlaced([asset.item_id]);
      touched.push('items');
    }

    let historyError: unknown;
    if (
      prev &&
      ((patch.current_location_id !== undefined && patch.current_location_id !== prev.current_location_id) ||
        (patch.assigned_person !== undefined && patch.assigned_person !== prev.assigned_person))
    ) {
      const { error: movErr } = await supabase.from('fitout_movement_history').insert({
        asset_id: id,
        source_location_id: prev.current_location_id,
        destination_location_id: asset.current_location_id,
        quantity: 1,
        responsible_person: patch.assigned_person ?? prev.assigned_person ?? OWNER_EMAIL,
        previous_status: prev.status,
        new_status: asset.status,
        movement_type: 'assignment',
        notes: 'Direct asset assignment / location update',
      });
      historyError = movErr;
      touched.push('movements');
    }
    await finish(touched, historyError);
  };

  const deleteAsset = async (id: string) => {
    const { error: err } = await supabase.from('fitout_assets').delete().eq('id', id);
    if (err) throw err;
    await refresh(['assets', 'maintenance', 'documents']);
  };

  const recordMaintenance = async (payload: Partial<FitoutAssetMaintenance>) => {
    const asset = assets.find((a) => a.id === payload.asset_id);
    const performed = payload.performed_date || todayIso();
    // A repair isn't an inspection, so it only moves the next date if one was typed in.
    const isCheck = payload.maintenance_type !== 'repair';
    const nextDue =
      payload.next_due_date ||
      (isCheck && asset?.inspection_frequency_days ? addDays(performed, asset.inspection_frequency_days) : null);

    const { error: err } = await supabase
      .from('fitout_asset_maintenance')
      .insert({ ...payload, performed_date: performed, next_due_date: nextDue });
    if (err) throw err;

    if (asset && payload.status === 'completed' && (isCheck || nextDue)) {
      const planned = asset.next_inspection_date;
      const { error: assetErr } = await supabase
        .from('fitout_assets')
        .update({
          ...(isCheck
            ? {
                last_inspection_date:
                  asset.last_inspection_date && asset.last_inspection_date > performed
                    ? asset.last_inspection_date
                    : performed,
              }
            : {}),
          // With no new date, keep a future one but clear the one this check has just met.
          next_inspection_date: nextDue ?? (planned && planned > performed ? planned : null),
          maintenance_status: 'ok',
        })
        .eq('id', asset.id);
      if (assetErr) {
        await refresh(['maintenance', 'assets']);
        throw new Error(`Logged, but the next inspection date wasn’t updated: ${errorMessage(assetErr)}`);
      }
    }
    await refresh(['maintenance', 'assets']);
  };

  const addAssetDocument = async (payload: Partial<FitoutAssetDocument>) => {
    const { error: err } = await supabase.from('fitout_asset_documents').insert({
      ...payload,
      uploaded_by: payload.uploaded_by || OWNER_EMAIL,
    });
    if (err) throw err;
    await refresh(['documents']);
  };

  const deleteAssetDocument = async (id: string) => {
    const { error: err } = await supabase.from('fitout_asset_documents').delete().eq('id', id);
    if (err) throw err;
    await refresh(['documents']);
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
      if (rpcErr) {
        // The draft is saved, so show it rather than leave it to be entered twice.
        await refresh(['transfers', 'transferItems']);
        throw new Error(`Saved as a draft, but not completed: ${errorMessage(rpcErr)}`);
      }
    }

    await refresh(['transfers', 'transferItems', 'assets', 'locationStock', 'movements']);
  };

  const executeTransferAction = async (
    transferId: string,
    targetStatus: Exclude<TransferStatus, 'draft'>,
    responsiblePerson = OWNER_EMAIL
  ) => {
    // The database puts every cancelled in-transit asset back to "available"; those held by
    // someone should go back to "assigned", as they do when a transfer completes.
    const lineAssetIds = transferItems.filter((l) => l.transfer_id === transferId).map((l) => l.asset_id);
    const reassign =
      targetStatus === 'cancelled'
        ? assets
            .filter((a) => a.status === 'in_transit' && a.assigned_person && lineAssetIds.includes(a.id))
            .map((a) => a.id)
        : [];

    const { error: rpcErr } = await supabase.rpc('fitout_execute_transfer', {
      p_transfer_id: transferId,
      p_target_status: targetStatus,
      p_responsible_person: responsiblePerson,
    });
    if (rpcErr) throw rpcErr;

    let assignErr: unknown;
    if (reassign.length > 0) {
      const { error: err } = await supabase
        .from('fitout_assets')
        .update({ status: 'assigned' })
        .in('id', reassign);
      assignErr = err;
    }
    await refresh(['transfers', 'assets', 'locationStock', 'movements']);
    if (assignErr) {
      throw new Error(`Transfer cancelled, but its assets are marked Available, not Assigned: ${errorMessage(assignErr)}`);
    }
  };

  /** Records owned units that aren't anywhere yet as being at a location. */
  const placeOwnedStock = async (lines: StockLine[], locationId: string) => {
    try {
      await addStockAt(lines, locationId, 'correction', 'Owned stock put in place');
    } finally {
      await refresh(STOCK_TABLES);
    }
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

    let historyError: unknown;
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

      const { error: movErr } = await supabase.from('fitout_movement_history').insert({
        item_id: payload.item_id,
        source_location_id: payload.location_id,
        destination_location_id: payload.location_id,
        quantity: Math.max(1, Math.abs(safeNewQty - prevQty)),
        responsible_person: OWNER_EMAIL,
        movement_type: 'stock_adjustment',
        notes: `${payload.reason}: ${prevQty} -> ${safeNewQty}${payload.notes ? ` (${payload.notes})` : ''}`,
      });
      historyError = movErr;
      if (safeNewQty > prevQty) await raiseOwnedToPlaced([payload.item_id]);
    }

    await finish(STOCK_TABLES, historyError);
  };

  const startStocktake = async (locationId: string, notes?: string) => {
    // Lines are added only as things are counted, so an uncounted item is never taken as correct.
    const { error: err } = await supabase.from('fitout_stocktakes').insert({
      location_id: locationId,
      status: 'in_progress',
      started_by: OWNER_EMAIL,
      notes: notes || null,
    });
    if (err) throw err;
    await refresh(['stocktakes', 'stocktakeLines', 'locationStock']);
  };

  const upsertStocktakeLine = async (
    stocktakeId: string,
    itemId: string,
    expectedQty: number,
    countedQty: number
  ) => {
    const { error: err } = await supabase.from('fitout_stocktake_lines').upsert(
      {
        stocktake_id: stocktakeId,
        item_id: itemId,
        expected_qty: Math.max(0, expectedQty),
        counted_qty: Math.max(0, countedQty),
      },
      { onConflict: 'stocktake_id,item_id' }
    );
    if (err) throw err;
    await refresh(['stocktakeLines']);
  };

  /** Clears a count, so the item goes back to "not counted". */
  const removeStocktakeLine = async (lineId: string) => {
    const { error: err } = await supabase.from('fitout_stocktake_lines').delete().eq('id', lineId);
    if (err) throw err;
    await refresh(['stocktakeLines']);
  };

  const confirmStocktake = async (stocktakeId: string) => {
    const { error: rpcErr } = await supabase.rpc('fitout_confirm_stocktake', {
      p_stocktake_id: stocktakeId,
      p_confirmed_by: OWNER_EMAIL,
    });
    if (rpcErr) throw rpcErr;
    const countedUp = stocktakeLines
      .filter((l) => l.stocktake_id === stocktakeId && l.counted_qty > l.expected_qty)
      .map((l) => l.item_id);
    try {
      await raiseOwnedToPlaced(countedUp);
    } finally {
      await refresh(['stocktakes', 'stocktakeLines', ...STOCK_TABLES]);
    }
  };

  const cancelStocktake = async (stocktakeId: string) => {
    const { error: err } = await supabase
      .from('fitout_stocktakes')
      .update({ status: 'cancelled', completed_at: new Date().toISOString() })
      .eq('id', stocktakeId);
    if (err) throw err;
    await refresh(['stocktakes']);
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
    orders,
    orderLines,
    aiSettings: aiSettings[0] ?? null,
    ordersReady,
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
    receivePurchase,
    cancelPurchase,
    saveDrafts,
    updateOrderLine,
    deleteOrderLine,
    deleteDraft,
    moveOrderLine,
    placeOrder,
    receiveOrder,
    recordPaperwork,
    addItems,
    updateAiSettings,
    updateZone,
    createTask,
    updateTask,
    deleteTask,
    createSupplier,
    updateSupplier,
    deleteSupplier,
    createLocation,
    updateLocation,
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
    placeOwnedStock,
    adjustLocationStock,
    startStocktake,
    upsertStocktakeLine,
    removeStocktakeLine,
    confirmStocktake,
    cancelStocktake,
  };
}

export type FitoutData = ReturnType<typeof useFitoutData>;
