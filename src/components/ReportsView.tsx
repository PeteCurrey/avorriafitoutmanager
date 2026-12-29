import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { downloadCsv } from '../lib/csv';
import {
  formatGBP,
  type FitoutAsset,
  type FitoutCategory,
  type FitoutItem,
  type FitoutLocation,
  type FitoutLocationStock,
  type FitoutMovementHistory,
  type FitoutPurchaseRecord,
  type FitoutSupplier,
  type FitoutTransfer,
  type FitoutVehicle,
} from '../types/fitout';

interface ReportsViewProps {
  locations: FitoutLocation[];
  vehicles: FitoutVehicle[];
  assets: FitoutAsset[];
  items: FitoutItem[];
  categories: FitoutCategory[];
  suppliers: FitoutSupplier[];
  locationStock: FitoutLocationStock[];
  movements: FitoutMovementHistory[];
  transfers: FitoutTransfer[];
  purchases: FitoutPurchaseRecord[];
}

type ReportId =
  | 'location_assets'
  | 'vehicle_inventory'
  | 'valuation'
  | 'movements'
  | 'missing_unaccounted'
  | 'maintenance_condition'
  | 'replenishment'
  | 'purchasing';

const REPORT_TABS: Array<{ id: ReportId; label: string }> = [
  { id: 'location_assets', label: 'A. Location Assets' },
  { id: 'vehicle_inventory', label: 'B. Vehicle Inventory' },
  { id: 'valuation', label: 'C. Asset Valuation' },
  { id: 'movements', label: 'D. Movements' },
  { id: 'missing_unaccounted', label: 'E. Missing / Lost' },
  { id: 'maintenance_condition', label: 'F. Maintenance' },
  { id: 'replenishment', label: 'G. Replenishment' },
  { id: 'purchasing', label: 'H. Purchasing' },
];

