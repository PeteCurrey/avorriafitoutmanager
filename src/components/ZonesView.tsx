import { useState } from 'react';
import {
  calcOutstanding,
  type FitoutItem,
  type FitoutTask,
  type FitoutZone,
  type ZoneInstallationStatus,
} from '../types/fitout';
import { StatusBadge, ZoneStatusBadge } from './Badges';

interface ZonesViewProps {
  zones: FitoutZone[];
  items: FitoutItem[];
  tasks: FitoutTask[];
  onUpdateZone: (id: string, patch: Partial<FitoutZone>) => Promise<void>;
  onEditItem: (item: FitoutItem) => void;
}

export function ZonesView({ zones, items, tasks, onUpdateZone, onEditItem }: ZonesViewProps) {
  const [selectedZoneId, setSelectedZoneId] = useState<string>(zones[0]?.id ?? '');

  const activeZone = zones.find((z) => z.id === selectedZoneId) ?? zones[0];
  const zoneItems = activeZone ? items.filter((i) => i.zone_id === activeZone.id) : [];
  const missingItems = zoneItems.filter((i) => i.status !== 'not_required' && calcOutstanding(i) > 0);
  const zoneTasks = activeZone ? tasks.filter((t) => t.zone_id === activeZone.id) : [];

  return (
    <div className="space-y-5">
      <div className="border-b border-[#292C2D] pb-4">
        <h1 className="text-xl font-semibold text-[#F4F4F0] tracking-tight">
          Sprinter L3H2 Workshop Zones
        </h1>
        <p className="text-xs text-[#F4F4F0]/55 mt-1">
          Physical vehicle layout planning, allocated equipment, storage locations, and zone readiness.
        </p>
      </div>

      {/* 9-Zone Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {zones.map((zone) => {
          const zItems = items.filter((i) => i.zone_id === zone.id);
          const zMissing = zItems.filter((i) => i.status !== 'not_required' && calcOutstanding(i) > 0).length;
          const zTasksOpen = tasks.filter((t) => t.zone_id === zone.id && t.status !== 'completed').length;
          const isSelected = activeZone?.id === zone.id;

          return (
            <div
              key={zone.id}
              onClick={() => setSelectedZoneId(zone.id)}
              className={`border p-4 cursor-pointer transition-colors ${
                isSelected
                  ? 'border-[#89917A] bg-[#202324]'
                  : 'border-[#292C2D] bg-[#202324]/70 hover:border-[#3a3e40]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold tracking-widest text-[#89917A]">
                    {zone.code}
                  </span>
                  <h2 className="text-sm font-medium text-[#F4F4F0] mt-0.5">{zone.name}</h2>
                </div>
                <ZoneStatusBadge status={zone.installation_status} />
              </div>
              <p className="text-xs text-[#F4F4F0]/55 mt-2 line-clamp-2">{zone.description}</p>
              <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-[#292C2D] text-[11px] tabular-nums">
                <div>
                  <span className="text-[#F4F4F0]/45 block">Allocated</span>
                  <span className="font-semibold text-[#F4F4F0]">{zItems.length}</span>
                </div>
                <div>
                  <span className="text-[#F4F4F0]/45 block">Missing</span>
                  <span className="font-semibold text-[#89917A]">{zMissing}</span>
                </div>
                <div>
                  <span className="text-[#F4F4F0]/45 block">Open Tasks</span>
                  <span className="font-semibold text-[#F4F4F0]">{zTasksOpen}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Zone Detail */}
      {activeZone && (
        <div className="border border-[#292C2D] bg-[#202324] p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#292C2D] pb-4">
            <div>
              <div className="text-[11px] uppercase tracking-widest text-[#89917A]">
                {activeZone.code} &middot; Zone Detail
              </div>
              <h2 className="text-lg font-semibold text-[#F4F4F0] mt-0.5">{activeZone.name}</h2>
              {activeZone.storage_notes && (
                <p className="text-xs text-[#F4F4F0]/60 mt-1">{activeZone.storage_notes}</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label className="text-[11px] uppercase tracking-wider text-[#F4F4F0]/55">
                Installation:
              </label>
              <select
                value={activeZone.installation_status}
                onChange={(e) =>
                  void onUpdateZone(activeZone.id, {
                    installation_status: e.target.value as ZoneInstallationStatus,
                  })
                }
                className="bg-[#161819] border border-[#292C2D] px-3 py-1.5 text-xs text-[#F4F4F0]"
              >
                <option value="not_started">Not started</option>
                <option value="in_progress">In progress</option>
                <option value="installed">Installed</option>
                <option value="verified">Verified</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Equipment Allocated */}
            <div className="lg:col-span-2 border border-[#292C2D] bg-[#161819]">
              <div className="px-4 py-2.5 border-b border-[#292C2D] flex justify-between items-center text-xs font-semibold uppercase tracking-wider">
                <span>Allocated Equipment ({zoneItems.length})</span>
                <span className="text-[#89917A] tabular-nums">{missingItems.length} missing</span>
              </div>
              <div className="max-h-96 overflow-y-auto divide-y divide-[#292C2D]">
                {zoneItems.length === 0 ? (
                  <div className="p-4 text-xs text-[#F4F4F0]/50">No equipment assigned to this zone.</div>
                ) : (
                  zoneItems.map((item) => (
                    <div key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onEditItem(item)}
                          className="font-medium text-[#F4F4F0] hover:text-[#89917A] truncate block text-left cursor-pointer"
                        >
                          {item.name}
                        </button>
                        <div className="text-[11px] text-[#F4F4F0]/50">
                          Location: {item.storage_location ?? 'Unspecified'} &middot;{' '}
                          <span className="tabular-nums">
                            {item.owned_qty}/{item.required_qty} owned
                          </span>
                        </div>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Outstanding Fitout Tasks in Zone */}
            <div className="border border-[#292C2D] bg-[#161819]">
              <div className="px-4 py-2.5 border-b border-[#292C2D] text-xs font-semibold uppercase tracking-wider">
                Zone Fitout Tasks ({zoneTasks.length})
              </div>
              <div className="divide-y divide-[#292C2D]">
                {zoneTasks.length === 0 ? (
                  <div className="p-4 text-xs text-[#F4F4F0]/50">No tasks assigned to this zone.</div>
                ) : (
                  zoneTasks.map((t) => (
                    <div key={t.id} className="px-4 py-2.5 text-xs">
                      <div className={t.status === 'completed' ? 'line-through text-[#F4F4F0]/45' : 'text-[#F4F4F0]'}>
                        {t.title}
                      </div>
                      <div className="text-[11px] text-[#89917A] mt-0.5 capitalize">
                        {t.status.replace('_', ' ')} &middot; {t.priority}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
