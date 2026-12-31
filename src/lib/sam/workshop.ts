import {
  calcOutstanding,
  type FitoutAsset,
  type FitoutCategory,
  type FitoutItem,
  type FitoutLocation,
  type FitoutLocationStock,
  type FitoutOrder,
  type FitoutOrderLine,
  type FitoutPurchaseRecord,
  type FitoutSupplier,
  type FitoutTask,
  type FitoutZone,
} from '../../types/fitout';

export interface WorkshopRecords {
  items: FitoutItem[];
  categories: FitoutCategory[];
  zones: FitoutZone[];
  suppliers: FitoutSupplier[];
  locations: FitoutLocation[];
  locationStock: FitoutLocationStock[];
  assets: FitoutAsset[];
  tasks: FitoutTask[];
  purchases: FitoutPurchaseRecord[];
  orders: FitoutOrder[];
  orderLines: FitoutOrderLine[];
}

/** How many of each item are sitting in orders that haven't been placed yet. */
export function countInDrafts(orders: FitoutOrder[], lines: FitoutOrderLine[]): Map<string, number> {
  const drafts = new Set(orders.filter((o) => o.status === 'draft').map((o) => o.id));
  const count = new Map<string, number>();
  lines.forEach((l) => {
    if (drafts.has(l.order_id)) count.set(l.item_id, (count.get(l.item_id) ?? 0) + l.quantity);
  });
  return count;
}

/**
 * How many to buy: what the plan is short of, or what it takes to refill any location that has
 * dropped below its minimum, whichever is more. Leaves out what's on order or in a draft.
 */
export function quantityToBuy(item: FitoutItem, stock: FitoutLocationStock[], inDrafts: number): number {
  if (item.status === 'not_required') return 0;
  const refill = stock
    .filter((s) => s.item_id === item.id && s.min_stock_level > 0 && s.quantity_on_hand < s.min_stock_level)
    .reduce((sum, s) => sum + Math.max(s.min_stock_level - s.quantity_on_hand, s.reorder_qty), 0);
  return Math.max(0, Math.max(calcOutstanding(item), refill - item.ordered_qty) - inDrafts);
}

export function knownPrice(item: FitoutItem): number | null {
  const price = item.actual_unit_price ?? item.estimated_unit_price;
  return price === null ? null : Number(price);
}

/** Item numbers used when talking to Sam: 1 for the first item, and so on. */
export const itemNumbers = (items: FitoutItem[]) => new Map(items.map((i, at) => [i.id, at + 1]));

const clean = (v: unknown) => String(v ?? '').replace(/[|\n\r]+/g, ' ').trim();

export function describeItems(r: Pick<WorkshopRecords, 'items' | 'categories' | 'locationStock' | 'orders' | 'orderLines' | 'purchases' | 'suppliers'>): string {
  const code = new Map(r.categories.map((c) => [c.id, c.code]));
  const supplier = new Map(r.suppliers.map((s) => [s.id, s.name]));
  const drafts = countInDrafts(r.orders, r.orderLines);
  const lines = r.items.map((i, at) => {
    const last = i.actual_unit_price ?? null;
    return [
      at + 1,
      clean(i.name),
      clean([i.manufacturer, i.model_sku].filter(Boolean).join(' ')),
      code.get(i.category_id) ?? '',
      i.status === 'not_required' ? 'not needed' : i.priority,
      i.required_qty,
      i.owned_qty,
      i.ordered_qty,
      drafts.get(i.id) ?? 0,
      quantityToBuy(i, r.locationStock, drafts.get(i.id) ?? 0),
      last !== null ? `£${last} paid` : i.estimated_unit_price !== null ? `£${i.estimated_unit_price} est` : '',
      supplier.get(i.supplier_id ?? '') ?? '',
    ].join('|');
  });
  return `CATEGORIES\n${r.categories.map((c) => `${c.code} ${clean(c.name)}`).join('\n')}\n\nITEMS\nNumber|Item|Maker and part number|Category|Priority|Need|Own|On order|In a draft|Buy|Price for one|Supplier\n${lines.join('\n')}`;
}

/** Everything Sam needs to know, in as few words as possible. */
export function describeWorkshop(r: WorkshopRecords): string {
  const n = itemNumbers(r.items);
  const place = new Map(r.locations.map((l) => [l.id, l.name]));
  const zone = new Map(r.zones.map((z) => [z.id, z.name]));
  const stock = r.locationStock
    .filter((s) => n.has(s.item_id) && (s.quantity_on_hand > 0 || s.min_stock_level > 0))
    .map((s) => `${n.get(s.item_id)}|${clean(place.get(s.location_id))}|${s.quantity_on_hand}|${s.min_stock_level || ''}`);
  const usual = r.items.filter((i) => i.owned_qty > 0 && (i.storage_location || i.zone_id)).map((i) => `${n.get(i.id)}|${clean(zone.get(i.zone_id ?? ''))}|${clean(i.storage_location)}`);
  const assets = r.assets
    .filter((a) => a.status !== 'disposed' && a.status !== 'retired')
    .slice(0, 300)
    .map((a) => `${clean(a.asset_tag)}|${clean(a.name)}|${clean(place.get(a.current_location_id ?? ''))}|${a.status}|${a.condition}|${a.next_inspection_date ?? ''}`);
  const open = r.purchases
    .filter((p) => p.purchase_status === 'ordered' || p.purchase_status === 'partially_received')
    .map((p) => `${n.get(p.item_id) ?? '?'}|${p.quantity - p.received_qty}|${p.purchase_date}`);
  const tasks = r.tasks.filter((t) => t.status !== 'completed').map((t) => `- ${clean(t.title)} (${t.priority}, ${t.status}${t.target_date ? `, due ${t.target_date}` : ''})`);
  const part = (title: string, rows: string[]) => (rows.length ? `\n\n${title}\n${rows.join('\n')}` : `\n\n${title}\nNothing recorded.`);
  return (
    describeItems(r) +
    part('STOCK BY PLACE\nItem number|Place|In stock|Minimum', stock) +
    part('WHERE OWNED ITEMS ARE KEPT IN THE VAN\nItem number|Zone|Spot', usual) +
    part('TAGGED ASSETS\nTag|Asset|Where|Status|Condition|Next inspection', assets) +
    part('STILL TO ARRIVE\nItem number|How many|Ordered on', open) +
    part('VAN FITOUT JOBS LEFT', tasks) +
    `\n\nVAN ZONES\n${r.zones.map((z) => `${clean(z.name)}: ${z.installation_status.replace('_', ' ')}`).join('\n')}`
  );
}
