import { useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { downloadCsv } from '../lib/csv';
import type {
  FitoutTask,
  FitoutZone,
  ItemPriority,
  TaskStatus,
} from '../types/fitout';
import { PriorityBadge } from './Badges';

interface ChecklistViewProps {
  tasks: FitoutTask[];
  zones: FitoutZone[];
  onCreateTask: (payload: Partial<FitoutTask>) => Promise<void>;
  onUpdateTask: (id: string, patch: Partial<FitoutTask>) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
}

export function ChecklistView({
  tasks,
  zones,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
}: ChecklistViewProps) {
  const [title, setTitle] = useState('');
  const [zoneId, setZoneId] = useState(zones[0]?.id ?? '');
  const [priority, setPriority] = useState<ItemPriority>('essential');
  const [targetDate, setTargetDate] = useState('');
  const [notes, setNotes] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const zoneMap = new Map(zones.map((z) => [z.id, z]));
  const filtered = tasks.filter((t) => (!statusFilter ? true : t.status === statusFilter));
  const completedCount = tasks.filter((t) => t.status === 'completed').length;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreateTask({
      title: title.trim(),
      zone_id: zoneId || null,
      priority,
      status: 'pending',
      target_date: targetDate || null,
      notes: notes.trim() || null,
      sort_order: tasks.length + 1,
    });
    setTitle('');
    setTargetDate('');
    setNotes('');
  };

  const handleExport = () => {
    downloadCsv(
      `avorria-fitout-checklist-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Task', 'Zone', 'Priority', 'Status', 'Target Date', 'Completion Date', 'Notes'],
      tasks.map((t) => [
        t.title,
        t.zone_id ? zoneMap.get(t.zone_id)?.name ?? '' : '',
        t.priority,
        t.status,
        t.target_date ?? '',
        t.completion_date ?? '',
        t.notes ?? '',
      ])
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#292C2D] pb-4">
        <div>
          <h1 className="text-xl font-semibold text-[#F4F4F0] tracking-tight">Fitout Checklist</h1>
          <p className="text-xs text-[#F4F4F0]/55 mt-1 tabular-nums">
            Physical Sprinter L3H2 preparation &middot; {completedCount} of {tasks.length} tasks completed
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#202324] border border-[#292C2D] px-2.5 py-1.5 text-xs text-[#F4F4F0]"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="blocked">Blocked</option>
          </select>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#292C2D] bg-[#202324] text-xs uppercase tracking-wider text-[#F4F4F0] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Add Task Form */}
      <form onSubmit={handleAdd} className="border border-[#292C2D] bg-[#202324] p-4 grid grid-cols-1 md:grid-cols-6 gap-3">
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New fitout task…"
          className="md:col-span-2 bg-[#161819] border border-[#292C2D] px-3 py-1.5 text-xs text-[#F4F4F0]"
        />
        <select
          value={zoneId}
          onChange={(e) => setZoneId(e.target.value)}
          className="bg-[#161819] border border-[#292C2D] px-2.5 py-1.5 text-xs text-[#F4F4F0]"
        >
          <option value="">Unassigned Zone</option>
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.code} — {z.name}
            </option>
          ))}
        </select>
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as ItemPriority)}
          className="bg-[#161819] border border-[#292C2D] px-2.5 py-1.5 text-xs text-[#F4F4F0]"
        >
          <option value="essential">Essential</option>
          <option value="important">Important</option>
          <option value="advanced">Advanced</option>
        </select>
        <input
          type="date"
          value={targetDate}
          onChange={(e) => setTargetDate(e.target.value)}
          className="bg-[#161819] border border-[#292C2D] px-2.5 py-1.5 text-xs text-[#F4F4F0]"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 bg-[#89917A] hover:bg-[#97a087] text-[#161819] text-xs font-semibold uppercase tracking-wider py-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Task
        </button>
      </form>

      {/* Tasks Table */}
      <div className="border border-[#292C2D] bg-[#202324] overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#292C2D] bg-[#161819] text-[11px] uppercase tracking-wider text-[#F4F4F0]/55">
              <th className="py-2.5 px-3">Task</th>
              <th className="py-2.5 px-3">Zone</th>
              <th className="py-2.5 px-3">Priority</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3">Target</th>
              <th className="py-2.5 px-3">Completed</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#292C2D]">
            {filtered.map((task) => {
              const zone = task.zone_id ? zoneMap.get(task.zone_id) : undefined;
              return (
                <tr key={task.id} className="hover:bg-[#161819]/45">
                  <td className="py-2.5 px-3">
                    <div className={task.status === 'completed' ? 'line-through text-[#F4F4F0]/45' : 'font-medium text-[#F4F4F0]'}>
                      {task.title}
                    </div>
                    {task.notes && <div className="text-[11px] text-[#F4F4F0]/45 mt-0.5">{task.notes}</div>}
                  </td>
                  <td className="py-2.5 px-3 text-[#F4F4F0]/70">
                    {zone ? `${zone.code} · ${zone.name}` : '—'}
                  </td>
                  <td className="py-2.5 px-3">
                    <PriorityBadge priority={task.priority} />
                  </td>
                  <td className="py-2.5 px-3">
                    <select
                      value={task.status}
                      onChange={(e) => {
                        const next = e.target.value as TaskStatus;
                        void onUpdateTask(task.id, {
                          status: next,
                          completion_date: next === 'completed' ? new Date().toISOString().slice(0, 10) : null,
                        });
                      }}
                      className="bg-[#161819] border border-[#292C2D] px-2 py-1 text-xs text-[#F4F4F0]"
                    >
                      <option value="pending">Pending</option>
                      <option value="in_progress">In progress</option>
                      <option value="completed">Completed</option>
                      <option value="blocked">Blocked</option>
                    </select>
                  </td>
                  <td className="py-2.5 px-3 tabular-nums text-[#F4F4F0]/65">
                    {task.target_date ?? '—'}
                  </td>
                  <td className="py-2.5 px-3 tabular-nums text-[#89917A]">
                    {task.completion_date ?? '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {confirmDeleteId === task.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          void onDeleteTask(task.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2 py-0.5 bg-rose-600 text-white text-[10px] uppercase cursor-pointer"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(task.id)}
                        className="p-1 border border-[#292C2D] hover:border-rose-500/60 text-[#F4F4F0]/55 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
