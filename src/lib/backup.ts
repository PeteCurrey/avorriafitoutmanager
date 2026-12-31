import { isMissingTable } from './errors';
import { supabase } from './supabase';

export const BACKUP_TABLES = [
  'fitout_categories',
  'fitout_zones',
  'fitout_suppliers',
  'fitout_items',
  'fitout_purchase_records',
  'fitout_tasks',
  'fitout_locations',
  'fitout_vehicles',
  'fitout_vehicle_readiness_items',
  'fitout_assets',
  'fitout_asset_maintenance',
  'fitout_asset_documents',
  'fitout_location_stock',
  'fitout_transfers',
  'fitout_transfer_items',
  'fitout_movement_history',
  'fitout_stock_adjustments',
  'fitout_stocktakes',
  'fitout_stocktake_lines',
  'fitout_orders',
  'fitout_order_lines',
  'fitout_ai_settings',
  'fitout_ai_usage',
] as const;

const PAGE = 500;

/** Added by the orders migration, so left out of the backup until that has been run. */
const NEWER_TABLES = new Set<string>(['fitout_orders', 'fitout_order_lines', 'fitout_ai_settings', 'fitout_ai_usage']);

async function readWholeTable(table: string): Promise<unknown[]> {
  const rows: unknown[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .order('id', { ascending: true })
      .range(rows.length, rows.length + PAGE - 1);
    if (error && NEWER_TABLES.has(table) && isMissingTable(error)) return rows;
    if (error) throw error;
    if (!data || data.length === 0) return rows;
    rows.push(...data);
  }
}

/** Reads every fitout table in full. Fails as a whole, so a partial backup is never saved. */
export async function readFullBackup() {
  const contents = await Promise.all(BACKUP_TABLES.map(readWholeTable));
  const tables = Object.fromEntries(BACKUP_TABLES.map((t, i) => [t, contents[i]]));
  return {
    exportedAt: new Date().toISOString(),
    project: 'Avorria Workshop Fitout Manager',
    supabaseProjectRef: 'srwnksmwmnctpuntsdxf',
    rowCounts: Object.fromEntries(BACKUP_TABLES.map((t, i) => [t, contents[i].length])),
    tables,
  };
}
