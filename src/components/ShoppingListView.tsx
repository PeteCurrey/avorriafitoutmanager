import { useCallback, useMemo, useState } from 'react';
import { Check, Download, ExternalLink, Layers, List, ShoppingBag } from 'lucide-react';
import { MOST_AT_ONCE, type BuildLine } from '../hooks/useSam';
import { quantityToBuy } from '../lib/sam/workshop';
import { downloadCsv } from '../lib/csv';
import {
  formatGBP,
  type FitoutCategory,
  type FitoutItem,
  type FitoutLocation,
  type FitoutLocationStock,
  type FitoutPurchaseRecord,
  type FitoutSupplier,
  type ItemPriority,
} from '../types/fitout';
import { PriorityBadge, StatusBadge } from './Badges';

interface ShoppingListViewProps {
  items: FitoutItem[];
  categories: FitoutCategory[];
  suppliers: FitoutSupplier[];
  purchases: FitoutPurchaseRecord[];
  locations: FitoutLocation[];
  onOrderItem: (itemId: string) => void;
  onReceivePurchase: (purchase: FitoutPurchaseRecord, quantity: number, locationId: string | null) => Promise<void>;
  onCancelPurchase: (purchase: FitoutPurchaseRecord) => Promise<void>;
  onEditItem: (item: FitoutItem) => void;
  locationStock: FitoutLocationStock[];
  inDrafts: Map<string, number>;
  canBuild: boolean;
  onBuildOrders: (lines: BuildLine[]) => void;
}

