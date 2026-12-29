import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  calcOutstanding,
  deriveStatus,
  type FitoutCategory,
  type FitoutItem,
  type FitoutPurchaseRecord,
  type FitoutSupplier,
  type FitoutTask,
  type FitoutZone,
  type ItemStatus,
} from '../types/fitout';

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
}

export function useFitoutData(enabled: boolean) {
  const [categories, setCategories] = useState<FitoutCategory[]>([]);
  const [zones, setZones] = useState<FitoutZone[]>([]);
  const [suppliers, setSuppliers] = useState<FitoutSupplier[]>([]);
  const [items, setItems] = useState<FitoutItem[]>([]);
  const [purchases, setPurchases] = useState<FitoutPurchaseRecord[]>([]);
  const [tasks, setTasks] = useState<FitoutTask[]>([]);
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
    };
  }, [items, purchases, tasks]);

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
    const { error: err } = await supabase
      .from('fitout_items')
      .update({ status })
      .in('id', ids);
    if (err) throw err;
    await refresh();
  };

  // Purchases (DB trigger keeps fitout_items quantities/status in sync)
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
    const { error: err } = await supabase
      .from('fitout_purchase_records')
      .update(patch)
      .eq('id', id);
    if (err) throw err;
    await refresh();
  };

  // Zones
  const updateZone = async (id: string, patch: Partial<FitoutZone>) => {
    const { error: err } = await supabase.from('fitout_zones').update(patch).eq('id', id);
    if (err) throw err;
    await refresh();
  };

  // Tasks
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

  // Suppliers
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

  return {
    categories,
    zones,
    suppliers,
    items,
    purchases,
    tasks,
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
  };
}
