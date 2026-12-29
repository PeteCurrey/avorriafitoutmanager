import { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Edit3,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { downloadCsv } from '../lib/csv';
import {
  calcOutstanding,
  formatGBP,
  type FitoutCategory,
  type FitoutItem,
  type FitoutSupplier,
  type FitoutZone,
  type ItemPriority,
  type ItemStatus,
} from '../types/fitout';
import { PriorityBadge, StatusBadge } from './Badges';

interface InventoryViewProps {
  title: string;
  subtitle: string;
  items: FitoutItem[];
  categories: FitoutCategory[];
  zones: FitoutZone[];
  suppliers: FitoutSupplier[];
  onAddItem: () => void;
  onEditItem: (item: FitoutItem) => void;
  onDuplicateItem: (item: FitoutItem) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onUpdateItem: (id: string, patch: Partial<FitoutItem>) => Promise<void>;
  onBulkStatus: (ids: string[], status: ItemStatus) => Promise<void>;
  onOrderItem: (itemId: string) => void;
}

type SortKey = 'name' | 'price' | 'status' | 'priority' | 'outstanding';

export function InventoryView({
  title,
  subtitle,
  items,
  categories,
  zones,
  suppliers,
  onAddItem,
  onEditItem,
  onDuplicateItem,
  onDeleteItem,
  onUpdateItem,
  onBulkStatus,
  onOrderItem,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [zoneFilter, setZoneFilter] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatusValue, setBulkStatusValue] = useState<ItemStatus>('owned');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const zoneMap = useMemo(() => new Map(zones.map((z) => [z.id, z])), [zones]);
  const supplierMap = useMemo(() => new Map(suppliers.map((s) => [s.id, s])), [suppliers]);

  const brands = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => {
      if (i.manufacturer) set.add(i.manufacturer);
    });
    return Array.from(set).sort();
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item) => {
      if (categoryFilter && item.category_id !== categoryFilter) return false;
      if (statusFilter && item.status !== statusFilter) return false;
      if (priorityFilter && item.priority !== priorityFilter) return false;
      if (brandFilter && item.manufacturer !== brandFilter) return false;
      if (zoneFilter && item.zone_id !== zoneFilter) return false;
      if (q) {
        const hay = [item.name, item.model_sku, item.manufacturer, item.subcategory]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const priorityRank: Record<ItemPriority, number> = { essential: 0, important: 1, advanced: 2 };
    const statusRank: Record<ItemStatus, number> = {
      not_acquired: 0,
      partially_acquired: 1,
      ordered: 2,
      owned: 3,
      not_required: 4,
    };

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortBy === 'price')
        cmp = (Number(a.estimated_unit_price) || 0) - (Number(b.estimated_unit_price) || 0);
      else if (sortBy === 'status') cmp = statusRank[a.status] - statusRank[b.status];
      else if (sortBy === 'priority') cmp = priorityRank[a.priority] - priorityRank[b.priority];
      else if (sortBy === 'outstanding') cmp = calcOutstanding(a) - calcOutstanding(b);
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [items, search, categoryFilter, statusFilter, priorityFilter, brandFilter, zoneFilter, sortBy, sortDir]);

  const toggleSelectAll = () => {
    if (selectedIds.length === filtered.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((i) => i.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleExportCsv = () => {
    downloadCsv(
      `avorria-inventory-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Name',
        'Category',
        'Subcategory',
        'Manufacturer',
        'Model/SKU',
        'Required',
        'Owned',
        'Ordered',
        'Outstanding',
        'Status',
        'Priority',
        'Est. Unit Price (GBP)',
        'Actual Unit Price (GBP)',
        'Supplier',
        'Zone',
        'Storage Location',
      ],
      filtered.map((i) => [
        i.name,
        categoryMap.get(i.category_id)?.name ?? '',
        i.subcategory ?? '',
        i.manufacturer ?? '',
        i.model_sku ?? '',
        i.required_qty,
        i.owned_qty,
        i.ordered_qty,
        calcOutstanding(i),
        i.status,
        i.priority,
        i.estimated_unit_price ?? '',
        i.actual_unit_price ?? '',
        i.supplier_id ? supplierMap.get(i.supplier_id)?.name ?? '' : '',
        i.zone_id ? zoneMap.get(i.zone_id)?.name ?? '' : '',
        i.storage_location ?? '',
      ])
    );
  };

  const handleApplyBulk = async () => {
    if (selectedIds.length === 0) return;
    await onBulkStatus(selectedIds, bulkStatusValue);
    setSelectedIds([]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#292C2D] pb-4">
        <div>
          <h1 className="text-xl font-semibold text-[#F4F4F0] tracking-tight">{title}</h1>
          <p className="text-xs text-[#F4F4F0]/55 mt-1">
            {subtitle} &middot; Showing {filtered.length} of {items.length} records
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#292C2D] bg-[#202324] hover:border-[#3a3e40] text-xs uppercase tracking-wider text-[#F4F4F0]/85 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onAddItem}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#89917A] hover:bg-[#97a087] text-[#161819] text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Item
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
        <div className="lg:col-span-2 relative">
          <Search className="w-3.5 h-3.5 text-[#F4F4F0]/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, SKU, manufacturer…"
            className="w-full bg-[#202324] border border-[#292C2D] pl-8 pr-3 py-1.5 text-xs text-[#F4F4F0] focus:outline-none focus:border-[#89917A]"
          />
        </div>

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
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-[#202324] border border-[#292C2D] px-2.5 py-1.5 text-xs text-[#F4F4F0]"
        >
          <option value="">All Statuses</option>
          <option value="not_acquired">Not acquired</option>
          <option value="partially_acquired">Partially acquired</option>
          <option value="ordered">Ordered</option>
          <option value="owned">Owned</option>
          <option value="not_required">Not required</option>
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="bg-[#202324] border border-[#292C2D] px-2.5 py-1.5 text-xs text-[#F4F4F0]"
        >
          <option value="">All Priorities</option>
          <option value="essential">Essential</option>
          <option value="important">Important</option>
          <option value="advanced">Advanced</option>
        </select>

        <select
          value={brandFilter}
          onChange={(e) => setBrandFilter(e.target.value)}
          className="bg-[#202324] border border-[#292C2D] px-2.5 py-1.5 text-xs text-[#F4F4F0]"
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>

        <select
          value={zoneFilter}
          onChange={(e) => setZoneFilter(e.target.value)}
          className="bg-[#202324] border border-[#292C2D] px-2.5 py-1.5 text-xs text-[#F4F4F0]"
        >
          <option value="">All Zones</option>
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.code} — {z.name}
            </option>
          ))}
        </select>
      </div>

      {/* Sort & Bulk Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#202324] border border-[#292C2D] px-3 py-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="text-[#F4F4F0]/55">Sort:</span>
          {(['name', 'priority', 'status', 'price', 'outstanding'] as SortKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                if (sortBy === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                else {
                  setSortBy(key);
                  setSortDir('asc');
                }
              }}
              className={`px-2 py-0.5 border text-[11px] uppercase tracking-wider cursor-pointer ${
                sortBy === key
                  ? 'border-[#89917A] text-[#F4F4F0] bg-[#161819]'
                  : 'border-transparent text-[#F4F4F0]/60 hover:text-[#F4F4F0]'
              }`}
            >
              {key} {sortBy === key ? (sortDir === 'asc' ? '↑' : '↓') : ''}
            </button>
          ))}
        </div>

        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#89917A] tabular-nums">{selectedIds.length} selected</span>
            <select
              value={bulkStatusValue}
              onChange={(e) => setBulkStatusValue(e.target.value as ItemStatus)}
              className="bg-[#161819] border border-[#292C2D] px-2 py-1 text-xs text-[#F4F4F0]"
            >
              <option value="owned">Mark Owned</option>
              <option value="ordered">Mark Ordered</option>
              <option value="not_acquired">Mark Not Acquired</option>
              <option value="not_required">Mark Not Required</option>
            </select>
            <button
              type="button"
              onClick={handleApplyBulk}
              className="px-2.5 py-1 bg-[#89917A] text-[#161819] text-xs font-semibold uppercase tracking-wider cursor-pointer"
            >
              Apply
            </button>
          </div>
        )}
      </div>

      {/* Inventory Table */}
      <div className="border border-[#292C2D] bg-[#202324] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#292C2D] bg-[#161819] text-[11px] uppercase tracking-wider text-[#F4F4F0]/55">
              <th className="py-2.5 px-3 w-8">
                <input
                  type="checkbox"
                  checked={filtered.length > 0 && selectedIds.length === filtered.length}
                  onChange={toggleSelectAll}
                  className="accent-[#89917A]"
                />
              </th>
              <th className="py-2.5 px-3">Item / Model</th>
              <th className="py-2.5 px-3 hidden md:table-cell">Category &amp; Zone</th>
              <th className="py-2.5 px-3 text-center">Req</th>
              <th className="py-2.5 px-3 text-center">Owned</th>
              <th className="py-2.5 px-3 text-center">Ord</th>
              <th className="py-2.5 px-3 text-center">Out</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3">Priority</th>
              <th className="py-2.5 px-3 text-right">Est. Unit</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#292C2D] text-xs">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-8 text-center text-[#F4F4F0]/50">
                  No inventory records match the current filters.
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                const out = calcOutstanding(item);
                const cat = categoryMap.get(item.category_id);
                const zone = item.zone_id ? zoneMap.get(item.zone_id) : undefined;
                return (
                  <tr key={item.id} className="hover:bg-[#161819]/45 transition-colors">
                    <td className="py-2.5 px-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(item.id)}
                        onChange={() => toggleSelectOne(item.id)}
                        className="accent-[#89917A]"
                      />
                    </td>
                    <td className="py-2.5 px-3 max-w-xs">
                      <button
                        type="button"
                        onClick={() => onEditItem(item)}
                        className="font-medium text-[#F4F4F0] hover:text-[#89917A] text-left cursor-pointer"
                      >
                        {item.name}
                      </button>
                      <div className="text-[11px] text-[#F4F4F0]/50 truncate">
                        {item.manufacturer ?? '—'}
                        {item.model_sku ? ` · ${item.model_sku}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 hidden md:table-cell text-[#F4F4F0]/70">
                      <div className="truncate max-w-[180px]">{cat ? `${cat.code}. ${cat.name}` : '—'}</div>
                      <div className="text-[11px] text-[#F4F4F0]/45">
                        {zone ? `${zone.code} · ${zone.name}` : 'Unassigned'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center tabular-nums">{item.required_qty}</td>
                    <td className="py-2.5 px-3">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateItem(item.id, { owned_qty: Math.max(0, item.owned_qty - 1) })
                          }
                          className="p-0.5 border border-[#292C2D] hover:border-[#89917A] text-[#F4F4F0]/70 cursor-pointer"
                          title="Decrease owned"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center tabular-nums font-medium">{item.owned_qty}</span>
                        <button
                          type="button"
                          onClick={() => void onUpdateItem(item.id, { owned_qty: item.owned_qty + 1 })}
                          className="p-0.5 border border-[#292C2D] hover:border-[#89917A] text-[#F4F4F0]/70 cursor-pointer"
                          title="Increase owned"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center tabular-nums text-[#F4F4F0]/75">
                      {item.ordered_qty}
                    </td>
                    <td className="py-2.5 px-3 text-center tabular-nums font-semibold">
                      <span className={out > 0 ? 'text-[#89917A]' : 'text-[#F4F4F0]/35'}>{out}</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="py-2.5 px-3">
                      <PriorityBadge priority={item.priority} />
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-[#F4F4F0]/80">
                      {formatGBP(item.estimated_unit_price)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {out > 0 && (
                          <button
                            type="button"
                            onClick={() => onOrderItem(item.id)}
                            className="p-1 border border-[#292C2D] hover:border-[#89917A] text-[#89917A] cursor-pointer"
                            title="Record purchase / order"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEditItem(item)}
                          className="p-1 border border-[#292C2D] hover:border-[#F4F4F0]/40 text-[#F4F4F0]/70 cursor-pointer"
                          title="Edit"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDuplicateItem(item)}
                          className="p-1 border border-[#292C2D] hover:border-[#F4F4F0]/40 text-[#F4F4F0]/70 cursor-pointer"
                          title="Duplicate"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteId === item.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteItem(item.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-1.5 py-0.5 bg-rose-600 text-white text-[10px] uppercase cursor-pointer"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="p-1 border border-[#292C2D] hover:border-rose-500/60 text-[#F4F4F0]/55 hover:text-rose-300 cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
