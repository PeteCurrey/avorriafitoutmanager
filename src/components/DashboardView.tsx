import { ArrowRight, CheckCircle2, Plus, ShoppingBag, Wrench } from 'lucide-react';
import type { DashboardMetrics } from '../hooks/useFitoutData';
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
    .slice(0, 8);

  const recentlyUpdated = [...items]
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 8);

  const upcomingTasks = tasks
    .filter((t) => t.status !== 'completed')
    .slice(0, 7);

  const zoneMap = new Map(zones.map((z) => [z.id, z]));
  const budgetPct =
    metrics.estimatedTotalBudget > 0
      ? Math.min(100, Math.round((metrics.actualExpenditure / metrics.estimatedTotalBudget) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#292C2D] pb-5">
        <div>
          <div className="text-[11px] uppercase tracking-[0.18em] text-[#89917A]">
            Sprinter L3H2 &middot; Mobile Workshop Fitout
          </div>
          <h1 className="text-xl font-semibold text-[#F4F4F0] tracking-tight mt-1">
            Workshop Readiness Overview
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onAddItem}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#89917A] hover:bg-[#97a087] text-[#161819] text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Item
          </button>
          <button
            type="button"
            onClick={() => onAddPurchase()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#292C2D] bg-[#202324] hover:border-[#89917A] text-xs uppercase tracking-wider text-[#F4F4F0] cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#89917A]" />
            Add Purchase
          </button>
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#292C2D] bg-[#202324] hover:border-[#3a3e40] text-xs uppercase tracking-wider text-[#F4F4F0]/85 cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5 text-[#F4F4F0]/60" />
            Update Ownership
          </button>
          <button
            type="button"
            onClick={() => onNavigate('checklist')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#292C2D] bg-[#202324] hover:border-[#3a3e40] text-xs uppercase tracking-wider text-[#F4F4F0]/85 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-[#F4F4F0]/60" />
            Add Fitout Task
          </button>
        </div>
      </div>

      {/* A. Workshop readiness progress bar */}
      <div className="border border-[#292C2D] bg-[#202324] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
          <div>
            <span className="text-xs uppercase tracking-wider text-[#F4F4F0]/60">
              Overall Inventory Completion
            </span>
            <div className="text-sm text-[#F4F4F0]/80 mt-0.5 tabular-nums">
              {metrics.totalOwnedQty} of {metrics.totalRequiredQty} required units owned &middot;{' '}
              {metrics.tasksCompleted} of {metrics.tasksTotal} fitout tasks complete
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

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <MetricCard label="Inventory Records" value={metrics.totalRecords} sub={`${metrics.activeRecords} active`} />
        <MetricCard label="Required Quantities" value={metrics.totalRequiredQty} sub={`${metrics.totalOwnedQty} owned`} />
        <MetricCard label="Essential Outstanding" value={metrics.essentialOutstandingCount} sub="Items to acquire" accent />
        <MetricCard label="Est. Outstanding Cost" value={formatGBP(metrics.estimatedOutstandingCost)} sub="Remaining procurement" />
        <MetricCard label="Actual Expenditure" value={formatGBP(metrics.actualExpenditure)} sub={`of ${formatGBP(metrics.estimatedTotalBudget)} est.`} />
      </div>

      {/* B. Status Breakdown & F. Budget vs Actual */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="border border-[#292C2D] bg-[#202324] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F4F4F0]">
              Inventory Status Breakdown
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-[11px] text-[#89917A] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              View all <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <StatusTile label="Owned" count={metrics.itemsOwned} tone="sage" />
            <StatusTile label="Partial" count={metrics.itemsPartiallyOwned} tone="amber" />
            <StatusTile label="Ordered" count={metrics.itemsOrdered} tone="sky" />
            <StatusTile label="Not Acquired" count={metrics.itemsNotAcquired} tone="neutral" />
            <StatusTile label="Not Required" count={metrics.itemsNotRequired} tone="muted" />
          </div>
        </div>

        <div className="border border-[#292C2D] bg-[#202324] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F4F4F0]">
              Estimated Budget vs Actual Expenditure
            </h2>
            <span className="text-xs tabular-nums text-[#89917A]">{budgetPct}% spent</span>
          </div>
          <div className="space-y-3">
            <div className="flex justify-between text-xs">
              <span className="text-[#F4F4F0]/60">Total Estimated Workshop Fitout</span>
              <span className="tabular-nums font-medium text-[#F4F4F0]">
                {formatGBP(metrics.estimatedTotalBudget)}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-[#F4F4F0]/60">Actual Recorded Spend</span>
              <span className="tabular-nums font-medium text-[#89917A]">
                {formatGBP(metrics.actualExpenditure)}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-[#F4F4F0]/60">Estimated Outstanding Procurement</span>
              <span className="tabular-nums font-medium text-[#F4F4F0]">
                {formatGBP(metrics.estimatedOutstandingCost)}
              </span>
            </div>
            <div className="w-full h-2 bg-[#161819] border border-[#292C2D]">
              <div className="h-full bg-[#89917A]" style={{ width: `${budgetPct}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* C. Essential Outstanding, D. Recently Updated, E. Upcoming Tasks */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* C. Essential Purchases Outstanding */}
        <div className="border border-[#292C2D] bg-[#202324] flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#292C2D] bg-[#161819]">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F4F4F0]">
              Essential Purchases Outstanding
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('shopping')}
              className="text-[11px] text-[#89917A] hover:underline cursor-pointer"
            >
              Shopping List
            </button>
          </div>
          <div className="divide-y divide-[#292C2D] flex-1">
            {essentialOutstanding.length === 0 ? (
              <div className="p-4 text-xs text-[#F4F4F0]/50">
                All essential items are owned or ordered.
              </div>
            ) : (
              essentialOutstanding.map((item) => (
                <div key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[#161819]/40">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      className="text-xs font-medium text-[#F4F4F0] hover:text-[#89917A] truncate block text-left cursor-pointer"
                    >
                      {item.name}
                    </button>
                    <div className="text-[11px] text-[#F4F4F0]/50 tabular-nums">
                      Need {calcOutstanding(item)} &middot; Est. {formatGBP(item.estimated_unit_price)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddPurchase(item.id)}
                    className="shrink-0 px-2 py-1 border border-[#292C2D] bg-[#161819] hover:border-[#89917A] text-[11px] text-[#F4F4F0]/85 cursor-pointer"
                  >
                    Order
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* D. Recently Updated Inventory */}
        <div className="border border-[#292C2D] bg-[#202324] flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#292C2D] bg-[#161819]">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F4F4F0]">
              Recently Updated Inventory
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-[11px] text-[#89917A] hover:underline cursor-pointer"
            >
              Inventory
            </button>
          </div>
          <div className="divide-y divide-[#292C2D] flex-1">
            {recentlyUpdated.map((item) => (
              <div key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[#161819]/40">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onEditItem(item)}
                    className="text-xs font-medium text-[#F4F4F0] hover:text-[#89917A] truncate block text-left cursor-pointer"
                  >
                    {item.name}
                  </button>
                  <div className="text-[11px] text-[#F4F4F0]/50 tabular-nums">
                    {item.owned_qty}/{item.required_qty} owned
                    {item.model_sku ? ` · ${item.model_sku}` : ''}
                  </div>
                </div>
                <StatusBadge status={item.status} />
              </div>
            ))}
          </div>
        </div>

        {/* E. Upcoming Fitout Tasks */}
        <div className="border border-[#292C2D] bg-[#202324] flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#292C2D] bg-[#161819]">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F4F4F0]">
              Upcoming Fitout Tasks
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('checklist')}
              className="text-[11px] text-[#89917A] hover:underline cursor-pointer"
            >
              Checklist
            </button>
          </div>
          <div className="divide-y divide-[#292C2D] flex-1">
            {upcomingTasks.length === 0 ? (
              <div className="p-4 text-xs text-[#F4F4F0]/50">
                All fitout checklist tasks are completed.
              </div>
            ) : (
              upcomingTasks.map((task) => (
                <div key={task.id} className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[#161819]/40">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onToggleTask(task)}
                      className="text-xs font-medium text-[#F4F4F0] hover:text-[#89917A] truncate block text-left cursor-pointer"
                      title="Click to mark completed"
                    >
                      {task.title}
                    </button>
                    <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[#F4F4F0]/50">
                      <span>{task.zone_id ? zoneMap.get(task.zone_id)?.name : 'Unassigned'}</span>
                      <PriorityBadge priority={task.priority} />
                    </div>
                  </div>
                  <TaskStatusBadge status={task.status} />
                </div>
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
    <div className="border border-[#292C2D] bg-[#202324] p-4">
      <div className="text-[11px] uppercase tracking-wider text-[#F4F4F0]/55">{label}</div>
      <div className={`text-xl font-semibold tabular-nums mt-1 ${accent ? 'text-[#89917A]' : 'text-[#F4F4F0]'}`}>
        {value}
      </div>
      <div className="text-[11px] text-[#F4F4F0]/45 mt-1">{sub}</div>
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
    <div className={`border bg-[#161819] p-3 ${toneClass}`}>
      <div className="text-lg font-semibold tabular-nums">{count}</div>
      <div className="text-[11px] text-[#F4F4F0]/60 mt-0.5">{label}</div>
    </div>
  );
}
