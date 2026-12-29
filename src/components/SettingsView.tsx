import { Download, RefreshCw } from 'lucide-react';
import { downloadCsv, downloadJson } from '../lib/csv';
import { OWNER_EMAIL, OWNER_USER_ID } from '../lib/supabase';
import type {
  FitoutCategory,
  FitoutItem,
  FitoutPurchaseRecord,
  FitoutSupplier,
  FitoutTask,
  FitoutZone,
} from '../types/fitout';

interface SettingsViewProps {
  categories: FitoutCategory[];
  zones: FitoutZone[];
  suppliers: FitoutSupplier[];
  items: FitoutItem[];
  purchases: FitoutPurchaseRecord[];
  tasks: FitoutTask[];
  onRefresh: () => Promise<void>;
  onSignOut: () => void;
}

export function SettingsView({
  categories,
  zones,
  suppliers,
  items,
  purchases,
  tasks,
  onRefresh,
  onSignOut,
}: SettingsViewProps) {
  const dateStamp = new Date().toISOString().slice(0, 10);

  const exportFullBackup = () => {
    downloadJson(`avorria-fitout-backup-${dateStamp}.json`, {
      exportedAt: new Date().toISOString(),
      project: 'Avorria Workshop Fitout Manager',
      supabaseProjectRef: 'srwnksmwmnctpuntsdxf',
      categories,
      zones,
      suppliers,
      items,
      purchases,
      tasks,
    });
  };

  const exportPurchasesCsv = () => {
    const itemMap = new Map(items.map((i) => [i.id, i]));
    const supMap = new Map(suppliers.map((s) => [s.id, s]));
    downloadCsv(
      `avorria-purchases-${dateStamp}.csv`,
      [
        'Item',
        'Supplier',
        'Qty Ordered',
        'Qty Received',
        'Unit Price (GBP)',
        'Status',
        'Order Reference',
        'Purchase Date',
        'Received Date',
        'Notes',
      ],
      purchases.map((p) => [
        itemMap.get(p.item_id)?.name ?? p.item_id,
        p.supplier_id ? supMap.get(p.supplier_id)?.name ?? '' : '',
        p.quantity,
        p.received_qty,
        p.unit_price,
        p.purchase_status,
        p.order_reference ?? '',
        p.purchase_date,
        p.received_date ?? '',
        p.notes ?? '',
      ])
    );
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="border-b border-[#292C2D] pb-4">
        <h1 className="text-xl font-semibold text-[#F4F4F0] tracking-tight">Settings &amp; Backups</h1>
        <p className="text-xs text-[#F4F4F0]/55 mt-1">
          Internal system configuration, data export, and backup utilities.
        </p>
      </div>

      <div className="border border-[#292C2D] bg-[#202324] p-5 space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#89917A]">
          Access &amp; Infrastructure
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="bg-[#161819] border border-[#292C2D] p-3">
            <div className="text-[#F4F4F0]/50">Authorised Owner</div>
            <div className="text-[#F4F4F0] font-medium mt-0.5">{OWNER_EMAIL}</div>
            <div className="text-[11px] text-[#F4F4F0]/40 mt-0.5 tabular-nums">{OWNER_USER_ID}</div>
          </div>
          <div className="bg-[#161819] border border-[#292C2D] p-3">
            <div className="text-[#F4F4F0]/50">Supabase Project</div>
            <div className="text-[#F4F4F0] font-medium mt-0.5">srwnksmwmnctpuntsdxf</div>
            <div className="text-[11px] text-[#F4F4F0]/40 mt-0.5">Owner-pinned RLS enabled on all fitout_* tables</div>
          </div>
        </div>
      </div>

      <div className="border border-[#292C2D] bg-[#202324] p-5 space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#89917A]">
          Export &amp; Backup
        </h2>
        <p className="text-xs text-[#F4F4F0]/65 leading-relaxed">
          Download a complete JSON snapshot of all workshop inventory, zones, suppliers, purchase
          records, and fitout tasks, or export individual CSV reports.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={exportFullBackup}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#89917A] hover:bg-[#97a087] text-[#161819] text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download Full JSON Backup
          </button>
          <button
            type="button"
            onClick={exportPurchasesCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#292C2D] bg-[#161819] hover:border-[#89917A] text-xs uppercase tracking-wider text-[#F4F4F0] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Purchase History CSV
          </button>
          <button
            type="button"
            onClick={() => void onRefresh()}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 border border-[#292C2D] bg-[#161819] hover:border-[#3a3e40] text-xs uppercase tracking-wider text-[#F4F4F0]/80 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync Database
          </button>
        </div>
      </div>

      <div className="border border-[#292C2D] bg-[#202324] p-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F4F4F0]">Session</h2>
          <p className="text-xs text-[#F4F4F0]/55 mt-0.5">Sign out of Avorria Workshop on this device.</p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="min-h-[42px] px-4 border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-xs uppercase tracking-wider text-rose-200 cursor-pointer"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}
