import { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Edit3,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Trash2,
  X,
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
  initialSearch?: string;
  onAddItem: () => void;
  onEditItem: (item: FitoutItem) => void;
  onDuplicateItem: (item: FitoutItem) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onUpdateItem: (id: string, patch: Partial<FitoutItem>) => Promise<void>;
  onBulkStatus: (ids: string[], status: ItemStatus) => Promise<void>;
  onOrderItem: (itemId: string) => void;
}

type SortKey = 'name' | 'price' | 'status' | 'priority' | 'outstanding';
const PAGE_SIZE = 30;

export function InventoryView({
  title,
  subtitle,
  items,
  categories,
  zones,
  suppliers,
  initialSearch = '',
  onAddItem,
  onEditItem,
  onDuplicateItem,
  onDeleteItem,
  onUpdateItem,
  onBulkStatus,
  onOrderItem,
}: InventoryViewProps) {
  const [search, setSearch] = useState(initialSearch);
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
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    if (initialSearch !== undefined) {
      setSearch(initialSearch);
    }
  }, [initialSearch]);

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

  const activeFilterCount = [
    categoryFilter,
    statusFilter,
    priorityFilter,
    brandFilter,
    zoneFilter,
  ].filter(Boolean).length;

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

  const paginated = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount]);
  const remainingCount = Math.max(0, filtered.length - paginated.length);

  const clearFilters = () => {
    setCategoryFilter('');
    setStatusFilter('');
    setPriorityFilter('');
    setBrandFilter('');
    setZoneFilter('');
    setVisibleCount(PAGE_SIZE);
  };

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
    if (bulkStatusValue === 'not_acquired') {
      const owned = items.filter((i) => selectedIds.includes(i.id) && i.owned_qty > 0).length;
      if (owned > 0 && !window.confirm(`This sets the owned quantity to 0 on ${owned} item${owned > 1 ? 's' : ''}. Continue?`)) {
        return;
      }
    }
    await onBulkStatus(selectedIds, bulkStatusValue);
    setSelectedIds([]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl av-heading">{title}</h1>
          <p className="text-xs text-[#848682] mt-0.5">
            {subtitle} &middot; {filtered.length} of {items.length}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-4 av-btn-secondary text-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onAddItem}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[40px] px-4 av-btn-primary text-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        </div>
      </div>

      {/* Mobile Search + Filter Sheet Trigger */}
      <div className="flex gap-2 md:hidden">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#848682] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            placeholder="Search tools, SKUs, brands…"
            className="w-full min-h-[44px] av-input !rounded-full pl-10 pr-4 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={() => setFilterSheetOpen(true)}
          className={`inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full border text-xs cursor-pointer ${
            activeFilterCount > 0
              ? 'bg-[#161819] text-white border-[#161819]'
              : 'bg-[#F8F8F6] text-[#161819] border-[#DEDEDA]'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
        </button>
      </div>

      {/* Desktop Filters */}
      <div className="hidden md:grid md:grid-cols-4 lg:grid-cols-7 gap-2.5">
        <div className="lg:col-span-2 relative">
          <Search className="w-3.5 h-3.5 text-[#848682] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            placeholder="Search name, SKU, manufacturer…"
            className="w-full min-h-[38px] av-input pl-9 pr-3 text-xs"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="min-h-[38px] av-input px-2.5 text-xs"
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
          className="min-h-[38px] av-input px-2.5 text-xs"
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
          className="min-h-[38px] av-input px-2.5 text-xs"
        >
          <option value="">All Priorities</option>
          <option value="essential">Essential</option>
          <option value="important">Important</option>
          <option value="advanced">Advanced</option>
        </select>

        <select
          value={brandFilter}
          onChange={(e) => setBrandFilter(e.target.value)}
          className="min-h-[38px] av-input px-2.5 text-xs"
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
          className="min-h-[38px] av-input px-2.5 text-xs"
        >
          <option value="">All Zones</option>
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.code} — {z.name}
            </option>
          ))}
        </select>
      </div>

      {/* Desktop Sort & Bulk Actions Bar */}
      <div className="hidden md:flex flex-wrap items-center justify-between gap-3 av-card px-4 py-2.5">
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-[#848682] mr-1">Sort:</span>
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
              className={`px-3 py-1 rounded-full text-[11px] capitalize cursor-pointer ${
                sortBy === key
                  ? 'bg-[#161819] text-white'
                  : 'text-[#5C5E5B] hover:bg-[#F0F0ED]'
              }`}
            >
              {key} {sortBy === key ? (sortDir === 'asc' ? '↑' : '↓') : ''}
            </button>
          ))}
        </div>

        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#4b523f] tabular-nums font-medium">{selectedIds.length} selected</span>
            <select
              value={bulkStatusValue}
              onChange={(e) => setBulkStatusValue(e.target.value as ItemStatus)}
              className="av-input px-2.5 py-1 text-xs"
            >
              <option value="owned">Mark Owned</option>
              <option value="ordered">Mark Ordered</option>
              <option value="not_acquired">Mark Not Acquired</option>
              <option value="not_required">Mark Not Required</option>
            </select>
            <button
              type="button"
              onClick={handleApplyBulk}
              className="px-3.5 py-1 av-btn-primary text-xs cursor-pointer"
            >
              Apply
            </button>
          </div>
        )}
      </div>

      {/* MOBILE CARD LIST (< md) */}
      <div className="md:hidden space-y-2.5">
        {paginated.length === 0 ? (
          <div className="av-card p-6 text-center text-xs text-[#848682]">
            No inventory items match the current filters.
          </div>
        ) : (
          paginated.map((item) => {
            const out = calcOutstanding(item);
            const cat = categoryMap.get(item.category_id);
            return (
              <div key={item.id} className="av-card p-4 space-y-3">
                <button
                  type="button"
                  onClick={() => onEditItem(item)}
                  className="w-full text-left cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#161819] leading-snug">{item.name}</div>
                      <div className="text-xs text-[#848682] mt-0.5">
                        {item.manufacturer ?? 'Generic'}
                        {item.model_sku ? ` · ${item.model_sku}` : ''}
                      </div>
                    </div>
                    <PriorityBadge priority={item.priority} />
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-2">
                    <span className="text-[11px] text-[#848682] truncate">
                      {cat ? `${cat.code}. ${cat.name}` : ''}
                    </span>
                    <StatusBadge status={item.status} />
                  </div>
                </button>

                {/* Quantities Strip */}
                <div className="grid grid-cols-4 gap-1.5 av-card-muted p-2.5 text-center tabular-nums">
                  <div>
                    <div className="text-[10px] text-[#848682]">Req</div>
                    <div className="text-xs font-medium text-[#161819]">{item.required_qty}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#848682]">Owned</div>
                    <div className="text-xs font-medium text-[#161819]">{item.owned_qty}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#848682]">Ord</div>
                    <div className="text-xs font-medium text-[#5C5E5B]">{item.ordered_qty}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#848682]">Out</div>
                    <div className={`text-xs font-semibold ${out > 0 ? 'text-[#4b523f]' : 'text-[#848682]'}`}>
                      {out}
                    </div>
                  </div>
                </div>

                {/* Touch-friendly Actions */}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <div className="inline-flex items-center rounded-full border border-[#DEDEDA] bg-white">
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateItem(item.id, { owned_qty: Math.max(0, item.owned_qty - 1) })
                      }
                      className="w-10 h-9 flex items-center justify-center text-[#161819]/75 cursor-pointer"
                      aria-label="Decrease owned quantity"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-2 text-xs tabular-nums font-medium text-[#161819]">
                      {item.owned_qty} owned
                    </span>
                    <button
                      type="button"
                      onClick={() => void onUpdateItem(item.id, { owned_qty: item.owned_qty + 1 })}
                      className="w-10 h-9 flex items-center justify-center text-[#161819]/75 cursor-pointer"
                      aria-label="Increase owned quantity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {out > 0 && (
                      <button
                        type="button"
                        onClick={() => onOrderItem(item.id)}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 av-btn-primary text-xs cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        Order
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      className="inline-flex items-center justify-center min-h-[38px] px-3.5 av-btn-secondary text-xs cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* DESKTOP TABLE (>= md) */}
      <div className="hidden md:block av-card overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#161819]/[0.06] text-[11px] text-[#848682]">
              <th className="py-3 px-4 w-8">
                <input
                  type="checkbox"
                  checked={filtered.length > 0 && selectedIds.length === filtered.length}
                  onChange={toggleSelectAll}
                  className="accent-[#161819]"
                />
              </th>
              <th className="py-3 px-3 font-medium">Item / Model</th>
              <th className="py-3 px-3 hidden lg:table-cell font-medium">Category &amp; Zone</th>
              <th className="py-3 px-3 text-center font-medium">Req</th>
              <th className="py-3 px-3 text-center font-medium">Owned</th>
              <th className="py-3 px-3 text-center font-medium">Ord</th>
              <th className="py-3 px-3 text-center font-medium">Out</th>
              <th className="py-3 px-3 font-medium">Status</th>
              <th className="py-3 px-3 font-medium">Priority</th>
              <th className="py-3 px-3 text-right font-medium">Est. Unit</th>
              <th className="py-3 px-4 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#161819]/[0.06] text-xs">
            {paginated.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-10 text-center text-[#848682]">
                  No inventory records match the current filters.
                </td>
              </tr>
            ) : (
              paginated.map((item) => {
                const out = calcOutstanding(item);
                const cat = categoryMap.get(item.category_id);
                const zone = item.zone_id ? zoneMap.get(item.zone_id) : undefined;
                return (
                  <tr key={item.id} className="hover:bg-[#F0F0ED]/60 transition-colors">
                    <td className="py-3 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(item.id)}
                        onChange={() => toggleSelectOne(item.id)}
                        className="accent-[#161819]"
                      />
                    </td>
                    <td className="py-3 px-3 max-w-xs">
                      <button
                        type="button"
                        onClick={() => onEditItem(item)}
                        className="font-medium text-[#161819] hover:underline text-left cursor-pointer"
                      >
                        {item.name}
                      </button>
                      <div className="text-[11px] text-[#848682] truncate">
                        {item.manufacturer ?? '—'}
                        {item.model_sku ? ` · ${item.model_sku}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-3 hidden lg:table-cell text-[#5C5E5B]">
                      <div className="truncate max-w-[180px]">{cat ? `${cat.code}. ${cat.name}` : '—'}</div>
                      <div className="text-[11px] text-[#848682]">
                        {zone ? `${zone.code} · ${zone.name}` : 'Unassigned'}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center tabular-nums">{item.required_qty}</td>
                    <td className="py-3 px-3">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateItem(item.id, { owned_qty: Math.max(0, item.owned_qty - 1) })
                          }
                          className="w-6 h-6 rounded-full border border-[#DEDEDA] bg-white flex items-center justify-center text-[#5C5E5B] hover:border-[#161819]/40 cursor-pointer"
                          title="Decrease owned"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center tabular-nums font-medium">{item.owned_qty}</span>
                        <button
                          type="button"
                          onClick={() => void onUpdateItem(item.id, { owned_qty: item.owned_qty + 1 })}
                          className="w-6 h-6 rounded-full border border-[#DEDEDA] bg-white flex items-center justify-center text-[#5C5E5B] hover:border-[#161819]/40 cursor-pointer"
                          title="Increase owned"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center tabular-nums text-[#5C5E5B]">
                      {item.ordered_qty}
                    </td>
                    <td className="py-3 px-3 text-center tabular-nums font-semibold">
                      <span className={out > 0 ? 'text-[#4b523f]' : 'text-[#848682]/60'}>{out}</span>
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="py-3 px-3">
                      <PriorityBadge priority={item.priority} />
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-[#161819]">
                      {formatGBP(item.estimated_unit_price)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        {out > 0 && (
                          <button
                            type="button"
                            onClick={() => onOrderItem(item.id)}
                            className="w-7 h-7 rounded-full border border-[#DEDEDA] bg-white flex items-center justify-center text-[#4b523f] hover:border-[#161819]/30 cursor-pointer"
                            title="Record purchase / order"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEditItem(item)}
                          className="w-7 h-7 rounded-full border border-[#DEDEDA] bg-white flex items-center justify-center text-[#5C5E5B] hover:border-[#161819]/30 cursor-pointer"
                          title="Edit"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDuplicateItem(item)}
                          className="w-7 h-7 rounded-full border border-[#DEDEDA] bg-white flex items-center justify-center text-[#5C5E5B] hover:border-[#161819]/30 cursor-pointer"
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
                            className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-[10px] cursor-pointer"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="w-7 h-7 rounded-full border border-[#DEDEDA] bg-white flex items-center justify-center text-[#848682] hover:text-rose-600 cursor-pointer"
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

      {/* Incremental Pagination */}
      {remainingCount > 0 && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
            className="w-full sm:w-auto min-h-[42px] px-6 av-btn-secondary text-xs cursor-pointer"
          >
            Load More ({remainingCount} remaining)
          </button>
        </div>
      )}

      {/* Mobile Filter & Sort Bottom Sheet */}
      {filterSheetOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex items-end">
          <div className="fixed inset-0 bg-black/35 backdrop-blur-[1px]" onClick={() => setFilterSheetOpen(false)} />
          <div className="relative z-10 w-full bg-[#F8F8F6] border-t border-[#DEDEDA] rounded-t-2xl max-h-[85vh] flex flex-col pb-[env(safe-area-inset-bottom)]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#161819]/[0.06]">
              <span className="text-sm font-medium text-[#161819]">Filter &amp; Sort</span>
              <button
                type="button"
                onClick={() => setFilterSheetOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F0F0ED] flex items-center justify-center text-[#5C5E5B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1.5">
                  Category
                </label>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full min-h-[44px] av-input px-3 text-sm"
                >
                  <option value="">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code}. {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1.5">
                    Status
                  </label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full min-h-[44px] av-input px-3 text-sm"
                  >
                    <option value="">All</option>
                    <option value="not_acquired">Not acquired</option>
                    <option value="partially_acquired">Partial</option>
                    <option value="ordered">Ordered</option>
                    <option value="owned">Owned</option>
                    <option value="not_required">Not required</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1.5">
                    Priority
                  </label>
                  <select
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value)}
                    className="w-full min-h-[44px] av-input px-3 text-sm"
                  >
                    <option value="">All</option>
                    <option value="essential">Essential</option>
                    <option value="important">Important</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1.5">
                    Brand
                  </label>
                  <select
                    value={brandFilter}
                    onChange={(e) => setBrandFilter(e.target.value)}
                    className="w-full min-h-[44px] av-input px-3 text-sm"
                  >
                    <option value="">All Brands</option>
                    {brands.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1.5">
                    Zone
                  </label>
                  <select
                    value={zoneFilter}
                    onChange={(e) => setZoneFilter(e.target.value)}
                    className="w-full min-h-[44px] av-input px-3 text-sm"
                  >
                    <option value="">All Zones</option>
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.code} — {z.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1.5">
                  Sort By
                </label>
                <div className="grid grid-cols-3 gap-2">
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
                      className={`min-h-[40px] px-2 rounded-full border text-xs capitalize ${
                        sortBy === key
                          ? 'border-[#161819] bg-[#161819] text-white'
                          : 'border-[#DEDEDA] bg-white text-[#5C5E5B]'
                      }`}
                    >
                      {key} {sortBy === key ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-3 px-5 py-3.5 border-t border-[#161819]/[0.06] bg-[#F0F0ED]">
              <button
                type="button"
                onClick={clearFilters}
                className="flex-1 min-h-[44px] av-btn-secondary text-xs"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setFilterSheetOpen(false)}
                className="flex-1 min-h-[44px] av-btn-primary text-xs"
              >
                Show {filtered.length} Items
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
