import type { FitoutItem, FitoutSupplier, PriceSource } from '../../types/fitout';
import type { Offer, PriceResult } from './contract';
import { knownPrice } from './workshop';

export interface Wanted {
  item: FitoutItem;
  quantity: number;
}

export interface DraftLine {
  item_id: string;
  product_name: string | null;
  sku: string | null;
  quantity: number;
  unit_price: number | null;
  price_source: PriceSource;
  url: string | null;
  note: string | null;
  offers: Offer[];
  checked_at: string | null;
}

export interface Draft {
  supplier_id: string | null;
  supplier_name: string;
  lines: DraftLine[];
}

/** What one more parcel is taken to cost, so a £1 saving doesn't mean another delivery charge. */
const EXTRA_PARCEL = 5;

const host = (url: string | null | undefined): string | null => {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, '') : null;
  } catch {
    return null;
  }
};

/** Our own record of a shop, matched on its website or its name. */
export function findSupplier(suppliers: FitoutSupplier[], name: string, website: string | null): FitoutSupplier | undefined {
  const site = host(website);
  return suppliers.find((s) => s.name.trim().toLowerCase() === name.trim().toLowerCase()) ?? (site ? suppliers.find((s) => host(s.website) === site) : undefined);
}

const shopOf = (o: Offer) => host(o.website) ?? o.supplier.toLowerCase();

/** Chooses one offer for each item so the whole basket is cheapest, counting a delivery charge for every shop used. */
export function chooseOffers(wanted: Array<{ quantity: number; offers: Offer[] }>): Array<Offer | null> {
  const usable = wanted.map((w) => {
    const inStock = w.offers.filter((o) => o.stock !== 'out');
    const same = inStock.filter((o) => o.same_product);
    return same.length ? same : inStock.length ? inStock : w.offers;
  });
  const cost = (at: number, o: Offer) => o.unit_price * wanted[at].quantity;
  const chosen = usable.map((offers, at) => offers.reduce<Offer | null>((best, o) => (!best || cost(at, o) < cost(at, best) ? o : best), null));
  const total = (list: Array<Offer | null>) => {
    const shops = new Set(list.flatMap((o) => (o ? [shopOf(o)] : [])));
    return list.reduce((sum, o, at) => sum + (o ? cost(at, o) : 0), 0) + shops.size * EXTRA_PARCEL;
  };
  // Tries emptying each shop into the others, and keeps the change whenever the total falls.
  for (let improved = true; improved; ) {
    improved = false;
    for (const shop of new Set(chosen.flatMap((o) => (o ? [shopOf(o)] : [])))) {
      const others = new Set(chosen.flatMap((o) => (o && shopOf(o) !== shop ? [shopOf(o)] : [])));
      const next = chosen.map((o, at) => {
        if (!o || shopOf(o) !== shop) return o;
        const moves = usable[at].filter((x) => others.has(shopOf(x)));
        return moves.length ? moves.reduce((a, b) => (cost(at, b) < cost(at, a) ? b : a)) : o;
      });
      if (total(next) < total(chosen) - 0.005) {
        next.forEach((o, at) => (chosen[at] = o));
        improved = true;
      }
    }
  }
  return chosen;
}

const joinNotes = (...notes: Array<string | false | null | undefined>) => notes.filter(Boolean).join(' ') || null;

export function offerNote(o: Offer): string | null {
  return joinNotes(
    !o.same_product && 'Not the exact one on your list.',
    o.stock === 'out' && 'Out of stock when checked.',
    o.stock === 'low' && 'Low stock when checked.',
    !o.seen && 'Sam couldn’t confirm this page, so check it first.',
    o.note
  );
}

/** A price a long way from what we expected is often the wrong product, or a single part of it. */
function oddPrice(o: Offer, expected: number | null): string | false {
  if (!expected || (o.unit_price >= expected * 0.4 && o.unit_price <= expected * 2.5)) return false;
  return `You expected about £${expected.toFixed(2)}, so check it’s the right thing.`;
}

/** Sorts priced items into one draft for each supplier. Items nobody was found for go under their usual supplier. */
export function buildDrafts(wanted: Wanted[], found: Map<string, PriceResult['items'][number]>, suppliers: FitoutSupplier[], now: string): Draft[] {
  const offers = wanted.map((w) => ({ quantity: w.quantity, offers: found.get(w.item.id)?.offers ?? [] }));
  const chosen = chooseOffers(offers);
  const drafts = new Map<string, Draft>();
  wanted.forEach((w, at) => {
    const offer = chosen[at];
    const own = offer ? findSupplier(suppliers, offer.supplier, offer.website) : suppliers.find((s) => s.id === w.item.supplier_id);
    const name = own?.name ?? offer?.supplier ?? '';
    const key = own?.id ?? name.toLowerCase();
    const draft = drafts.get(key) ?? { supplier_id: own?.id ?? null, supplier_name: name, lines: [] };
    drafts.set(key, draft);
    const checked = found.get(w.item.id);
    draft.lines.push({
      item_id: w.item.id,
      product_name: offer?.product ?? null,
      sku: offer?.sku ?? w.item.model_sku,
      quantity: w.quantity,
      unit_price: offer?.unit_price ?? knownPrice(w.item),
      price_source: offer ? 'web' : w.item.actual_unit_price !== null ? 'last_paid' : 'estimate',
      url: offer?.url ?? w.item.supplier_url,
      note: joinNotes(offer && oddPrice(offer, knownPrice(w.item)), offer ? offerNote(offer) : checked ? 'Sam found no price for this.' : 'The price check didn’t finish for this.', checked?.note),
      offers: offers[at].offers,
      checked_at: checked ? now : null,
    });
  });
  return [...drafts.values()].sort((a, b) => Number(!a.supplier_name) - Number(!b.supplier_name) || a.supplier_name.localeCompare(b.supplier_name));
}

export const lineTotal = (l: { quantity: number; unit_price: number | null }) => Math.round(l.quantity * Number(l.unit_price ?? 0) * 100) / 100;
export const orderTotal = (lines: Array<{ quantity: number; unit_price: number | null }>) => lines.reduce((sum, l) => sum + lineTotal(l), 0);

/** The order in words, ready to paste into an email or read down the phone. */
export function orderText(number: number, lines: Array<{ name: string; sku: string | null; quantity: number }>, account: string | null): string {
  return [
    'Hello,',
    '',
    'Please could we order the following:',
    '',
    ...lines.map((l) => `${l.quantity} x ${l.name}${l.sku ? ` (${l.sku})` : ''}`),
    '',
    ...(account ? [`Our account: ${account}`] : []),
    `Our order number: AV-${number}`,
    '',
    'Please confirm the price, delivery cost and delivery date before you send it.',
    '',
    'Thank you,',
    'Avorria Performance',
  ].join('\n');
}
