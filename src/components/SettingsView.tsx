import { useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { BACKUP_TABLES, readFullBackup } from '../lib/backup';
import { downloadCsv, downloadJson } from '../lib/csv';
import { SamSettings } from './SamSettings';
import { OWNER_EMAIL, OWNER_USER_ID } from '../lib/supabase';
import type {
  FitoutAiSettings,
  FitoutItem,
  FitoutPurchaseRecord,
  FitoutSupplier,
} from '../types/fitout';

interface SettingsViewProps {
  suppliers: FitoutSupplier[];
  items: FitoutItem[];
  purchases: FitoutPurchaseRecord[];
  onBackup: (save: () => Promise<void>) => Promise<void>;
  onRefresh: () => Promise<void>;
  onSignOut: () => void;
  aiSettings: FitoutAiSettings | null;
  onSaveAiSettings: (patch: Partial<FitoutAiSettings>) => Promise<void>;
}

export function SettingsView({
  suppliers,
  items,
  purchases,
  onBackup,
  onRefresh,
  onSignOut,
  aiSettings,
  onSaveAiSettings,
}: SettingsViewProps) {
  const dateStamp = new Date().toISOString().slice(0, 10);

  const [backingUp, setBackingUp] = useState(false);

  const exportFullBackup = async () => {
    setBackingUp(true);
    try {
      await onBackup(async () => {
        const backup = await readFullBackup();
        downloadJson(`avorria-fitout-backup-${dateStamp}.json`, backup);
      });
    } catch {
      // Already shown as a message; no file is saved unless every table was read.
    } finally {
      setBackingUp(false);
    }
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
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-2xl av-heading">Settings &amp; Backups</h1>
        <p className="text-xs text-[#848682] mt-0.5">
          Internal system configuration, data export, and backup utilities.
        </p>
      </div>

      {aiSettings && <SamSettings settings={aiSettings} onSave={onSaveAiSettings} />}

      <div className="av-card p-5 space-y-3">
        <h2 className="text-xs font-medium uppercase tracking-wider text-[#848682]">
          Access &amp; Infrastructure
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="av-card-muted p-3.5">
            <div className="text-[#848682]">Authorised Owner</div>
            <div className="text-[#161819] font-medium mt-0.5">{OWNER_EMAIL}</div>
            <div className="text-[11px] text-[#848682] mt-0.5 tabular-nums">{OWNER_USER_ID}</div>
          </div>
          <div className="av-card-muted p-3.5">
            <div className="text-[#848682]">Supabase Project</div>
            <div className="text-[#161819] font-medium mt-0.5">srwnksmwmnctpuntsdxf</div>
            <div className="text-[11px] text-[#848682] mt-0.5">Owner-pinned RLS enabled on all fitout_* tables</div>
          </div>
        </div>
      </div>

      <div className="av-card p-5 space-y-4">
        <h2 className="text-xs font-medium uppercase tracking-wider text-[#848682]">
          Export &amp; Backup
        </h2>
        <p className="text-xs text-[#5C5E5B] leading-relaxed">
          Download everything in this app as one file: all {BACKUP_TABLES.length} tables, including assets,
          locations, van stock, transfers, stocktakes and maintenance. Asset photos are included; linked
          documents are saved as links only.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={backingUp}
            onClick={() => void exportFullBackup()}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-4 av-btn-primary text-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {backingUp ? 'Preparing Backup…' : 'Download Full JSON Backup'}
          </button>
          <button
            type="button"
            onClick={exportPurchasesCsv}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-4 av-btn-secondary text-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Purchase History CSV
          </button>
          <button
            type="button"
            onClick={() => void onRefresh()}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-4 av-btn-secondary text-xs cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync Database
          </button>
        </div>
      </div>

      <div className="av-card p-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xs font-medium text-[#161819]">Session</h2>
          <p className="text-xs text-[#848682] mt-0.5">Sign out of Avorria Workshop on this device.</p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="min-h-[40px] px-4 rounded-full border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/15 text-xs text-rose-700 cursor-pointer"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}
