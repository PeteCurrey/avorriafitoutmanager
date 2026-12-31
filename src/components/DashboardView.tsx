import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  MapPin,
  Plus,
  Search,
  ShoppingCart,
  Truck,
  Warehouse,
} from 'lucide-react';
import type { DashboardMetrics, OperationalAlert } from '../hooks/useFitoutData';
import {
  calcOutstanding,
  formatGBP,
  type FitoutAsset,
  type FitoutItem,
  type FitoutLocation,
  type FitoutLocationStock,
  type FitoutVehicle,
} from '../types/fitout';
import { StatusBadge, VehicleStatusBadge } from './Badges';
import { SamAvatar } from './SamAvatar';
import type { NavSection } from './Sidebar';

interface DashboardViewProps {
  metrics: DashboardMetrics;
  alerts: OperationalAlert[];
  items: FitoutItem[];
  assets: FitoutAsset[];
  locations: FitoutLocation[];
  vehicles: FitoutVehicle[];
  locationStock: FitoutLocationStock[];
  draftsCount: number;
  onNavigate: (section: NavSection) => void;
  onAddItem: () => void;
  onAddAsset: () => void;
  onNewTransfer: () => void;
  onAddPurchase: (itemId?: string) => void;
  onEditItem: (item: FitoutItem) => void;
  onSelectLocation: (locId: string) => void;
  onQuickSearch: (query: string) => void;
}

