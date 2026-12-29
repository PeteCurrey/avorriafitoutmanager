import { useMemo, useState } from 'react';
import { Check, Download, ExternalLink, Layers, List, ShoppingBag } from 'lucide-react';
import { downloadCsv } from '../lib/csv';
import {
  calcOutstanding,
  formatGBP,
  type FitoutCategory,
  type FitoutItem,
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
  onOrderItem: (itemId: string) => void;
  onUpdatePurchase: (id: string, patch: Partial<FitoutPurchaseRecord>) => Promise<void>;
  onEditItem: (item: FitoutItem) => void;
}

export function ShoppingListView({
  items,
  categories,
  suppliers,
  purchases,
  onOrderItem,
  onUpdatePurchase,
  onEditItem,
}: ShoppingListViewProps) {
  const [priorityFilter, setPriorityFilter] = useState<'' | ItemPriority>('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [orderStateFilter, setOrderStateFilter] = useState<'all' | 'not_ordered' | 'ordered'>('all');
  const [groupBySupplier, setGroupBySupplier] = useState(true);

  const supplierMap = useMemo(() => new Map(suppliers.map((s) => [s.id, s])), [suppliers]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const shoppingItems = useMemo(() => {
    return items.filter((item) => {
      if (item.status === 'not_required') return false;
      const out = calcOutstanding(item);
      const hasOpenOrder = item.ordered_qty > 0;
      if (out <= 0 && !hasOpenOrder) return false;
      if (priorityFilter && item.priority !== priorityFilter) return false;
      if (supplierFilter && item.supplier_id !== supplierFilter) return false;
      if (categoryFilter && item.category_id !== categoryFilter) return false;
      if (orderStateFilter === 'not_ordered' && out <= 0) return false;
      if (orderStateFilter === 'ordered' && !hasOpenOrder) return false;
      return true;
    });
  }, [items, priorityFilter, supplierFilter, categoryFilter, orderStateFilter]);

  const openOrders = useMemo(
    () => purchases.filter((p) => p.purchase_status === 'ordered' || p.purchase_status === 'partially_received'),
    [purchases]
  );

  const totalOutstandingProcurement = useMemo(
    () =>
      shoppingItems.reduce(
        (sum, i) => sum + calcOutstanding(i) * (Number(i.estimated_unit_price) || 0),
        0
      ),
    [shoppingItems]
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
        const out = calcOutstanding(i);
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
    <div className="md:hidden divide-y divide-[#292C2D]">
      {list.map((item) => {
        const out = calcOutstanding(item);
        const est = Number(item.estimated_unit_price) || 0;
        const lineTotal = out * est;
        const supplier = item.supplier_id ? supplierMap.get(item.supplier_id) : undefined;
        return (
          <div key={item.id} className="p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <button type="button" onClick={() => onEditItem(item)} className="text-left min-w-0 cursor-pointer">
                <div className="text-sm font-medium text-[#F4F4F0] leading-snug">{item.name}</div>
                <div className="text-xs text-[#F4F4F0]/55 mt-0.5">
                  {item.manufacturer ?? 'Generic'}
                  {item.model_sku ? ` · ${item.model_sku}` : ''}
                </div>
              </button>
              <PriorityBadge priority={item.priority} />
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <StatusBadge status={item.status} />
                <span className="tabular-nums text-[#F4F4F0]/75">
                  Need <strong className="text-[#89917A]">{out}</strong>
                  {item.ordered_qty > 0 ? ` · Ord ${item.ordered_qty}` : ''}
                </span>
              </div>
              <div className="tabular-nums font-medium text-[#F4F4F0]">
                {formatGBP(lineTotal || est)}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="text-[11px] text-[#F4F4F0]/55 truncate">
                {supplier ? supplier.name : 'Unassigned supplier'}
                {item.supplier_url && (
                  <a
                    href={item.supplier_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 ml-2 text-[#89917A] underline"
                  >
                    Product Link <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              {out > 0 && (
                <button
                  type="button"
                  onClick={() => onOrderItem(item.id)}
                  className="shrink-0 inline-flex items-center gap-1.5 min-h-[38px] px-3 bg-[#89917A] active:bg-[#7b836d] text-[#161819] text-xs font-semibold uppercase tracking-wider cursor-pointer"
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
      const out = calcOutstanding(item);
      const est = Number(item.estimated_unit_price) || 0;
      const lineTotal = out * est;
      const supplier = item.supplier_id ? supplierMap.get(item.supplier_id) : undefined;
      return (
        <tr key={item.id} className="hover:bg-[#161819]/45">
          <td className="py-2.5 px-3">
            <button
              type="button"
              onClick={() => onEditItem(item)}
              className="font-medium text-[#F4F4F0] hover:text-[#89917A] text-left cursor-pointer"
            >
              {item.name}
            </button>
            <div className="text-[11px] text-[#F4F4F0]/50">
              {item.manufacturer ?? '—'}
              {item.model_sku ? ` · ${item.model_sku}` : ''}
            </div>
          </td>
          <td className="py-2.5 px-3 text-center tabular-nums font-semibold text-[#89917A]">{out}</td>
          <td className="py-2.5 px-3 text-center tabular-nums text-[#F4F4F0]/70">{item.ordered_qty}</td>
          <td className="py-2.5 px-3">
            <StatusBadge status={item.status} />
          </td>
          <td className="py-2.5 px-3">
            <PriorityBadge priority={item.priority} />
          </td>
          <td className="py-2.5 px-3 text-right tabular-nums">{formatGBP(item.estimated_unit_price)}</td>
          <td className="py-2.5 px-3 text-right tabular-nums font-medium">{formatGBP(lineTotal)}</td>
          <td className="py-2.5 px-3 text-xs text-[#F4F4F0]/75">
            {supplier ? supplier.name : 'Unassigned'}
            {item.supplier_url && (
              <a
                href={item.supplier_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 ml-2 text-[#89917A] hover:underline"
              >
                Link <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </td>
          <td className="py-2.5 px-3 text-right">
            {out > 0 && (
              <button
                type="button"
                onClick={() => onOrderItem(item.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#292C2D] bg-[#161819] hover:border-[#89917A] text-[11px] text-[#F4F4F0] cursor-pointer"
              >
                <ShoppingBag className="w-3 h-3 text-[#89917A]" />
                Order
              </button>
            )}
          </td>
        </tr>
      );
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[#292C2D] pb-4">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold text-[#F4F4F0] tracking-tight">Shopping List</h1>
          <p className="text-xs text-[#F4F4F0]/55 mt-0.5">
            {shoppingItems.length} items &middot; Est. total:{' '}
            <span className="text-[#89917A] font-semibold tabular-nums">
              {formatGBP(totalOutstandingProcurement)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setGroupBySupplier((g) => !g)}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 border border-[#292C2D] bg-[#202324] text-xs uppercase tracking-wider text-[#F4F4F0] cursor-pointer"
          >
            {groupBySupplier ? <List className="w-3.5 h-3.5" /> : <Layers className="w-3.5 h-3.5" />}
            {groupBySupplier ? 'Flat' : 'By Supplier'}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 bg-[#89917A] hover:bg-[#97a087] text-[#161819] text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as '' | ItemPriority)}
          className="min-h-[40px] bg-[#202324] border border-[#292C2D] px-2.5 text-xs text-[#F4F4F0]"
        >
          <option value="">All Priorities</option>
          <option value="essential">Essential</option>
          <option value="important">Important</option>
          <option value="advanced">Advanced</option>
        </select>

        <select
          value={supplierFilter}
          onChange={(e) => setSupplierFilter(e.target.value)}
          className="min-h-[40px] bg-[#202324] border border-[#292C2D] px-2.5 text-xs text-[#F4F4F0]"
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
          className="min-h-[40px] bg-[#202324] border border-[#292C2D] px-2.5 text-xs text-[#F4F4F0]"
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
          className="min-h-[40px] bg-[#202324] border border-[#292C2D] px-2.5 text-xs text-[#F4F4F0]"
        >
          <option value="all">All Items</option>
          <option value="not_ordered">Not Ordered</option>
          <option value="ordered">On Order</option>
        </select>
      </div>

      {/* Active Open Orders Queue */}
      {openOrders.length > 0 && (
        <div className="border border-[#292C2D] bg-[#202324]">
          <div className="px-4 py-2.5 border-b border-[#292C2D] bg-[#161819] text-xs font-semibold uppercase tracking-wider text-[#89917A]">
            Open Purchase Orders ({openOrders.length})
          </div>
          <div className="divide-y divide-[#292C2D]">
            {openOrders.map((po) => {
              const it = itemMap.get(po.item_id);
              const sup = po.supplier_id ? supplierMap.get(po.supplier_id) : undefined;
              return (
                <div key={po.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
                  <div>
                    <div className="font-medium text-[#F4F4F0]">{it?.name ?? 'Item'}</div>
                    <div className="text-[#F4F4F0]/55 mt-0.5 tabular-nums">
                      {po.received_qty}/{po.quantity} received @ {formatGBP(Number(po.unit_price))}
                      {sup ? ` · ${sup.name}` : ''}
                      {po.order_reference ? ` · Ref: ${po.order_reference}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdatePurchase(po.id, {
                          purchase_status: 'received',
                          received_qty: po.quantity,
                          received_date: new Date().toISOString().slice(0, 10),
                        })
                      }
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 min-h-[38px] px-3 bg-[#89917A] text-[#161819] text-xs font-semibold uppercase cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark Received
                    </button>
                    <button
                      type="button"
                      onClick={() => void onUpdatePurchase(po.id, { purchase_status: 'cancelled' })}
                      className="min-h-[38px] px-3 border border-[#292C2D] text-xs text-[#F4F4F0]/70 hover:text-rose-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Supplier-Grouped or Flat List */}
      {groupBySupplier ? (
        <div className="space-y-4">
          {grouped.length === 0 ? (
            <div className="border border-[#292C2D] bg-[#202324] p-6 text-center text-xs text-[#F4F4F0]/55">
              No outstanding items match the current filters.
            </div>
          ) : (
            grouped.map(([supplierName, list]) => {
              const subtotal = list.reduce(
                (s, i) => s + calcOutstanding(i) * (Number(i.estimated_unit_price) || 0),
                0
              );
              return (
                <div key={supplierName} className="border border-[#292C2D] bg-[#202324]">
                  <div className="flex items-center justify-between px-4 py-2.5 bg-[#161819] border-b border-[#292C2D]">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#F4F4F0]">
                      {supplierName} ({list.length})
                    </span>
                    <span className="text-xs tabular-nums text-[#89917A] font-semibold">
                      {formatGBP(subtotal)}
                    </span>
                  </div>
                  {renderMobileCards(list)}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#292C2D] text-[11px] uppercase tracking-wider text-[#F4F4F0]/50">
                          <th className="py-2 px-3">Item</th>
                          <th className="py-2 px-3 text-center">Out</th>
                          <th className="py-2 px-3 text-center">Ord</th>
                          <th className="py-2 px-3">Status</th>
                          <th className="py-2 px-3">Priority</th>
                          <th className="py-2 px-3 text-right">Est. Unit</th>
                          <th className="py-2 px-3 text-right">Est. Total</th>
                          <th className="py-2 px-3">Supplier</th>
                          <th className="py-2 px-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#292C2D]">{renderDesktopRows(list)}</tbody>
                    </table>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="border border-[#292C2D] bg-[#202324]">
          {shoppingItems.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#F4F4F0]/55">
              No outstanding items match the current filters.
            </div>
          ) : (
            <>
              {renderMobileCards(shoppingItems)}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#292C2D] bg-[#161819] text-[11px] uppercase tracking-wider text-[#F4F4F0]/55">
                      <th className="py-2.5 px-3">Item / Model</th>
                      <th className="py-2.5 px-3 text-center">Out</th>
                      <th className="py-2.5 px-3 text-center">Ord</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Priority</th>
                      <th className="py-2.5 px-3 text-right">Est. Unit</th>
                      <th className="py-2.5 px-3 text-right">Est. Total</th>
                      <th className="py-2.5 px-3">Supplier</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#292C2D]">{renderDesktopRows(shoppingItems)}</tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