export function ReportsView({
  locations,
  vehicles,
  assets,
  items,
  categories,
  suppliers,
  locationStock,
  movements,
  transfers,
  purchases,
}: ReportsViewProps) {
  const [activeReport, setActiveReport] = useState<ReportId>('location_assets');
  const [locationId, setLocationId] = useState('');
  const [vehicleLocId, setVehicleLocId] = useState(vehicles[0]?.location_id ?? '');
  const [categoryId, setCategoryId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [conditionFilter, setConditionFilter] = useState('');
  const [manufacturerFilter, setManufacturerFilter] = useState('');
  const [personFilter, setPersonFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const locMap = useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const supMap = useMemo(() => new Map(suppliers.map((s) => [s.id, s])), [suppliers]);
  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const assetMap = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);

  const getScopeIds = (rootId: string): string[] => {
    if (!rootId) return [];
    const children = locations.filter((l) => l.parent_location_id === rootId).map((l) => l.id);
    return [rootId, ...children];
  };

  const filteredAssets = useMemo(() => {
    const scope = locationId ? getScopeIds(locationId) : null;
    return assets.filter((a) => {
      if (scope && (!a.current_location_id || !scope.includes(a.current_location_id))) return false;
      if (categoryId && a.category_id !== categoryId) return false;
      if (statusFilter && a.status !== statusFilter) return false;
      if (conditionFilter && a.condition !== conditionFilter) return false;
      if (manufacturerFilter && a.manufacturer !== manufacturerFilter) return false;
      if (
        personFilter &&
        !(a.assigned_person ?? '').toLowerCase().includes(personFilter.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [assets, locationId, categoryId, statusFilter, conditionFilter, manufacturerFilter, personFilter, locations]);

  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      const d = m.occurred_at.slice(0, 10);
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      if (locationId && m.source_location_id !== locationId && m.destination_location_id !== locationId) {
        return false;
      }
      if (personFilter && !(m.responsible_person ?? '').toLowerCase().includes(personFilter.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [movements, dateFrom, dateTo, locationId, personFilter]);

  const vehicleScopeIds = getScopeIds(vehicleLocId);
  const vehicleAssets = assets.filter(
    (a) => a.current_location_id && vehicleScopeIds.includes(a.current_location_id)
  );
  const vehicleStock = locationStock.filter(
    (s) => vehicleScopeIds.includes(s.location_id) && s.quantity_on_hand > 0
  );

  const missingAssets = filteredAssets.filter(
    (a) => a.status === 'lost' || !a.current_location_id
  );
  const unresolvedTransfers = transfers.filter((t) => t.status === 'in_transit' || t.status === 'draft');

  const today = new Date().toISOString().slice(0, 10);
  const maintenanceAssets = filteredAssets.filter(
    (a) =>
      a.status === 'under_maintenance' ||
      a.status === 'awaiting_repair' ||
      a.condition === 'poor' ||
      a.condition === 'damaged' ||
      a.maintenance_status === 'overdue' ||
      (a.next_inspection_date && a.next_inspection_date <= today)
  );

  const replenishmentRows = locationStock.filter(
    (s) => s.min_stock_level > 0 && s.quantity_on_hand < s.min_stock_level
  );

  const filteredPurchases = purchases.filter((p) => {
    if (dateFrom && p.purchase_date < dateFrom) return false;
    if (dateTo && p.purchase_date > dateTo) return false;
    return p.purchase_status !== 'cancelled';
  });

  const manufacturers = Array.from(new Set(assets.map((a) => a.manufacturer).filter(Boolean) as string[])).sort();

  const handleExportCsv = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (activeReport === 'location_assets') {
      downloadCsv(
        `avorria-location-assets-${stamp}.csv`,
        ['Asset Tag', 'Name', 'Category', 'Manufacturer', 'Model', 'Location', 'Status', 'Condition', 'Purchase Cost', 'Est. Value'],
        filteredAssets.map((a) => [
          a.asset_tag,
          a.name,
          catMap.get(a.category_id ?? '')?.name ?? '',
          a.manufacturer ?? '',
          a.model ?? '',
          locMap.get(a.current_location_id ?? '')?.name ?? '',
          a.status,
          a.condition,
          a.purchase_cost ?? '',
          a.current_estimated_value ?? '',
        ])
      );
    } else if (activeReport === 'vehicle_inventory') {
      downloadCsv(
        `avorria-vehicle-inventory-${stamp}.csv`,
        ['Type', 'Name', 'Ref/Tag', 'Quantity', 'Location', 'Est. Value'],
        [
          ...vehicleAssets.map((a) => [
            'Asset',
            a.name,
            a.asset_tag,
            1,
            locMap.get(a.current_location_id ?? '')?.name ?? '',
            a.current_estimated_value ?? a.purchase_cost ?? '',
          ]),
          ...vehicleStock.map((s) => {
            const it = itemMap.get(s.item_id);
            return [
              'Bulk Stock',
              it?.name ?? '',
              it?.model_sku ?? '',
              s.quantity_on_hand,
              locMap.get(s.location_id)?.name ?? '',
              it?.estimated_unit_price ? Number(it.estimated_unit_price) * s.quantity_on_hand : '',
            ];
          }),
        ]
      );
    } else if (activeReport === 'movements') {
      downloadCsv(
        `avorria-movements-${stamp}.csv`,
        ['Date', 'Ref', 'Type', 'Asset/Item', 'Source', 'Destination', 'Qty', 'Responsible'],
        filteredMovements.map((m) => [
          m.occurred_at,
          m.transfer_ref ?? '',
          m.movement_type,
          m.asset_id ? assetMap.get(m.asset_id)?.name ?? '' : itemMap.get(m.item_id ?? '')?.name ?? '',
          locMap.get(m.source_location_id ?? '')?.name ?? '',
          locMap.get(m.destination_location_id ?? '')?.name ?? '',
          m.quantity,
          m.responsible_person ?? '',
        ])
      );
    } else if (activeReport === 'replenishment') {
      downloadCsv(
        `avorria-replenishment-${stamp}.csv`,
        ['Item', 'Location', 'Current Qty', 'Min Qty', 'Suggested Reorder', 'Est. Cost (GBP)'],
        replenishmentRows.map((s) => {
          const it = itemMap.get(s.item_id);
          const suggested = Math.max(s.reorder_qty, s.min_stock_level - s.quantity_on_hand);
          return [
            it?.name ?? '',
            locMap.get(s.location_id)?.name ?? '',
            s.quantity_on_hand,
            s.min_stock_level,
            suggested,
            suggested * (Number(it?.estimated_unit_price) || 0),
          ];
        })
      );
    } else if (activeReport === 'purchasing') {
      downloadCsv(
        `avorria-purchasing-${stamp}.csv`,
        ['Date', 'Item', 'Supplier', 'Qty', 'Unit Price', 'Total', 'Status'],
        filteredPurchases.map((p) => [
          p.purchase_date,
          itemMap.get(p.item_id)?.name ?? '',
          supMap.get(p.supplier_id ?? '')?.name ?? 'Unassigned',
          p.quantity,
          p.unit_price,
          p.quantity * Number(p.unit_price),
          p.purchase_status,
        ])
      );
    } else {
      downloadCsv(
        `avorria-report-${activeReport}-${stamp}.csv`,
        ['Asset Tag', 'Name', 'Status', 'Condition', 'Location', 'Est. Value'],
        filteredAssets.map((a) => [
          a.asset_tag,
          a.name,
          a.status,
          a.condition,
          locMap.get(a.current_location_id ?? '')?.name ?? '',
          a.current_estimated_value ?? a.purchase_cost ?? '',
        ])
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[#292C2D] pb-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.18em] text-[#89917A]">
            AVORRIA PERFORMANCE ENGINEERING
          </div>
          <h1 className="text-lg sm:text-xl font-semibold text-[#F4F4F0] tracking-tight">
            Operational Reports
          </h1>
        </div>
        <div className="flex gap-2 print:hidden">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 border border-[#292C2D] bg-[#202324] text-xs uppercase tracking-wider text-[#F4F4F0] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#89917A]" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 bg-[#89917A] text-[#161819] text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Report Selector */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 print:hidden">
        {REPORT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveReport(t.id)}
            className={`shrink-0 min-h-[38px] px-3 border text-xs whitespace-nowrap cursor-pointer ${
              activeReport === t.id
                ? 'border-[#89917A] bg-[#202324] text-[#F4F4F0] font-medium'
                : 'border-[#292C2D] bg-[#161819] text-[#F4F4F0]/65'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Universal Report Filters */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2 print:hidden">
        <select
          value={locationId}
          onChange={(e) => setLocationId(e.target.value)}
          className="min-h-[38px] bg-[#202324] border border-[#292C2D] px-2 text-xs text-[#F4F4F0]"
        >
          <option value="">All Locations</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="min-h-[38px] bg-[#202324] border border-[#292C2D] px-2 text-xs text-[#F4F4F0]"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code}. {c.name}
            </option>
          ))}
        </select>
        <select
          value={manufacturerFilter}
          onChange={(e) => setManufacturerFilter(e.target.value)}
          className="min-h-[38px] bg-[#202324] border border-[#292C2D] px-2 text-xs text-[#F4F4F0]"
        >
          <option value="">All Brands</option>
          {manufacturers.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[38px] bg-[#202324] border border-[#292C2D] px-2 text-xs text-[#F4F4F0]"
        >
          <option value="">All Statuses</option>
          <option value="available">Available</option>
          <option value="assigned">Assigned</option>
          <option value="under_maintenance">Maintenance</option>
          <option value="lost">Lost</option>
        </select>
        <select
          value={conditionFilter}
          onChange={(e) => setConditionFilter(e.target.value)}
          className="min-h-[38px] bg-[#202324] border border-[#292C2D] px-2 text-xs text-[#F4F4F0]"
        >
          <option value="">All Conditions</option>
          <option value="new">New</option>
          <option value="good">Good</option>
          <option value="fair">Fair</option>
          <option value="damaged">Damaged</option>
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          title="From date"
          className="min-h-[38px] bg-[#202324] border border-[#292C2D] px-2 text-xs text-[#F4F4F0]"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          title="To date"
          className="min-h-[38px] bg-[#202324] border border-[#292C2D] px-2 text-xs text-[#F4F4F0]"
        />
        <input
          type="text"
          value={personFilter}
          onChange={(e) => setPersonFilter(e.target.value)}
          placeholder="Assigned person…"
          className="min-h-[38px] bg-[#202324] border border-[#292C2D] px-2 text-xs text-[#F4F4F0]"
        />
      </div>

      {/* Report Body */}
      <div className="border border-[#292C2D] bg-[#202324] p-4 space-y-4">
        {activeReport === 'location_assets' && (
          <>
            <div className="flex justify-between items-center text-xs border-b border-[#292C2D] pb-2">
              <span className="font-semibold uppercase tracking-wider">
                Location Asset Report ({filteredAssets.length} assets)
              </span>
              <span className="text-[#89917A] font-semibold tabular-nums">
                Total Value:{' '}
                {formatGBP(
                  filteredAssets.reduce(
                    (s, a) => s + (Number(a.current_estimated_value ?? a.purchase_cost) || 0),
                    0
                  )
                )}
              </span>
            </div>
            <div className="divide-y divide-[#292C2D] text-xs">
              {filteredAssets.map((a) => (
                <div key={a.id} className="py-2.5 flex justify-between gap-2">
                  <div>
                    <div className="font-medium text-[#F4F4F0]">
                      {a.name} <span className="text-[#89917A] font-mono">({a.asset_tag})</span>
                    </div>
                    <div className="text-[11px] text-[#F4F4F0]/55">
                      {locMap.get(a.current_location_id ?? '')?.name ?? 'Unassigned'} &middot;{' '}
                      {a.status} &middot; {a.condition}
                    </div>
                  </div>
                  <div className="tabular-nums font-medium">
                    {formatGBP(a.current_estimated_value ?? a.purchase_cost)}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {activeReport === 'vehicle_inventory' && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#292C2D] pb-3">
              <select
                value={vehicleLocId}
                onChange={(e) => setVehicleLocId(e.target.value)}
                className="min-h-[38px] bg-[#161819] border border-[#292C2D] px-3 text-xs text-[#F4F4F0]"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.location_id}>
                    {v.vehicle_name} ({v.vehicle_reference})
                  </option>
                ))}
              </select>
              <div className="text-xs tabular-nums text-[#89917A] font-semibold">
                {vehicleAssets.length} assets &middot; {vehicleStock.length} stock lines
              </div>
            </div>
            <div className="divide-y divide-[#292C2D] text-xs">
              {vehicleAssets.map((a) => (
                <div key={a.id} className="py-2 flex justify-between">
                  <span>{a.name} ({a.asset_tag})</span>
                  <span className="tabular-nums">{formatGBP(a.current_estimated_value ?? a.purchase_cost)}</span>
                </div>
              ))}
              {vehicleStock.map((s) => (
                <div key={s.id} className="py-2 flex justify-between text-[#F4F4F0]/80">
                  <span>{itemMap.get(s.item_id)?.name} (Bulk Stock)</span>
                  <span className="tabular-nums">Qty {s.quantity_on_hand}</span>
                </div>
              ))}
            </div>
          </>
        )}

        {activeReport === 'valuation' && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#161819] border border-[#292C2D] p-3">
                <div className="text-[#F4F4F0]/55">Total Purchase Cost</div>
                <div className="text-lg font-semibold tabular-nums mt-1">
                  {formatGBP(filteredAssets.reduce((s, a) => s + (Number(a.purchase_cost) || 0), 0))}
                </div>
              </div>
              <div className="bg-[#161819] border border-[#292C2D] p-3">
                <div className="text-[#F4F4F0]/55">Current Estimated Value</div>
                <div className="text-lg font-semibold tabular-nums text-[#89917A] mt-1">
                  {formatGBP(
                    filteredAssets.reduce(
                      (s, a) => s + (Number(a.current_estimated_value ?? a.purchase_cost) || 0),
                      0
                    )
                  )}
                </div>
              </div>
            </div>
            <div className="divide-y divide-[#292C2D]">
              {locations
                .filter((l) => !l.parent_location_id)
                .map((loc) => {
                  const scope = getScopeIds(loc.id);
                  const val = assets
                    .filter((a) => a.current_location_id && scope.includes(a.current_location_id))
                    .reduce((s, a) => s + (Number(a.current_estimated_value ?? a.purchase_cost) || 0), 0);
                  return (
                    <div key={loc.id} className="py-2 flex justify-between">
                      <span>{loc.name}</span>
                      <span className="tabular-nums font-medium">{formatGBP(val)}</span>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {activeReport === 'movements' && (
          <div className="divide-y divide-[#292C2D] text-xs">
            {filteredMovements.map((m) => (
              <div key={m.id} className="py-2 flex justify-between gap-2">
                <div>
                  <span className="font-medium">{m.transfer_ref ?? m.movement_type}</span> &middot;{' '}
                  {locMap.get(m.source_location_id ?? '')?.name ?? '—'} →{' '}
                  {locMap.get(m.destination_location_id ?? '')?.name ?? '—'}
                </div>
                <span className="tabular-nums text-[#F4F4F0]/55">
                  {new Date(m.occurred_at).toLocaleDateString('en-GB')}
                </span>
              </div>
            ))}
          </div>
        )}

        {activeReport === 'missing_unaccounted' && (
          <div className="space-y-3 text-xs">
            <div className="font-semibold uppercase text-[#89917A]">
              Lost / Unassigned Assets ({missingAssets.length}) &middot; Open Transfers ({unresolvedTransfers.length})
            </div>
            {missingAssets.map((a) => (
              <div key={a.id} className="py-2 border-b border-[#292C2D] flex justify-between">
                <span>{a.name} ({a.asset_tag})</span>
                <span className="text-rose-300 uppercase">{a.status}</span>
              </div>
            ))}
            {unresolvedTransfers.map((t) => (
              <div key={t.id} className="py-2 border-b border-[#292C2D] flex justify-between">
                <span>Transfer {t.transfer_ref}</span>
                <span className="text-amber-300 uppercase">{t.status}</span>
              </div>
            ))}
          </div>
        )}

        {activeReport === 'maintenance_condition' && (
          <div className="divide-y divide-[#292C2D] text-xs">
            {maintenanceAssets.length === 0 ? (
              <div className="text-[#F4F4F0]/55">No assets currently require maintenance or inspection.</div>
            ) : (
              maintenanceAssets.map((a) => (
                <div key={a.id} className="py-2 flex justify-between">
                  <div>
                    <div className="font-medium">{a.name} ({a.asset_tag})</div>
                    <div className="text-[11px] text-[#F4F4F0]/55">
                      Next inspection: {a.next_inspection_date ?? 'Unscheduled'}
                    </div>
                  </div>
                  <span className="text-amber-300 uppercase">{a.condition} / {a.status}</span>
                </div>
              ))
            )}
          </div>
        )}

        {activeReport === 'replenishment' && (
          <div className="divide-y divide-[#292C2D] text-xs">
            {replenishmentRows.length === 0 ? (
              <div className="text-[#F4F4F0]/55">All location stock balances are above minimum thresholds.</div>
            ) : (
              replenishmentRows.map((s) => {
                const it = itemMap.get(s.item_id);
                const suggested = Math.max(s.reorder_qty, s.min_stock_level - s.quantity_on_hand);
                return (
                  <div key={s.id} className="py-2 flex justify-between">
                    <div>
                      <div className="font-medium">{it?.name}</div>
                      <div className="text-[11px] text-[#F4F4F0]/55">
                        {locMap.get(s.location_id)?.name} &middot; On hand: {s.quantity_on_hand} / Min: {s.min_stock_level}
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div>Reorder {suggested}</div>
                      <div className="text-[#89917A]">
                        {formatGBP(suggested * (Number(it?.estimated_unit_price) || 0))}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeReport === 'purchasing' && (
          <div className="divide-y divide-[#292C2D] text-xs">
            {filteredPurchases.map((p) => (
              <div key={p.id} className="py-2 flex justify-between">
                <div>
                  <div className="font-medium">{itemMap.get(p.item_id)?.name}</div>
                  <div className="text-[11px] text-[#F4F4F0]/55">
                    {supMap.get(p.supplier_id ?? '')?.name ?? 'Unassigned'} &middot; {p.purchase_date}
                  </div>
                </div>
                <div className="tabular-nums font-medium">
                  {formatGBP(p.quantity * Number(p.unit_price))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