export function DashboardView({
  metrics,
  alerts,
  items,
  assets,
  locations,
  vehicles,
  locationStock,
  draftsCount,
  onNavigate,
  onAddItem,
  onAddAsset,
  onNewTransfer,
  onAddPurchase,
  onEditItem,
  onSelectLocation,
  onQuickSearch,
}: DashboardViewProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const todayFormatted = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  const vehicleLocIds = new Set(vehicles.map((v) => v.location_id));
  const assetsInVehicles = assets.filter((a) => {
    if (!a.current_location_id) return false;
    const loc = locations.find((l) => l.id === a.current_location_id);
    return (
      vehicleLocIds.has(a.current_location_id) ||
      (loc?.parent_location_id ? vehicleLocIds.has(loc.parent_location_id) : false)
    );
  }).length;

  const awaitingAcquisition = items.filter(
    (i) => i.status !== 'not_required' && calcOutstanding(i) > 0
  ).length;
  const openTasksCount = Math.max(0, metrics.tasksTotal - metrics.tasksCompleted);

  const topLocations = locations.filter((l) => !l.parent_location_id && l.status === 'active').slice(0, 6);
  const vehicleByLocId = new Map(vehicles.map((v) => [v.location_id, v]));

  const getScopeIds = (rootId: string): string[] => {
    const children = locations.filter((l) => l.parent_location_id === rootId).map((l) => l.id);
    return [rootId, ...children];
  };

  const essentialOutstanding = items
    .filter((i) => i.status !== 'not_required' && i.priority === 'essential' && calcOutstanding(i) > 0)
    .slice(0, 5);

  const recentlyUpdated = [...items]
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 5);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    onQuickSearch(searchQuery.trim());
  };

  return (
    <div className="space-y-6">
      {/* Welcome & Quick Actions Header (matching Avorria Admin reference) */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] av-heading leading-tight">Hello, Peter</h1>
          <p className="text-xs text-[#848682] mt-0.5">{todayFormatted}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <form onSubmit={handleSearchSubmit} className="relative basis-full sm:basis-auto sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#848682] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tools, assets…"
              className="w-full min-h-[40px] bg-[#F8F8F6] border border-[#161819]/[0.08] rounded-full pl-9 pr-4 text-xs text-[#161819] placeholder:text-[#848682] focus:outline-none focus:bg-white focus:border-[#161819]/25"
            />
          </form>

          <button
            type="button"
            onClick={onAddAsset}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 av-btn-primary text-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Asset</span>
          </button>

          <button
            type="button"
            onClick={onNewTransfer}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 av-btn-secondary text-xs cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>New Transfer</span>
          </button>
        </div>
      </div>

      <div className="av-card p-4 flex flex-wrap items-center gap-3">
        <SamAvatar className="w-11 h-11" />
        <div className="flex-1 min-w-[12rem]">
          <div className="text-sm font-medium">Sam</div>
          <div className="text-xs text-[#5C5E5B]">
            {draftsCount ? `${draftsCount} draft ${draftsCount === 1 ? 'order is' : 'orders are'} waiting for you to check.` : 'Ask what to buy next, or get an invoice booked in.'}
          </div>
        </div>
        <button type="button" onClick={() => onNavigate(draftsCount ? 'orders' : 'sam')} className="min-h-[42px] px-5 av-btn-primary text-xs cursor-pointer">
          {draftsCount ? 'Check orders' : 'Ask Sam'}
        </button>
      </div>

      {/* Top Row: Readiness Card + Workshop Overview + Attention Required */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Readiness Card */}
        <div className="lg:col-span-3 av-card p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="text-xs text-[#848682]">Kit owned</div>
            <div className="text-3xl av-heading tabular-nums mt-1">{metrics.completionPct}%</div>
            <div className="text-xs text-[#5C5E5B] mt-1 tabular-nums">
              {metrics.totalOwnedQty} of {metrics.totalRequiredQty} units owned
            </div>
            <div className="w-full h-1.5 bg-[#E8E8E5] rounded-full mt-3 overflow-hidden">
              <div
                className="h-full bg-[#89917A] rounded-full transition-all duration-300"
                style={{ width: `${metrics.completionPct}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onAddItem}
              className="w-full min-h-[40px] av-btn-primary text-xs cursor-pointer"
            >
              Add inventory item
            </button>
            <button
              type="button"
              onClick={() => onNavigate('shopping')}
              className="w-full min-h-[38px] av-btn-secondary text-xs cursor-pointer"
            >
              Shopping list ({awaitingAcquisition})
            </button>
          </div>
        </div>

        {/* Workshop Overview Metrics */}
        <div className="lg:col-span-6 av-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-[#848682]">Workshop overview</div>
              <div className="text-2xl av-heading tabular-nums mt-0.5">
                {formatGBP(metrics.totalAssetValue)}
                <span className="text-xs text-[#848682] ml-2 font-normal">asset value</span>
              </div>
            </div>
            <div className="text-right text-xs">
              <span className="text-[#848682] block">Est. to procure</span>
              <span className="tabular-nums font-medium text-[#161819]">
                {formatGBP(metrics.estimatedOutstandingCost)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <OverviewTile label="Tracked assets" value={metrics.totalAssets} onClick={() => onNavigate('assets')} />
            <OverviewTile label="Inventory items" value={metrics.totalRecords} onClick={() => onNavigate('inventory')} />
            <OverviewTile label="In vehicles" value={assetsInVehicles} onClick={() => onNavigate('locations')} />
            <OverviewTile label="To acquire" value={awaitingAcquisition} onClick={() => onNavigate('shopping')} />
            <OverviewTile label="Open transfers" value={metrics.openTransfersCount} onClick={() => onNavigate('transfers')} />
            <OverviewTile label="Fitout tasks" value={openTasksCount} onClick={() => onNavigate('checklist')} />
          </div>
        </div>

        {/* Needs Attention Card */}
        <div className="lg:col-span-3 av-card p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-[#161819]">Needs attention</div>
            {alerts.length === 0 ? (
              <p className="text-xs text-[#848682] mt-2 leading-relaxed">
                Nothing urgent right now. Assets, transfers, and stock are up to date.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {alerts.map((al) => (
                  <button
                    key={al.id}
                    type="button"
                    onClick={() => onNavigate(al.target)}
                    className={`w-full text-left p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                      al.severity === 'critical'
                        ? 'border-rose-500/25 bg-rose-500/10 text-rose-900'
                        : 'border-amber-500/25 bg-amber-500/10 text-amber-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        {al.title}
                      </span>
                      <ArrowRight className="w-3 h-3 shrink-0" />
                    </div>
                    <div className="text-[11px] opacity-80 mt-0.5 truncate">{al.detail}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="mt-4 text-xs text-[#5C5E5B] hover:text-[#161819] underline text-left cursor-pointer"
          >
            Open operational reports
          </button>
        </div>
      </div>

      {/* Location Overview Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs uppercase tracking-wider text-[#848682]">Locations &amp; Vehicles</h2>
          <button
            type="button"
            onClick={() => onNavigate('locations')}
            className="text-xs text-[#5C5E5B] hover:text-[#161819] inline-flex items-center gap-1 cursor-pointer"
          >
            Manage all <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {topLocations.map((loc) => {
            const scope = getScopeIds(loc.id);
            const locAssets = assets.filter(
              (a) => a.current_location_id && scope.includes(a.current_location_id)
            );
            const locStockUnits = locationStock
              .filter((s) => scope.includes(s.location_id))
              .reduce((sum, s) => sum + s.quantity_on_hand, 0);
            const locValue = locAssets.reduce(
              (sum, a) => sum + (Number(a.current_estimated_value ?? a.purchase_cost) || 0),
              0
            );
            const veh = vehicleByLocId.get(loc.id);

            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => onSelectLocation(loc.id)}
                className="av-card p-4 text-left hover:border-[#161819]/20 transition-all cursor-pointer space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#F0F0ED] flex items-center justify-center shrink-0">
                      {loc.location_type === 'mobile_workshop' ? (
                        <Truck className="w-4 h-4 text-[#161819]" />
                      ) : loc.location_type === 'warehouse' ? (
                        <Warehouse className="w-4 h-4 text-[#161819]" />
                      ) : (
                        <MapPin className="w-4 h-4 text-[#161819]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-[#848682] font-mono">{loc.reference_code}</div>
                      <div className="text-sm font-medium text-[#161819] truncate">{loc.name}</div>
                    </div>
                  </div>
                  {veh && <VehicleStatusBadge status={veh.vehicle_status} />}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[#161819]/[0.06] text-xs tabular-nums">
                  <div>
                    <span className="text-[10px] text-[#848682] block">Assets</span>
                    <span className="font-medium text-[#161819]">{locAssets.length}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#848682] block">Stock</span>
                    <span className="font-medium text-[#161819]">{locStockUnits}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#848682] block">Value</span>
                    <span className="font-medium text-[#161819]">{formatGBP(locValue)}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Operational Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Essential Purchases Outstanding */}
        <div className="av-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-medium text-[#161819]">
              <ShoppingCart className="w-4 h-4 text-[#89917A]" />
              <span>Essential purchases outstanding</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('shopping')}
              className="text-xs text-[#5C5E5B] hover:text-[#161819] cursor-pointer"
            >
              View all
            </button>
          </div>
          <div className="divide-y divide-[#161819]/[0.06]">
            {essentialOutstanding.length === 0 ? (
              <div className="py-4 text-xs text-[#848682]">All essential items are owned or ordered.</div>
            ) : (
              essentialOutstanding.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onEditItem(item)}
                    className="min-w-0 text-left cursor-pointer"
                  >
                    <div className="text-xs font-medium text-[#161819] truncate">{item.name}</div>
                    <div className="text-[11px] text-[#848682] tabular-nums">
                      Need {calcOutstanding(item)} &middot; Est. {formatGBP(item.estimated_unit_price)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddPurchase(item.id)}
                    className="shrink-0 px-3 py-1.5 av-btn-secondary text-[11px] cursor-pointer"
                  >
                    Order
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recently Updated Inventory */}
        <div className="av-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-medium text-[#161819]">
              <CheckCircle2 className="w-4 h-4 text-[#89917A]" />
              <span>Recently updated inventory</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs text-[#5C5E5B] hover:text-[#161819] cursor-pointer"
            >
              View all
            </button>
          </div>
          <div className="divide-y divide-[#161819]/[0.06]">
            {recentlyUpdated.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onEditItem(item)}
                className="w-full py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#161819] truncate">{item.name}</div>
                  <div className="text-[11px] text-[#848682] tabular-nums">
                    {item.owned_qty}/{item.required_qty} owned
                    {item.model_sku ? ` · ${item.model_sku}` : ''}
                  </div>
                </div>
                <StatusBadge status={item.status} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function OverviewTile({
  label,
  value,
  onClick,
}: {
  label: string;
  value: string | number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="av-card-muted p-3 text-left hover:bg-[#E8E8E5]/70 transition-colors cursor-pointer"
    >
      <div className="text-[11px] text-[#848682]">{label}</div>
      <div className="text-lg av-heading tabular-nums mt-0.5">{value}</div>
    </button>
  );
}
