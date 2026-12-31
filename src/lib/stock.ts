import type { FitoutAsset, FitoutItem, FitoutLocationStock } from '../types/fitout';

export function isAssetActive(a: Pick<FitoutAsset, 'status'>): boolean {
  return a.status !== 'lost' && a.status !== 'retired' && a.status !== 'disposed';
}

/** Units of each planning item already accounted for: stock at any location plus linked, active assets. */
export function countPlaced(
  locationStock: Array<Pick<FitoutLocationStock, 'item_id' | 'quantity_on_hand'>>,
  assets: Array<Pick<FitoutAsset, 'item_id' | 'status'>>
): Map<string, number> {
  const placed = new Map<string, number>();
  locationStock.forEach((s) => placed.set(s.item_id, (placed.get(s.item_id) ?? 0) + s.quantity_on_hand));
  assets.forEach((a) => {
    if (a.item_id && isAssetActive(a)) placed.set(a.item_id, (placed.get(a.item_id) ?? 0) + 1);
  });
  return placed;
}

export interface UnplacedItem {
  item: FitoutItem;
  quantity: number;
}

/** Items you own that aren't recorded at any location yet. */
export function findUnplaced(
  items: FitoutItem[],
  locationStock: FitoutLocationStock[],
  assets: FitoutAsset[]
): UnplacedItem[] {
  const placed = countPlaced(locationStock, assets);
  return items
    .map((item) => ({ item, quantity: item.owned_qty - (placed.get(item.id) ?? 0) }))
    .filter((u) => u.quantity > 0)
    .sort((a, b) => a.item.name.localeCompare(b.item.name));
}
