import { AlertTriangle, ArrowRight, CheckCircle2, Plus, ShoppingBag, ShoppingCart } from 'lucide-react';
import type { DashboardMetrics, OperationalAlert } from '../hooks/useFitoutData';
import {
  calcOutstanding,
  formatGBP,
  type FitoutItem,
  type FitoutTask,
  type FitoutZone,
} from '../types/fitout';
import { PriorityBadge, StatusBadge, TaskStatusBadge } from './Badges';
import type { NavSection } from './Sidebar';

interface DashboardViewProps {
  metrics: DashboardMetrics;
  alerts: OperationalAlert[];
  items: FitoutItem[];
  tasks: FitoutTask[];
  zones: FitoutZone[];
  onNavigate: (section: NavSection) => void;
  onAddItem: () => void;
  onAddPurchase: (itemId?: string) => void;
  onEditItem: (item: FitoutItem) => void;
  onToggleTask: (task: FitoutTask) => void;
}

export function DashboardView({
  metrics,
  alerts,
  items,
  tasks,
  zones,
  onNavigate,
  onAddItem,
  onAddPurchase,
  onEditItem,
  onToggleTask,
}: DashboardViewProps) {
  const essentialOutstanding = items
    .filter((i) => i.status !== 'not_required' && i.priority === 'essential' && calcOutstanding(i) > 0)
    .slice(0, 6);

  const recentlyUpdated = [...items]
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 6);

  const upcomingTasks = tasks.filter((t) => t.status !== 'completed').slice(0, 6);
  const zoneMap = new Map(zones.map((z) => [z.id, z]));
  const itemsStillRequired = metrics.itemsNotAcquired + metrics.itemsPartiallyOwned;
  const openTasksCount = Math.max(0, metrics.tasksTotal - metrics.tasksCompleted);

  const budgetPct =
    metrics.estimatedTotalBudget > 0
      ? Math.min(100, Math.round((metrics.actualExpenditure / metrics.estimatedTotalBudget) * 100))
      : 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[#292C2D] pb-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.18em] text-[#89917A]">
            Sprinter L3H2 &middot; Mobile Workshop
          </div>
          <h1 className="text-lg sm:text-xl font-semibold text-[#F4F4F0] tracking-tight mt-0.5">
            Workshop Readiness
          </h1>
        </div>
      </div>

      {/* Prominent Mobile-First Quick Actions (2x2 on mobile, 4-col on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={onAddItem}
          className="flex items-center justify-center gap-2 min-h-[46px] px-3 py-2.5 bg-[#89917A] active:bg-[#7b836d] hover:bg-[#97a087] text-[#161819] text-xs font-semibold uppercase tracking-wider cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Add Item</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('shopping')}
          className="flex items-center justify-center gap-2 min-h-[46px] px-3 py-2.5 border border-[#292C2D] bg-[#202324] active:bg-[#292C2D] hover:border-[#89917A] text-xs font-medium uppercase tracking-wider text-[#F4F4F0] cursor-pointer"
        >
          <ShoppingCart className="w-4 h-4 text-[#89917A] shrink-0" />
          <span>Shopping List</span>
        </button>
        <button
          type="button"
          onClick={() => onAddPurchase()}
          className="flex items-center justify-center gap-2 min-h-[46px] px-3 py-2.5 border border-[#292C2D] bg-[#202324] active:bg-[#292C2D] hover:border-[#89917A] text-xs font-medium uppercase tracking-wider text-[#F4F4F0] cursor-pointer"
        >
          <ShoppingBag className="w-4 h-4 text-[#89917A] shrink-0" />
          <span>Record Purchase</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('checklist')}
          className="flex items-center justify-center gap-2 min-h-[46px] px-3 py-2.5 border border-[#292C2D] bg-[#202324] active:bg-[#292C2D] hover:border-[#89917A] text-xs font-medium uppercase tracking-wider text-[#F4F4F0] cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4 text-[#89917A] shrink-0" />
          <span>Fitout Tasks</span>
        </button>
      </div>

      {/* Readiness Progress Bar */}
      <div className="border border-[#292C2D] bg-[#202324] p-4">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-[#F4F4F0]/60">
              Overall Completion
            </span>
            <div className="text-xs text-[#F4F4F0]/80 mt-0.5 tabular-nums">
              {metrics.totalOwnedQty}/{metrics.totalRequiredQty} units owned &middot; {metrics.tasksCompleted}/{metrics.tasksTotal} tasks done
            </div>
          </div>
          <div className="text-2xl font-semibold tabular-nums text-[#89917A]">
            {metrics.completionPct}%
          </div>
        </div>
        <div className="w-full h-2.5 bg-[#161819] border border-[#292C2D]">
          <div
            className="h-full bg-[#89917A] transition-all duration-300"
            style={{ width: `${metrics.completionPct}%` }}
          />
        </div>
      </div>

      {/* Operational Alerts */}
      {alerts.length > 0 && (
        <div className="space-y-2">
          {alerts.map((al) => (
            <button
              key={al.id}
              type="button"
              onClick={() => onNavigate(al.target)}
              className={`w-full flex items-center justify-between gap-3 border px-3.5 py-2.5 text-left text-xs cursor-pointer ${
                al.severity === 'critical'
                  ? 'border-rose-500/45 bg-rose-500/10 text-rose-200'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <div className="min-w-0">
                  <span className="font-semibold">{al.title}</span>
                  <span className="opacity-75 ml-2 truncate">{al.detail}</span>
                </div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          ))}
        </div>
      )}

      {/* Operational Metrics Grid (2-col mobile, 4-col desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <MetricCard label="Total Inventory" value={metrics.totalRecords} sub={`${metrics.totalRequiredQty} units req.`} />
        <MetricCard label="Tracked Assets" value={metrics.totalAssets} sub={formatGBP(metrics.totalAssetValue)} accent />
        <MetricCard label="Locations / Vans" value={metrics.activeLocationsCount} sub={`${metrics.vehiclesCount} vehicles`} />
        <MetricCard label="Open Transfers" value={metrics.openTransfersCount} sub="In transit / draft" />
        <MetricCard label="Items Owned" value={metrics.itemsOwned} sub={`${metrics.itemsPartiallyOwned} partial`} />
        <MetricCard label="Essential Missing" value={metrics.essentialOutstandingCount} sub={`${itemsStillRequired} still required`} accent />
        <MetricCard label="Outstanding Value" value={formatGBP(metrics.estimatedOutstandingCost)} sub="Est. to purchase" />
        <MetricCard label="Open Fitout Tasks" value={openTasksCount} sub={`${metrics.tasksCompleted} completed`} />
      </div>

      {/* Status Breakdown & Budget */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="border border-[#292C2D] bg-[#202324] p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F4F4F0]">
              Inventory Status
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs text-[#89917A] inline-flex items-center gap-1 py-1 cursor-pointer"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            <StatusTile label="Owned" count={metrics.itemsOwned} tone="sage" />
            <StatusTile label="Partial" count={metrics.itemsPartiallyOwned} tone="amber" />
            <StatusTile label="Ordered" count={metrics.itemsOrdered} tone="sky" />
            <StatusTile label="Missing" count={metrics.itemsNotAcquired} tone="neutral" />
            <StatusTile label="Skipped" count={metrics.itemsNotRequired} tone="muted" />
          </div>
        </div>

        <div className="border border-[#292C2D] bg-[#202324] p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F4F4F0]">
              Procurement Budget
            </h2>
            <span className="text-xs tabular-nums text-[#89917A]">{budgetPct}% spent</span>
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[#F4F4F0]/60">Estimated Total Budget</span>
              <span className="tabular-nums font-medium">{formatGBP(metrics.estimatedTotalBudget)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#F4F4F0]/60">Actual Recorded Spend</span>
              <span className="tabular-nums font-medium text-[#89917A]">{formatGBP(metrics.actualExpenditure)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#F4F4F0]/60">Est. Remaining Procurement</span>
              <span className="tabular-nums font-medium">{formatGBP(metrics.estimatedOutstandingCost)}</span>
            </div>
            <div className="w-full h-2 bg-[#161819] border border-[#292C2D]">
              <div className="h-full bg-[#89917A]" style={{ width: `${budgetPct}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* Operational Lists */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="border border-[#292C2D] bg-[#202324] flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#292C2D] bg-[#161819]">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F4F4F0]">
              Essential Missing
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('shopping')}
              className="text-xs text-[#89917A] cursor-pointer"
            >
              Shopping List
            </button>
          </div>
          <div className="divide-y divide-[#292C2D]">
            {essentialOutstanding.length === 0 ? (
              <div className="p-4 text-xs text-[#F4F4F0]/50">All essential items owned or ordered.</div>
            ) : (
              essentialOutstanding.map((item) => (
                <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onEditItem(item)}
                    className="min-w-0 text-left cursor-pointer"
                  >
                    <div className="text-xs font-medium text-[#F4F4F0] truncate">{item.name}</div>
                    <div className="text-[11px] text-[#F4F4F0]/50 tabular-nums mt-0.5">
                      Need {calcOutstanding(item)} &middot; Est. {formatGBP(item.estimated_unit_price)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddPurchase(item.id)}
                    className="shrink-0 min-h-[36px] px-3 border border-[#292C2D] bg-[#161819] active:bg-[#292C2D] text-xs text-[#F4F4F0] cursor-pointer"
                  >
                    Order
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="border border-[#292C2D] bg-[#202324] flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#292C2D] bg-[#161819]">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F4F4F0]">
              Recently Updated
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs text-[#89917A] cursor-pointer"
            >
              Inventory
            </button>
          </div>
          <div className="divide-y divide-[#292C2D]">
            {recentlyUpdated.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onEditItem(item)}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-[#161819]/60 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#F4F4F0] truncate">{item.name}</div>
                  <div className="text-[11px] text-[#F4F4F0]/50 tabular-nums mt-0.5">
                    {item.owned_qty}/{item.required_qty} owned
                    {item.model_sku ? ` · ${item.model_sku}` : ''}
                  </div>
                </div>
                <StatusBadge status={item.status} />
              </button>
            ))}
          </div>
        </div>

        <div className="border border-[#292C2D] bg-[#202324] flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#292C2D] bg-[#161819]">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F4F4F0]">
              Open Fitout Tasks
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('checklist')}
              className="text-xs text-[#89917A] cursor-pointer"
            >
              Checklist
            </button>
          </div>
          <div className="divide-y divide-[#292C2D]">
            {upcomingTasks.length === 0 ? (
              <div className="p-4 text-xs text-[#F4F4F0]/50">All fitout tasks completed.</div>
            ) : (
              upcomingTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onToggleTask(task)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-[#161819]/60 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#F4F4F0] truncate">{task.title}</div>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-[#F4F4F0]/50">
                      <span>{task.zone_id ? zoneMap.get(task.zone_id)?.name : 'Unassigned'}</span>
                      <PriorityBadge priority={task.priority} />
                    </div>
                  </div>
                  <TaskStatusBadge status={task.status} />
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  sub,
  accent = false,
}: {
  label: string;
  value: string | number;
  sub: string;
  accent?: boolean;
}) {
  return (
    <div className="border border-[#292C2D] bg-[#202324] p-3.5">
      <div className="text-[11px] uppercase tracking-wider text-[#F4F4F0]/55">{label}</div>
      <div className={`text-lg sm:text-xl font-semibold tabular-nums mt-1 ${accent ? 'text-[#89917A]' : 'text-[#F4F4F0]'}`}>
        {value}
      </div>
      <div className="text-[11px] text-[#F4F4F0]/45 mt-0.5 truncate">{sub}</div>
    </div>
  );
}

function StatusTile({
  label,
  count,
  tone,
}: {
  label: string;
  count: number;
  tone: 'sage' | 'amber' | 'sky' | 'neutral' | 'muted';
}) {
  const toneClass = {
    sage: 'border-[#89917A]/40 text-[#c7d0b8]',
    amber: 'border-amber-500/35 text-amber-200',
    sky: 'border-sky-400/35 text-sky-200',
    neutral: 'border-[#3a3e40] text-[#F4F4F0]',
    muted: 'border-[#292C2D] text-[#F4F4F0]/45',
  }[tone];

  return (
    <div className={`border bg-[#161819] p-2.5 ${toneClass}`}>
      <div className="text-base font-semibold tabular-nums">{count}</div>
      <div className="text-[10px] text-[#F4F4F0]/60 mt-0.5">{label}</div>
    </div>
  );
}
