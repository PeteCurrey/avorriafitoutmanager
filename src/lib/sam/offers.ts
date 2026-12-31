import type { Offer } from './contract';

/** The same page, whatever the "www", tracking or trailing slash. */
function page(url: string): { host: string; path: string } | null {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return { host: u.hostname.replace(/^www\./, ''), path: decodeURIComponent(u.pathname).replace(/\/+$/, '').toLowerCase() };
  } catch {
    return null;
  }
}

/** Drops offers with an impossible price or from a site the search never saw, so an invented shop can't get through. */
export function checkOffers(offers: Array<Omit<Offer, 'seen'>>, pages: string[]): Offer[] {
  const seen = pages.map(page).filter((p) => p !== null);
  const shops = new Set<string>();
  return offers.flatMap((o) => {
    const at = o.url ? page(o.url) : null;
    if (!at || !Number.isFinite(o.unit_price) || o.unit_price <= 0 || o.unit_price > 50_000) return [];
    if (!o.supplier.trim() || shops.has(at.host)) return [];
    if (!seen.some((s) => s.host === at.host)) return [];
    shops.add(at.host);
    return [
      {
        ...o,
        supplier: o.supplier.trim(),
        website: `https://${new URL(o.url!).hostname}`,
        unit_price: Math.round(o.unit_price * 100) / 100,
        seen: seen.some((s) => s.host === at.host && s.path === at.path),
      },
    ];
  }).slice(0, 3);
}
