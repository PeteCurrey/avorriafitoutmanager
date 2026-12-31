import { useState } from 'react';
import { Check, Copy, ExternalLink, FileText, Mail, RefreshCw, Trash2 } from 'lucide-react';
import type { FitoutData } from '../hooks/useFitoutData';
import type { Sam } from '../hooks/useSam';
import { todayIso } from '../lib/dates';
import { findSupplier, lineTotal, offerNote, orderText, orderTotal } from '../lib/sam/orders';
import type { Offer } from '../lib/sam/contract';
import { formatGBP, type FitoutItem, type FitoutOrder, type FitoutOrderLine } from '../types/fitout';
import { SamAvatar } from './SamAvatar';
import { OrdersNotReady } from './SamView';

type Guard = <T>(fn: () => Promise<T>, done?: string) => Promise<T | undefined>;

interface OrdersViewProps {
  data: FitoutData;
  sam: Sam;
  guard: Guard;
  onAskSam: () => void;
  onOpenPaperwork: () => void;
  onEditItem: (item: FitoutItem) => void;
}

/** Runs a save and leaves the reason for any failure to the message at the bottom of the screen. */
const quietly = (work: Promise<unknown>) => void work.catch(() => undefined);

export function OrdersView({ data, sam, guard, onAskSam, onOpenPaperwork, onEditItem }: OrdersViewProps) {
  const drafts = data.orders.filter((o) => o.status === 'draft');
  const placed = data.orders.filter((o) => o.status === 'placed');
  const due = (o: FitoutOrder) => data.purchases.filter((p) => p.order_id === o.id && (p.purchase_status === 'ordered' || p.purchase_status === 'partially_received'));
  const waiting = placed.filter((o) => due(o).length > 0);
  const finished = placed.filter((o) => due(o).length === 0);
  const draftLines = data.orderLines.filter((l) => drafts.some((o) => o.id === l.order_id));

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl av-heading">Orders</h1>
          <p className="text-xs text-[#5C5E5B] mt-0.5">Check a draft, place it with the supplier yourself, then mark it as placed.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={onOpenPaperwork} disabled={!data.ordersReady} className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 av-btn-secondary text-xs cursor-pointer disabled:opacity-50">
            <FileText className="w-3.5 h-3.5" /> Read an invoice
          </button>
          <button type="button" onClick={onAskSam} className="flex-1 sm:flex-none min-h-[42px] px-4 av-btn-primary text-xs cursor-pointer">
            New order with Sam
          </button>
        </div>
      </div>

      {!data.ordersReady && <OrdersNotReady />}

      {sam.build && (
        <div className="av-card p-4 flex items-center gap-3" role="status">
          <SamAvatar className="w-10 h-10 animate-pulse" />
          <div className="flex-1 min-w-0">
            <div className="text-sm">
              Sam is checking prices: {sam.build.done} of {sam.build.total}
            </div>
            <div className="h-1.5 bg-[#E8E8E5] rounded-full mt-2 overflow-hidden">
              <div className="h-full bg-[#89917A] transition-all" style={{ width: `${Math.max(4, (sam.build.done / sam.build.total) * 100)}%` }} />
            </div>
            <div className="text-xs text-[#5C5E5B] mt-1.5">It takes a minute or two for every few items. Keep this app open.</div>
          </div>
        </div>
      )}
      {sam.buildError && (
        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-800 flex justify-between gap-3">
          <span>{sam.buildError}</span>
          <button type="button" onClick={sam.dismissBuildError} className="underline shrink-0 cursor-pointer">
            Close
          </button>
        </div>
      )}

      {drafts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium">
            Drafts, {formatGBP(orderTotal(draftLines))} before delivery
          </h2>
          {drafts.map((o) => (
            <Draft key={o.id} order={o} data={data} sam={sam} guard={guard} onEditItem={onEditItem} />
          ))}
        </section>
      )}
      {drafts.length === 0 && !sam.build && data.ordersReady && (
        <div className="av-card p-8 text-center text-sm text-[#5C5E5B]">No drafts. Ask Sam for what you need, or build one from the Shopping List.</div>
      )}

      {waiting.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium">Placed, waiting to arrive</h2>
          {waiting.map((o) => (
            <Placed key={o.id} order={o} data={data} guard={guard} />
          ))}
        </section>
      )}

      {finished.length > 0 && (
        <details className="av-card p-4">
          <summary className="text-sm cursor-pointer">Finished orders ({finished.length})</summary>
          <ul className="mt-3 divide-y divide-[#161819]/[0.07] text-xs">
            {finished.map((o) => (
              <li key={o.id} className="py-2.5 flex justify-between gap-3">
                <span>
                  AV-{o.number}, {o.supplier_name || data.suppliers.find((s) => s.id === o.supplier_id)?.name}
                  {o.order_reference ? `, ref ${o.order_reference}` : ''}
                </span>
                <span className="tabular-nums shrink-0">{formatGBP(orderTotal(data.purchases.filter((p) => p.order_id === o.id && p.purchase_status !== 'cancelled')))}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function Draft({ order, data, sam, guard, onEditItem }: { order: FitoutOrder; data: FitoutData; sam: Sam; guard: Guard; onEditItem: (item: FitoutItem) => void }) {
  const [placing, setPlacing] = useState(false);
  const [reference, setReference] = useState('');
  const [date, setDate] = useState(todayIso());
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [removing, setRemoving] = useState(false);
  const lines = data.orderLines.filter((l) => l.order_id === order.id);
  const items = new Map(data.items.map((i) => [i.id, i]));
  const supplier = data.suppliers.find((s) => s.id === order.supplier_id);
  const name = supplier?.name ?? order.supplier_name;
  const website = supplier?.website ?? lines.flatMap((l) => l.offers).find((o) => o.supplier.toLowerCase() === name.toLowerCase())?.website ?? null;
  const email = /[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+/.exec(supplier?.contact_info ?? '')?.[0];
  const words = orderText(order.number, lines.map((l) => ({ name: l.product_name ?? items.get(l.item_id)?.name ?? 'Item', sku: l.sku, quantity: l.quantity })), supplier?.account_reference ?? null);
  const unpriced = lines.filter((l) => l.unit_price === null).length;
  const guessed = lines.filter((l) => l.price_source !== 'web' && l.price_source !== 'owner' && l.unit_price !== null).length;

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    await guard(work, done).catch(() => undefined);
    setBusy(false);
  };

  return (
    <article className="av-card overflow-hidden" aria-label={`Draft order ${name || 'without a supplier'}`}>
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#161819]/[0.07] bg-[#F0F0ED]/60">
        <div className="min-w-0">
          <div className="text-sm font-medium">{name || 'Supplier to choose'}</div>
          <div className="text-xs text-[#5C5E5B]">
            AV-{order.number}, {lines.length} {lines.length === 1 ? 'line' : 'lines'}
            {website && (
              <a href={website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 ml-2 underline">
                Open the shop <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
        <div className="text-base tabular-nums font-medium">{formatGBP(orderTotal(lines))}</div>
      </header>

      <ul className="divide-y divide-[#161819]/[0.07]">
        {lines.map((l) => (
          <Line key={`${l.id}-${l.checked_at}`} line={l} item={items.get(l.item_id)} supplierName={name} data={data} sam={sam} guard={guard} onEditItem={onEditItem} />
        ))}
      </ul>

      <footer className="p-4 border-t border-[#161819]/[0.07] space-y-3">
        {(unpriced > 0 || guessed > 0) && (
          <p className="text-xs text-amber-900">
            {unpriced > 0 && `${unpriced} ${unpriced === 1 ? 'line has' : 'lines have'} no price. `}
            {guessed > 0 && `${guessed} ${guessed === 1 ? 'price is' : 'prices are'} your own earlier figure, not checked today.`}
          </p>
        )}
        {placing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(() => data.placeOrder(order.id, reference, date, website), 'Order marked as placed');
            }}
            className="flex flex-wrap items-end gap-3"
          >
            <label className="text-xs text-[#5C5E5B] flex-1 min-w-[10rem]">
              Their order number, if you have it
              <input value={reference} maxLength={120} onChange={(e) => setReference(e.target.value)} className="block mt-1 w-full min-h-[42px] av-input px-3 text-base sm:text-sm" />
            </label>
            <label className="text-xs text-[#5C5E5B]">
              Placed on
              <input type="date" required value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} className="block mt-1 min-h-[42px] av-input px-3 text-base sm:text-sm" />
            </label>
            <button type="submit" disabled={busy} className="min-h-[42px] px-5 av-btn-primary text-xs cursor-pointer">
              {busy ? 'Saving…' : 'I’ve placed it'}
            </button>
            <button type="button" onClick={() => setPlacing(false)} className="min-h-[42px] px-4 av-btn-secondary text-xs cursor-pointer">
              Back
            </button>
          </form>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!name || unpriced > 0} onClick={() => setPlacing(true)} className="inline-flex items-center gap-1.5 min-h-[42px] px-5 av-btn-primary text-xs cursor-pointer">
              <Check className="w-3.5 h-3.5" /> Mark as placed
            </button>
            <button
              type="button"
              onClick={() =>
                void navigator.clipboard.writeText(words).then(
                  () => {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 2500);
                  },
                  () => quietly(guard(() => Promise.reject(new Error('Your browser wouldn’t copy that. Use Email instead.'))))
                )
              }
              className="inline-flex items-center gap-1.5 min-h-[42px] px-4 av-btn-secondary text-xs cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> {copied ? 'Copied' : 'Copy order'}
            </button>
            <a href={`mailto:${email ?? ''}?subject=${encodeURIComponent(`Order AV-${order.number} from Avorria Performance`)}&body=${encodeURIComponent(words)}`} className="inline-flex items-center gap-1.5 min-h-[42px] px-4 av-btn-secondary text-xs">
              <Mail className="w-3.5 h-3.5" /> Email
            </a>
            <button
              type="button"
              disabled={busy}
              onClick={() => (removing ? void run(() => data.deleteDraft(order.id), 'Draft deleted') : setRemoving(true))}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-full text-xs text-rose-700 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> {removing ? 'Yes, delete it' : 'Delete'}
            </button>
          </div>
        )}
      </footer>
    </article>
  );
}

const SOURCE: Record<FitoutOrderLine['price_source'], string> = { web: 'Seen online', last_paid: 'Last paid', estimate: 'Estimate', owner: 'Your price' };

function Line({ line, item, supplierName, data, sam, guard, onEditItem }: { line: FitoutOrderLine; item: FitoutItem | undefined; supplierName: string; data: FitoutData; sam: Sam; guard: Guard; onEditItem: (item: FitoutItem) => void }) {
  const [quantity, setQuantity] = useState(String(line.quantity));
  const [price, setPrice] = useState(line.unit_price === null ? '' : Number(line.unit_price).toFixed(2));
  const [open, setOpen] = useState(false);

  const saveQuantity = () => {
    const next = Math.round(Number(quantity));
    if (!(next >= 1 && next <= 9999)) return setQuantity(String(line.quantity));
    if (next !== line.quantity) quietly(guard(() => data.updateOrderLine(line.id, { quantity: next })));
  };
  const savePrice = () => {
    const next = price.trim() === '' ? NaN : Math.round(Number(price.replace('£', '')) * 100) / 100;
    if (!(next >= 0 && next <= 99_999)) return setPrice(line.unit_price === null ? '' : Number(line.unit_price).toFixed(2));
    setPrice(next.toFixed(2));
    if (next !== Number(line.unit_price ?? NaN)) quietly(guard(() => data.updateOrderLine(line.id, { unit_price: next, price_source: 'owner' })));
  };
  const take = (o: Offer) => {
    const own = findSupplier(data.suppliers, o.supplier, o.website);
    quietly(
      guard(
        () => data.moveOrderLine(line.id, { id: own?.id ?? null, name: own?.name ?? o.supplier }, { product_name: o.product, sku: o.sku ?? line.sku, unit_price: o.unit_price, price_source: 'web', url: o.url, note: offerNote(o) }),
        'Line updated'
      )
    );
  };

  return (
    <li className="p-4 space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-start gap-3">
        <div className="flex-1 min-w-0">
          <button type="button" onClick={() => item && onEditItem(item)} className="text-sm text-left hover:underline break-words cursor-pointer">
            {item?.name ?? 'Item'}
          </button>
          <div className="text-xs text-[#5C5E5B] mt-0.5 break-words">
            {line.product_name && line.product_name !== item?.name && `${line.product_name}. `}
            {line.sku && `Part ${line.sku}. `}
            {line.url && (
              <a href={line.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
                Product page <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          {line.note && <div className="text-xs text-amber-900 mt-1 break-words">{line.note}</div>}
        </div>
        <div className="flex items-end gap-2">
          <label className="text-[11px] text-[#5C5E5B]">
            How many
            <input type="number" inputMode="numeric" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} onBlur={saveQuantity} className="block mt-1 w-20 min-h-[40px] av-input px-2 text-center text-base sm:text-sm tabular-nums" />
          </label>
          <label className="text-[11px] text-[#5C5E5B]">
            {line.unit_price === null ? 'Price each' : SOURCE[line.price_source]}
            <input inputMode="decimal" value={price} placeholder="£" aria-label="Price each" onChange={(e) => setPrice(e.target.value)} onBlur={savePrice} className="block mt-1 w-24 min-h-[40px] av-input px-2 text-right text-base sm:text-sm tabular-nums" />
          </label>
          <div className="w-20 pb-2.5 text-right text-sm tabular-nums">{formatGBP(lineTotal(line))}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="underline min-h-[32px] cursor-pointer">
          {line.offers.length > 1 ? `Compare ${line.offers.length} shops` : 'Change supplier'}
        </button>
        <button type="button" disabled={sam.checking !== null || Boolean(sam.build)} onClick={() => void sam.recheck(line.id)} className="inline-flex items-center gap-1 underline min-h-[32px] cursor-pointer disabled:opacity-50">
          <RefreshCw className={`w-3 h-3 ${sam.checking === line.id ? 'animate-spin' : ''}`} /> {sam.checking === line.id ? 'Checking…' : 'Check price again'}
        </button>
        <button type="button" onClick={() => quietly(guard(() => data.deleteOrderLine(line), 'Taken off'))} className="underline text-rose-700 min-h-[32px] cursor-pointer">
          Take off
        </button>
      </div>

      {open && (
        <div className="av-card-muted p-3 space-y-2 text-xs">
          {line.offers.map((o) => (
            <div key={o.url} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <a href={o.url ?? undefined} target="_blank" rel="noreferrer" className="underline">
                  {o.supplier}
                </a>{' '}
                <span className="tabular-nums">{formatGBP(o.unit_price)}</span>
                <span className="text-[#5C5E5B]">
                  {o.stock === 'in_stock' ? ', in stock' : o.stock === 'low' ? ', low stock' : o.stock === 'out' ? ', out of stock' : ''}
                  {o.same_product ? '' : ', a similar product'}
                </span>
              </div>
              {o.url === line.url && Number(line.unit_price) === o.unit_price ? (
                <span className="shrink-0 text-[#5C5E5B]">Chosen</span>
              ) : (
                <button type="button" onClick={() => take(o)} className="shrink-0 min-h-[36px] px-4 av-btn-secondary cursor-pointer">
                  Use this
                </button>
              )}
            </div>
          ))}
          <label className="block text-[#5C5E5B]">
            Move to one of your suppliers
            <select
              value=""
              onChange={(e) => {
                const s = data.suppliers.find((x) => x.id === e.target.value);
                // The old shop's price and page don't belong to the new one.
                if (s) quietly(guard(() => data.moveOrderLine(line.id, { id: s.id, name: s.name }, { url: null, note: 'Check the price with this supplier.', price_source: 'estimate' }), `Moved to ${s.name}`));
              }}
              className="block mt-1 w-full sm:w-72 min-h-[40px] av-input px-2 text-base sm:text-xs"
            >
              <option value="">Choose…</option>
              {data.suppliers
                .filter((s) => s.name !== supplierName)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </select>
          </label>
          {line.checked_at && <p className="text-[#5C5E5B]">Prices include VAT and were seen on {new Date(line.checked_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}. The shop’s basket has the final say.</p>}
        </div>
      )}
    </li>
  );
}

function Placed({ order, data, guard }: { order: FitoutOrder; data: FitoutData; guard: Guard }) {
  const [place, setPlace] = useState('');
  const [arriving, setArriving] = useState(false);
  const [busy, setBusy] = useState(false);
  const purchases = data.purchases.filter((p) => p.order_id === order.id && p.purchase_status !== 'cancelled');
  const name = data.suppliers.find((s) => s.id === order.supplier_id)?.name ?? order.supplier_name;
  return (
    <article className="av-card p-4 space-y-3">
      <div className="flex justify-between gap-3">
        <div>
          <div className="text-sm font-medium">{name}</div>
          <div className="text-xs text-[#5C5E5B]">
            AV-{order.number}
            {order.placed_date && `, placed ${new Date(`${order.placed_date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`}
            {order.order_reference && `, ref ${order.order_reference}`}
          </div>
        </div>
        <div className="text-sm tabular-nums">{formatGBP(orderTotal(purchases))}</div>
      </div>
      <ul className="text-xs space-y-1">
        {purchases.map((p) => (
          <li key={p.id} className="flex justify-between gap-3">
            <span>{data.items.find((i) => i.id === p.item_id)?.name}</span>
            <span className="tabular-nums shrink-0">
              {p.received_qty} of {p.quantity} here
            </span>
          </li>
        ))}
      </ul>
      {arriving ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setBusy(true);
            void guard(() => data.receiveOrder(order.id, place || null), 'Delivery recorded')
              .catch(() => undefined)
              .finally(() => setBusy(false));
          }}
          className="flex flex-wrap items-end gap-2"
        >
          <label className="text-xs text-[#5C5E5B] flex-1 min-w-[12rem]">
            Put it all in
            <select value={place} onChange={(e) => setPlace(e.target.value)} className="block mt-1 w-full min-h-[42px] av-input px-2 text-base sm:text-xs">
              <option value="">Decide later</option>
              {data.locations
                .filter((l) => l.status === 'active')
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
            </select>
          </label>
          <button type="submit" disabled={busy} className="min-h-[42px] px-5 av-btn-primary text-xs cursor-pointer">
            {busy ? 'Saving…' : 'Book it in'}
          </button>
          <button type="button" onClick={() => setArriving(false)} className="min-h-[42px] px-4 av-btn-secondary text-xs cursor-pointer">
            Back
          </button>
        </form>
      ) : (
        <div>
          <button type="button" onClick={() => setArriving(true)} className="min-h-[42px] px-5 av-btn-primary text-xs cursor-pointer">
            It’s all arrived
          </button>
          <p className="text-xs text-[#5C5E5B] mt-2">If only part of it came, book that in from the Shopping List.</p>
        </div>
      )}
    </article>
  );
}