export function ShoppingListView({
  items,
  categories,
  suppliers,
  purchases,
  locations,
  onOrderItem,
  onReceivePurchase,
  onCancelPurchase,
  onEditItem,
  locationStock,
  inDrafts,
  canBuild,
  onBuildOrders,
}: ShoppingListViewProps) {
  const [priorityFilter, setPriorityFilter] = useState<'' | ItemPriority>('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [orderStateFilter, setOrderStateFilter] = useState<'all' | 'not_ordered' | 'ordered'>('all');
  const [receivingId, setReceivingId] = useState<string | null>(null);
  const [arrivedQty, setArrivedQty] = useState(1);
  const [placeAt, setPlaceAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [groupBySupplier, setGroupBySupplier] = useState(true);

  /** Short of the plan, or below a minimum somewhere. */
  const needed = useCallback((item: FitoutItem) => quantityToBuy(item, locationStock, 0), [locationStock]);

  const supplierMap = useMemo(() => new Map(suppliers.map((s) => [s.id, s])), [suppliers]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const shoppingItems = useMemo(() => {
    return items.filter((item) => {
      if (item.status === 'not_required') return false;
      const out = needed(item);
      const hasOpenOrder = item.ordered_qty > 0;
      if (out <= 0 && !hasOpenOrder) return false;
      if (priorityFilter && item.priority !== priorityFilter) return false;
      if (supplierFilter && item.supplier_id !== supplierFilter) return false;
      if (categoryFilter && item.category_id !== categoryFilter) return false;
      if (orderStateFilter === 'not_ordered' && out <= 0) return false;
      if (orderStateFilter === 'ordered' && !hasOpenOrder) return false;
      return true;
    });
  }, [items, needed, priorityFilter, supplierFilter, categoryFilter, orderStateFilter]);

  const openOrders = useMemo(
    () => purchases.filter((p) => p.purchase_status === 'ordered' || p.purchase_status === 'partially_received'),
    [purchases]
  );

  const totalOutstandingProcurement = useMemo(
    () =>
      shoppingItems.reduce(
        (sum, i) => sum + needed(i) * (Number(i.estimated_unit_price) || 0),
        0
      ),
    [shoppingItems, needed]
  );

  const grouped = useMemo(() => {
    const map = new Map<string, FitoutItem[]>();
    shoppingItems.forEach((item) => {
      const key = item.supplier_id ? supplierMap.get(item.supplier_id)?.name ?? 'Unassigned' : 'Unassigned';
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [shoppingItems, supplierMap]);

  const toBuild = shoppingItems
    .map((item) => ({ item, newItem: null, quantity: quantityToBuy(item, locationStock, inDrafts.get(item.id) ?? 0) }))
    .filter((l) => l.quantity > 0);

  const runOrderAction = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
      setReceivingId(null);
    } catch {
      // The reason has already been shown as a message.
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `avorria-shopping-list-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Item',
        'Manufacturer',
        'Model/SKU',
        'Category',
        'Priority',
        'Outstanding Qty',
        'Ordered Qty',
        'Est. Unit Cost (GBP)',
        'Est. Line Total (GBP)',
        'Supplier',
        'Product URL',
        'Purchase Status',
      ],
      shoppingItems.map((i) => {
        const out = needed(i);
        const est = Number(i.estimated_unit_price) || 0;
        return [
          i.name,
          i.manufacturer ?? '',
          i.model_sku ?? '',
          categoryMap.get(i.category_id)?.name ?? '',
          i.priority,
          out,
          i.ordered_qty,
          est || '',
          out * est || '',
          i.supplier_id ? supplierMap.get(i.supplier_id)?.name ?? '' : '',
          i.supplier_url ?? '',
          i.ordered_qty > 0 && out === 0 ? 'Ordered' : out > 0 ? 'To Order' : 'Owned',
        ];
      })
    );
  };

  const renderMobileCards = (list: FitoutItem[]) => (
    <div className="md:hidden divide-y divide-[#161819]/[0.06]">
      {list.map((item) => {
        const out = needed(item);
        const est = Number(item.estimated_unit_price) || 0;
        const lineTotal = out * est;
        const supplier = item.supplier_id ? supplierMap.get(item.supplier_id) : undefined;
        return (
          <div key={item.id} className="p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <button type="button" onClick={() => onEditItem(item)} className="text-left min-w-0 cursor-pointer">
                <div className="text-sm font-medium text-[#161819] leading-snug">{item.name}</div>
                <div className="text-xs text-[#848682] mt-0.5">
                  {item.manufacturer ?? 'Generic'}
                  {item.model_sku ? ` · ${item.model_sku}` : ''}
                </div>
              </button>
              <PriorityBadge priority={item.priority} />
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <StatusBadge status={item.status} />
                <span className="tabular-nums text-[#5C5E5B]">
                  Need <strong className="text-[#4b523f]">{out}</strong>
                  {item.ordered_qty > 0 ? ` · Ord ${item.ordered_qty}` : ''}
                </span>
              </div>
              <div className="tabular-nums font-medium text-[#161819]">
                {formatGBP(lineTotal || est)}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="text-[11px] text-[#848682] truncate">
                {supplier ? supplier.name : 'Unassigned supplier'}
                {item.supplier_url && (
                  <a
                    href={item.supplier_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 ml-2 text-[#4b523f] underline"
                  >
                    Product Link <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              {out > 0 && (
                <button
                  type="button"
                  onClick={() => onOrderItem(item.id)}
                  className="shrink-0 inline-flex items-center gap-1.5 min-h-[38px] px-3.5 av-btn-primary text-xs cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Order
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );

  const renderDesktopRows = (list: FitoutItem[]) =>
    list.map((item) => {
      const out = needed(item);
      const est = Number(item.estimated_unit_price) || 0;
      const lineTotal = out * est;
      const supplier = item.supplier_id ? supplierMap.get(item.supplier_id) : undefined;
      return (
        <tr key={item.id} className="hover:bg-[#F0F0ED]/60 transition-colors">
          <td className="py-3 px-4">
            <button
              type="button"
              onClick={() => onEditItem(item)}
              className="font-medium text-[#161819] hover:underline text-left cursor-pointer"
            >
              {item.name}
            </button>
            <div className="text-[11px] text-[#848682]">
              {item.manufacturer ?? '—'}
              {item.model_sku ? ` · ${item.model_sku}` : ''}
            </div>
          </td>
          <td className="py-3 px-3 text-center tabular-nums font-semibold text-[#4b523f]">{out}</td>
          <td className="py-3 px-3 text-center tabular-nums text-[#5C5E5B]">{item.ordered_qty}</td>
          <td className="py-3 px-3">
            <StatusBadge status={item.status} />
          </td>
          <td className="py-3 px-3">
            <PriorityBadge priority={item.priority} />
          </td>
          <td className="py-3 px-3 text-right tabular-nums">{formatGBP(item.estimated_unit_price)}</td>
          <td className="py-3 px-3 text-right tabular-nums font-medium">{formatGBP(lineTotal)}</td>
          <td className="py-3 px-3 text-xs text-[#5C5E5B]">
            {supplier ? supplier.name : 'Unassigned'}
            {item.supplier_url && (
              <a
                href={item.supplier_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 ml-2 text-[#4b523f] hover:underline"
              >
                Link <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </td>
          <td className="py-3 px-4 text-right">
            {out > 0 && (
              <button
                type="button"
                onClick={() => onOrderItem(item.id)}
                className="inline-flex items-center gap-1 px-3 py-1.5 av-btn-primary text-[11px] cursor-pointer"
              >
                <ShoppingBag className="w-3 h-3" />
                Order
              </button>
            )}
          </td>
        </tr>
      );
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl av-heading">Shopping List</h1>
          <p className="text-xs text-[#848682] mt-0.5">
            {shoppingItems.length} items &middot; Est. total:{' '}
            <span className="text-[#161819] font-medium tabular-nums">
              {formatGBP(totalOutstandingProcurement)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setGroupBySupplier((g) => !g)}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 av-btn-secondary text-xs cursor-pointer"
          >
            {groupBySupplier ? <List className="w-3.5 h-3.5" /> : <Layers className="w-3.5 h-3.5" />}
            {groupBySupplier ? 'Flat View' : 'By Supplier'}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 av-btn-primary text-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {canBuild && toBuild.length > 0 && (
        <div className="av-card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-xs text-[#5C5E5B]">
            {toBuild.length > MOST_AT_ONCE
              ? `Sam can price ${MOST_AT_ONCE} items at once. Use the filters to narrow these ${toBuild.length} down.`
              : `Sam can find suppliers and today’s prices for these ${toBuild.length}, and draft an order for each shop.`}
          </p>
          <button
            type="button"
            disabled={toBuild.length > MOST_AT_ONCE}
            onClick={() => onBuildOrders(toBuild)}
            className="shrink-0 min-h-[42px] px-5 av-btn-primary text-xs cursor-pointer"
          >
            Draft orders for these
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as '' | ItemPriority)}
          className="min-h-[40px] av-input px-3 text-xs"
        >
          <option value="">All Priorities</option>
          <option value="essential">Essential</option>
          <option value="important">Important</option>
          <option value="advanced">Advanced</option>
        </select>

        <select
          value={supplierFilter}
          onChange={(e) => setSupplierFilter(e.target.value)}
          className="min-h-[40px] av-input px-3 text-xs"
        >
          <option value="">All Suppliers</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="min-h-[40px] av-input px-3 text-xs"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code}. {c.name}
            </option>
          ))}
        </select>

        <select
          value={orderStateFilter}
          onChange={(e) => setOrderStateFilter(e.target.value as 'all' | 'not_ordered' | 'ordered')}
          className="min-h-[40px] av-input px-3 text-xs"
        >
          <option value="all">All Items</option>
          <option value="not_ordered">Not Ordered</option>
          <option value="ordered">On Order</option>
        </select>
      </div>

      {/* Open Purchase Orders */}
      {openOrders.length > 0 && (
        <div className="av-card overflow-hidden">
          <div className="px-4 py-3 border-b border-[#161819]/[0.06] text-xs font-medium text-[#161819]">
            Open Purchase Orders ({openOrders.length})
          </div>
          <div className="divide-y divide-[#161819]/[0.06]">
            {openOrders.map((po) => {
              const it = itemMap.get(po.item_id);
              const sup = po.supplier_id ? supplierMap.get(po.supplier_id) : undefined;
              return (
                <div key={po.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
                  <div>
                    <div className="font-medium text-[#161819]">{it?.name ?? 'Item'}</div>
                    <div className="text-[#848682] mt-0.5 tabular-nums">
                      {po.received_qty}/{po.quantity} received @ {formatGBP(Number(po.unit_price))}
                      {sup ? ` · ${sup.name}` : ''}
                      {po.order_reference ? ` · Ref: ${po.order_reference}` : ''}
                    </div>
                  </div>
                  {receivingId === po.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void runOrderAction(() => onReceivePurchase(po, arrivedQty, placeAt || null));
                      }}
                      className="flex flex-wrap items-end gap-2"
                    >
                      <label className="text-[11px] text-[#848682]">
                        Arrived (of {po.quantity - po.received_qty})
                        <input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={po.quantity - po.received_qty}
                          required
                          value={arrivedQty || ''}
                          onChange={(e) => setArrivedQty(Number(e.target.value))}
                          className="block mt-1 w-24 min-h-[38px] av-input px-2 text-center text-sm tabular-nums"
                        />
                      </label>
                      <label className="text-[11px] text-[#848682] flex-1 min-w-[10rem]">
                        Put in
                        <select
                          value={placeAt}
                          onChange={(e) => setPlaceAt(e.target.value)}
                          className="block mt-1 w-full min-h-[38px] av-input px-2 text-xs"
                        >
                          <option value="">Decide later</option>
                          {locations
                            .filter((l) => l.status === 'active')
                            .map((l) => (
                              <option key={l.id} value={l.id}>
                                {l.name} ({l.reference_code})
                              </option>
                            ))}
                        </select>
                      </label>
                      <button
                        type="submit"
                        disabled={busy}
                        className="min-h-[38px] px-3.5 av-btn-primary text-xs cursor-pointer"
                      >
                        {busy ? 'Saving…' : 'Save Delivery'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setReceivingId(null)}
                        className="min-h-[38px] px-3.5 av-btn-secondary text-xs cursor-pointer"
                      >
                        Back
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setArrivedQty(po.quantity - po.received_qty);
                          setReceivingId(po.id);
                        }}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 min-h-[38px] px-3.5 av-btn-primary text-xs cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Receive
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void runOrderAction(() => onCancelPurchase(po))}
                        className="min-h-[38px] px-3.5 rounded-full border border-rose-500/30 bg-rose-500/10 text-xs text-rose-700 cursor-pointer"
                      >
                        {po.received_qty > 0 ? `Cancel remaining ${po.quantity - po.received_qty}` : 'Cancel'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {groupBySupplier ? (
        <div className="space-y-4">
          {grouped.length === 0 ? (
            <div className="av-card p-8 text-center text-xs text-[#848682]">
              No outstanding items match the current filters.
            </div>
          ) : (
            grouped.map(([supplierName, list]) => {
              const subtotal = list.reduce(
                (s, i) => s + needed(i) * (Number(i.estimated_unit_price) || 0),
                0
              );
              return (
                <div key={supplierName} className="av-card overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#161819]/[0.06] bg-[#F0F0ED]/50">
                    <span className="text-xs font-medium text-[#161819]">
                      {supplierName} ({list.length})
                    </span>
                    <span className="text-xs tabular-nums text-[#4b523f] font-semibold">
                      {formatGBP(subtotal)}
                    </span>
                  </div>
                  {renderMobileCards(list)}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#161819]/[0.06] text-[11px] text-[#848682]">
                          <th className="py-2.5 px-4 font-medium">Item</th>
                          <th className="py-2.5 px-3 text-center font-medium">Out</th>
                          <th className="py-2.5 px-3 text-center font-medium">Ord</th>
                          <th className="py-2.5 px-3 font-medium">Status</th>
                          <th className="py-2.5 px-3 font-medium">Priority</th>
                          <th className="py-2.5 px-3 text-right font-medium">Est. Unit</th>
                          <th className="py-2.5 px-3 text-right font-medium">Est. Total</th>
                          <th className="py-2.5 px-3 font-medium">Supplier</th>
                          <th className="py-2.5 px-4 text-right font-medium">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#161819]/[0.06]">{renderDesktopRows(list)}</tbody>
                    </table>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="av-card overflow-hidden">
          {shoppingItems.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#848682]">
              No outstanding items match the current filters.
            </div>
          ) : (
            <>
              {renderMobileCards(shoppingItems)}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#161819]/[0.06] text-[11px] text-[#848682]">
                      <th className="py-2.5 px-4 font-medium">Item / Model</th>
                      <th className="py-2.5 px-3 text-center font-medium">Out</th>
                      <th className="py-2.5 px-3 text-center font-medium">Ord</th>
                      <th className="py-2.5 px-3 font-medium">Status</th>
                      <th className="py-2.5 px-3 font-medium">Priority</th>
                      <th className="py-2.5 px-3 text-right font-medium">Est. Unit</th>
                      <th className="py-2.5 px-3 text-right font-medium">Est. Total</th>
                      <th className="py-2.5 px-3 font-medium">Supplier</th>
                      <th className="py-2.5 px-4 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#161819]/[0.06]">{renderDesktopRows(shoppingItems)}</tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
