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
import { PriorityBadge } from './Badges';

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
  const [groupBySupplier, setGroupBySupplier] = useState(false);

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

  const renderRows = (list: FitoutItem[]) =>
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
          <td className="py-2.5 px-3 text-center tabular-nums font-semibold text-[#89917A]">
            {out}
          </td>
          <td className="py-2.5 px-3 text-center tabular-nums text-[#F4F4F0]/70">
            {item.ordered_qty}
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
                Record Order
              </button>
            )}
          </td>
        </tr>
      );
    });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#292C2D] pb-4">
        <div>
          <h1 className="text-xl font-semibold text-[#F4F4F0] tracking-tight">Shopping List</h1>
          <p className="text-xs text-[#F4F4F0]/55 mt-1">
            Auto-generated from outstanding inventory requirements &middot; Est. outstanding procurement:{' '}
            <span className="text-[#89917A] font-semibold tabular-nums">
              {formatGBP(totalOutstandingProcurement)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setGroupBySupplier((g) => !g)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs uppercase tracking-wider cursor-pointer ${
              groupBySupplier
                ? 'border-[#89917A] bg-[#202324] text-[#F4F4F0]'
                : 'border-[#292C2D] bg-[#202324] text-[#F4F4F0]/75'
            }`}
          >
            {groupBySupplier ? <List className="w-3.5 h-3.5" /> : <Layers className="w-3.5 h-3.5" />}
            {groupBySupplier ? 'Flat View' : 'Group by Supplier'}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#89917A] hover:bg-[#97a087] text-[#161819] text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as '' | ItemPriority)}
          className="bg-[#202324] border border-[#292C2D] px-2.5 py-1.5 text-xs text-[#F4F4F0]"
        >
          <option value="">All Priorities</option>
          <option value="essential">Essential Purchases</option>
          <option value="important">Important Purchases</option>
          <option value="advanced">Advanced Purchases</option>
        </select>

        <select
          value={supplierFilter}
          onChange={(e) => setSupplierFilter(e.target.value)}
          className="bg-[#202324] border border-[#292C2D] px-2.5 py-1.5 text-xs text-[#F4F4F0]"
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
          className="bg-[#202324] border border-[#292C2D] px-2.5 py-1.5 text-xs text-[#F4F4F0]"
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
          className="bg-[#202324] border border-[#292C2D] px-2.5 py-1.5 text-xs text-[#F4F4F0]"
        >
          <option value="all">All (Ordered &amp; Not Ordered)</option>
          <option value="not_ordered">Not Ordered Yet</option>
          <option value="ordered">Currently On Order</option>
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
                <div key={po.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-medium text-[#F4F4F0]">{it?.name ?? 'Item'}</span>
                    <span className="text-[#F4F4F0]/55 ml-2 tabular-nums">
                      Qty {po.received_qty}/{po.quantity} @ {formatGBP(Number(po.unit_price))}
                    </span>
                    {sup && <span className="text-[#F4F4F0]/50 ml-2">&middot; {sup.name}</span>}
                    {po.order_reference && (
                      <span className="text-[#F4F4F0]/45 ml-2">&middot; Ref: {po.order_reference}</span>
                    )}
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
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#89917A] text-[#161819] text-[11px] font-semibold uppercase cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      Mark Received
                    </button>
                    <button
                      type="button"
                      onClick={() => void onUpdatePurchase(po.id, { purchase_status: 'cancelled' })}
                      className="px-2 py-1 border border-[#292C2D] text-[11px] text-[#F4F4F0]/65 hover:text-rose-300 cursor-pointer"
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

      {/* Shopping Table */}
      {groupBySupplier ? (
        <div className="space-y-4">
          {grouped.map(([supplierName, list]) => {
            const subtotal = list.reduce(
              (s, i) => s + calcOutstanding(i) * (Number(i.estimated_unit_price) || 0),
              0
            );
            return (
              <div key={supplierName} className="border border-[#292C2D] bg-[#202324] overflow-x-auto">
                <div className="flex items-center justify-between px-4 py-2.5 bg-[#161819] border-b border-[#292C2D]">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#F4F4F0]">
                    {supplierName} ({list.length})
                  </span>
                  <span className="text-xs tabular-nums text-[#89917A] font-medium">
                    Est. {formatGBP(subtotal)}
                  </span>
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#292C2D] text-[11px] uppercase tracking-wider text-[#F4F4F0]/50">
                      <th className="py-2 px-3">Item</th>
                      <th className="py-2 px-3 text-center">Out</th>
                      <th className="py-2 px-3 text-center">Ord</th>
                      <th className="py-2 px-3">Priority</th>
                      <th className="py-2 px-3 text-right">Est. Unit</th>
                      <th className="py-2 px-3 text-right">Est. Total</th>
                      <th className="py-2 px-3">Supplier</th>
                      <th className="py-2 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#292C2D]">{renderRows(list)}</tbody>
                </table>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="border border-[#292C2D] bg-[#202324] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#292C2D] bg-[#161819] text-[11px] uppercase tracking-wider text-[#F4F4F0]/55">
                <th className="py-2.5 px-3">Item / Model</th>
                <th className="py-2.5 px-3 text-center">Out</th>
                <th className="py-2.5 px-3 text-center">Ord</th>
                <th className="py-2.5 px-3">Priority</th>
                <th className="py-2.5 px-3 text-right">Est. Unit</th>
                <th className="py-2.5 px-3 text-right">Est. Total</th>
                <th className="py-2.5 px-3">Supplier</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#292C2D]">
              {shoppingItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#F4F4F0]/50">
                    No outstanding items match the current filters.
                  </td>
                </tr>
              ) : (
                renderRows(shoppingItems)
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
