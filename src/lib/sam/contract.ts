/** What the app and its server send each other. Items are numbered, because their real ids are long and cost more to send. */

export interface Turn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AskRequest {
  messages: Turn[];
  /** The workshop's records, written out by `describeWorkshop`. */
  workshop: string;
}

export interface NewItem {
  name: string;
  manufacturer: string | null;
  sku: string | null;
  category_code: string;
  estimated_price: number | null;
  is_consumable: boolean;
}

export interface Pick {
  /** The item's number, or null for something that isn't on the list yet. */
  n: number | null;
  new_item: NewItem | null;
  quantity: number;
  why: string;
}

export interface AskResult {
  answer: string;
  picks: Pick[];
}

export interface PriceItem {
  n: number;
  name: string;
  description: string | null;
  manufacturer: string | null;
  sku: string | null;
  quantity: number;
  estimated_price: number | null;
}

export interface PriceRequest {
  items: PriceItem[];
  suppliers: Array<{ name: string; website: string | null; notes: string | null }>;
}

export interface Offer {
  supplier: string;
  website: string | null;
  product: string;
  sku: string | null;
  url: string | null;
  /** For one of what we need, including VAT. */
  unit_price: number;
  stock: 'in_stock' | 'low' | 'out' | 'unknown';
  same_product: boolean;
  note: string | null;
  /** True when Sam opened or was shown that very page, not only the shop's site. */
  seen: boolean;
}

export interface PriceResult {
  items: Array<{ n: number; offers: Offer[]; note: string | null }>;
}

export interface PaperLine {
  description: string;
  sku: string | null;
  quantity: number;
  /** As printed, for one. */
  unit_price: number | null;
  n: number | null;
  category_code: string;
  is_consumable: boolean;
}

export interface Paperwork {
  kind: 'order_confirmation' | 'invoice' | 'receipt' | 'delivery_note' | 'other';
  supplier: string;
  reference: string | null;
  date: string | null;
  /** Whether the printed prices already have VAT in them. Null when it doesn't say. */
  prices_include_vat: boolean | null;
  delivery_cost: number | null;
  discount: number | null;
  total: number | null;
  arrived: boolean;
  lines: PaperLine[];
  note: string | null;
}

export type Reply<T> = { ok: true; result: T } | { ok: false; error: string };
