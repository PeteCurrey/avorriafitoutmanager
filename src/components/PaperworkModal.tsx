import { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import type { FitoutData } from '../hooks/useFitoutData';
import { todayIso } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { readPaperwork } from '../lib/sam/api';
import type { Paperwork } from '../lib/sam/contract';
import { findSupplier } from '../lib/sam/orders';
import { shrinkPhoto, toBase64, totalProblem, withVat } from '../lib/sam/paperwork';
import { describeItems } from '../lib/sam/workshop';
import { formatGBP } from '../types/fitout';
import { SamAvatar } from './SamAvatar';

const LARGEST = 8 * 1024 * 1024;
const NEW = 'new';
const SKIP = 'skip';

interface Row {
  description: string;
  sku: string | null;
  quantity: number;
  unit_price: number | null;
  category_id: string;
  is_consumable: boolean;
  /** An item's id, "new" or "skip". */
  match: string;
}

interface Checked {
  paper: Paperwork;
  rows: Row[];
}

export function PaperworkModal({ data, isOnline, onClose, onDone }: { data: FitoutData; isOnline: boolean; onClose: () => void; onDone: (message: string) => void }) {
  const [pasted, setPasted] = useState('');
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [supplier, setSupplier] = useState('');
  const [reference, setReference] = useState('');
  const [date, setDate] = useState(todayIso());
  const [arrived, setArrived] = useState(false);
  const [addVat, setAddVat] = useState(false);
  const [place, setPlace] = useState('');
  const [again, setAgain] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const read = async (chosen: File | null) => {
    setError(null);
    setReading(true);
    const items = data.items;
    try {
      let type = 'text/plain';
      let base64: string | undefined;
      if (chosen) {
        let blob: Blob = chosen;
        if (chosen.type !== 'application/pdf') {
          const photo = await shrinkPhoto(chosen);
          if (!photo) throw new Error('That photo couldn’t be opened. Try a JPEG, PNG or PDF.');
          blob = photo;
        }
        if (blob.size > LARGEST) throw new Error('That file is too big. Keep it under 8 MB.');
        type = blob.type;
        base64 = await toBase64(blob);
      }
      const paper = await readPaperwork({ type, items: describeItems(data), text: chosen ? undefined : pasted }, base64);
      if (!open.current) return;
      if (paper.lines.length === 0) throw new Error(paper.note || 'Sam couldn’t find anything bought on that. Try a clearer photo.');
      const other = data.categories.find((c) => c.code === '12') ?? data.categories[0];
      setChecked({
        paper,
        rows: paper.lines.map((l) => ({
          description: l.description,
          sku: l.sku,
          quantity: Math.max(1, Math.round(l.quantity) || 1),
          unit_price: l.unit_price,
          category_id: (data.categories.find((c) => c.code === l.category_code) ?? other).id,
          is_consumable: l.is_consumable,
          match: (l.n !== null && items[l.n - 1]?.id) || NEW,
        })),
      });
      setSupplier(findSupplier(data.suppliers, paper.supplier, null)?.name ?? paper.supplier);
      setReference(paper.reference ?? '');
      setDate(paper.date && /^\d{4}-\d{2}-\d{2}$/.test(paper.date) && paper.date <= todayIso() ? paper.date : todayIso());
      setArrived(paper.arrived);
      setAddVat(paper.prices_include_vat === false);
    } catch (err) {
      if (open.current) setError(errorMessage(err));
    } finally {
      if (open.current) setReading(false);
      if (file.current) file.current.value = '';
    }
  };

  const change = (at: number, patch: Partial<Row>) => setChecked((c) => c && { ...c, rows: c.rows.map((r, i) => (i === at ? { ...r, ...patch } : r)) });
  const kept = checked?.rows.filter((r) => r.match !== SKIP) ?? [];
  const known = findSupplier(data.suppliers, supplier, null);
  const before = reference.trim()
    ? data.purchases.filter((p) => p.order_reference?.toLowerCase() === reference.trim().toLowerCase() && p.purchase_status === 'received' && (!known || p.supplier_id === known.id))
    : [];
  const wrongTotal = checked && totalProblem(checked.paper, checked.rows, addVat);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const { matched, added } = await data.recordPaperwork({
        supplier_id: known?.id ?? null,
        supplier_name: supplier.trim(),
        reference: reference.trim(),
        date,
        arrived,
        location_id: arrived ? place || null : null,
        lines: kept.map((r) => ({
          item_id: r.match === NEW ? null : r.match,
          name: r.description,
          sku: r.sku,
          category_id: r.category_id,
          is_consumable: r.is_consumable,
          quantity: r.quantity,
          unit_price: r.unit_price === null ? null : withVat(r.unit_price, addVat),
        })),
      });
      onDone(arrived ? 'Booked in' : matched && !added ? 'Order updated' : 'Added as on order');
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label="Read an invoice or receipt">
      <div className="fixed inset-0 bg-black/35" onClick={checked || reading ? undefined : onClose} />
      <div className="relative z-10 w-full sm:max-w-3xl bg-[#F8F8F6] border border-[#DEDEDA] rounded-t-2xl sm:rounded-2xl max-h-[92dvh] flex flex-col overflow-hidden shadow-xl pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#161819]/[0.07] shrink-0">
          <h2 className="text-sm font-medium">{checked ? 'Check what Sam read' : 'Read an invoice or receipt'}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="w-10 h-10 rounded-full bg-[#F0F0ED] flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {error && <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-800">{error}</p>}

          {reading ? (
            <div className="flex items-center gap-3 py-8 justify-center text-sm" role="status">
              <SamAvatar className="w-10 h-10 animate-pulse" /> Sam is reading it. This can take a minute.
            </div>
          ) : !checked ? (
            <>
              <input ref={file} type="file" accept="image/*,application/pdf" className="hidden" aria-label="Photo or PDF" onChange={(e) => e.target.files?.[0] && void read(e.target.files[0])} />
              <button type="button" disabled={!isOnline} onClick={() => file.current?.click()} className="w-full min-h-[56px] av-btn-primary text-sm inline-flex items-center justify-center gap-2 cursor-pointer">
                <Camera className="w-4 h-4" /> Take a photo or choose a file
              </button>
              <p className="text-xs text-[#5C5E5B]">Works with invoices, receipts, delivery notes and order emails. The file is sent to OpenAI to be read, and isn’t kept in this app. You check everything before it’s saved.</p>
              <label className="block text-xs text-[#5C5E5B]">
                Or paste the words from an email
                <textarea value={pasted} onChange={(e) => setPasted(e.target.value)} rows={5} maxLength={40000} className="block mt-1 w-full av-input p-3 text-base sm:text-sm" />
              </label>
              {pasted.trim() && (
                <button type="button" disabled={!isOnline} onClick={() => void read(null)} className="min-h-[44px] px-5 av-btn-secondary text-xs cursor-pointer">
                  Read this
                </button>
              )}
            </>
          ) : (
            <>
              {checked.paper.note && <p className="text-xs text-amber-900">{checked.paper.note}</p>}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-[#5C5E5B]">
                <label className="col-span-2">
                  Supplier
                  <input list="paper-suppliers" value={supplier} maxLength={200} onChange={(e) => setSupplier(e.target.value)} className="block mt-1 w-full min-h-[42px] av-input px-3 text-base sm:text-sm" />
                  <datalist id="paper-suppliers">
                    {data.suppliers.map((s) => (
                      <option key={s.id} value={s.name} />
                    ))}
                  </datalist>
                  {supplier.trim() && !known && <span className="block mt-1">New. It’ll be added to your suppliers.</span>}
                </label>
                <label>
                  Reference
                  <input value={reference} maxLength={120} onChange={(e) => { setReference(e.target.value); setAgain(false); }} className="block mt-1 w-full min-h-[42px] av-input px-3 text-base sm:text-sm" />
                </label>
                <label>
                  Date
                  <input type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value || todayIso())} className="block mt-1 w-full min-h-[42px] av-input px-2 text-base sm:text-sm" />
                </label>
              </div>

              <div className="space-y-2 text-sm">
                <label className="flex items-center gap-3 min-h-[36px] cursor-pointer">
                  <input type="checkbox" checked={arrived} onChange={(e) => setArrived(e.target.checked)} className="w-5 h-5 accent-[#161819]" /> It’s here. Add it to what we own.
                </label>
                <label className="flex items-center gap-3 min-h-[36px] cursor-pointer">
                  <input type="checkbox" checked={addVat} onChange={(e) => setAddVat(e.target.checked)} className="w-5 h-5 accent-[#161819]" /> These prices don’t include VAT. Add 20%.
                </label>
                {arrived && (
                  <label className="block text-xs text-[#5C5E5B]">
                    Put it in
                    <select value={place} onChange={(e) => setPlace(e.target.value)} className="block mt-1 w-full sm:w-72 min-h-[42px] av-input px-2 text-base sm:text-sm">
                      <option value="">Decide later</option>
                      {data.locations.filter((l) => l.status === 'active').map((l) => (
                        <option key={l.id} value={l.id}>{l.name}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <ul className="space-y-3">
                {checked.rows.map((r, at) => {
                  const item = data.items.find((i) => i.id === r.match);
                  return (
                    <li key={at} className={`av-card-muted p-3 space-y-2 ${r.match === SKIP ? 'opacity-60' : ''}`}>
                      <div className="text-xs break-words">
                        On the paper: <strong className="font-medium">{r.description}</strong>
                        {r.sku && ` (${r.sku})`}
                      </div>
                      <div className="flex flex-wrap items-end gap-2">
                        <label className="text-[11px] text-[#5C5E5B] flex-1 min-w-[13rem]">
                          Save as
                          <select value={r.match} onChange={(e) => change(at, { match: e.target.value })} className="block mt-1 w-full min-h-[42px] av-input px-2 text-base sm:text-xs">
                            <option value={NEW}>A new item on the list</option>
                            <option value={SKIP}>Leave it out</option>
                            <optgroup label="Already on your list">
                              {[...data.items].sort((a, b) => a.name.localeCompare(b.name)).map((i) => (
                                <option key={i.id} value={i.id}>
                                  {i.name}
                                  {i.model_sku ? ` (${i.model_sku})` : ''}
                                </option>
                              ))}
                            </optgroup>
                          </select>
                        </label>
                        <label className="text-[11px] text-[#5C5E5B]">
                          How many
                          <input type="number" inputMode="numeric" min={1} value={r.quantity} onChange={(e) => change(at, { quantity: Math.min(9999, Math.max(1, Math.round(Number(e.target.value)) || 1)) })} className="block mt-1 w-20 min-h-[42px] av-input px-2 text-center text-base sm:text-sm" />
                        </label>
                        <label className="text-[11px] text-[#5C5E5B]">
                          Each, as printed
                          <input type="number" inputMode="decimal" step="0.01" min={0} value={r.unit_price ?? ''} onChange={(e) => change(at, { unit_price: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) })} className="block mt-1 w-28 min-h-[42px] av-input px-2 text-right text-base sm:text-sm" />
                        </label>
                      </div>
                      <div className="text-[11px] text-[#5C5E5B]">
                        {r.match !== SKIP && r.unit_price !== null && `${formatGBP(withVat(r.unit_price, addVat) * r.quantity)} with VAT. `}
                        {r.unit_price === null && r.match !== SKIP && 'No price on the paper, so your last or estimated price is used. '}
                        {item && item.ordered_qty > 0 && `${item.ordered_qty} on order now. `}
                        {r.match === NEW && (
                          <label className="block mt-1">
                            Category
                            <select value={r.category_id} onChange={(e) => change(at, { category_id: e.target.value })} className="ml-2 min-h-[36px] av-input px-2 text-base sm:text-xs max-w-full">
                              {data.categories.map((c) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                              ))}
                            </select>
                          </label>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {wrongTotal && <p role="alert" className="text-xs text-rose-700">{wrongTotal}</p>}
              {(checked.paper.delivery_cost || checked.paper.discount) ? (
                <p className="text-xs text-[#5C5E5B]">
                  {checked.paper.delivery_cost ? `Delivery of ${formatGBP(checked.paper.delivery_cost)} ` : ''}
                  {checked.paper.delivery_cost && checked.paper.discount ? 'and ' : ''}
                  {checked.paper.discount ? `a discount of ${formatGBP(Math.abs(checked.paper.discount))} ` : ''}
                  isn’t recorded against any item.
                </p>
              ) : null}
              {before.length > 0 && (
                <label className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-900 cursor-pointer">
                  <input type="checkbox" checked={again} onChange={(e) => setAgain(e.target.checked)} className="w-5 h-5 shrink-0 accent-[#161819]" />
                  You’ve already booked in something with this reference. Tick to record it anyway.
                </label>
              )}
            </>
          )}
        </div>

        {checked && (
          <div className="flex gap-3 px-5 py-3.5 border-t border-[#161819]/[0.07] bg-[#F0F0ED] shrink-0">
            <button type="button" onClick={() => { setChecked(null); setError(null); }} disabled={saving} className="min-h-[44px] px-5 av-btn-secondary text-xs cursor-pointer">
              Start again
            </button>
            <button type="button" onClick={() => void save()} disabled={saving || !isOnline || kept.length === 0 || !supplier.trim() || (before.length > 0 && !again)} className="flex-1 sm:flex-none min-h-[44px] px-6 av-btn-primary text-xs cursor-pointer">
              {saving ? 'Saving…' : arrived ? `Book in ${kept.length} ${kept.length === 1 ? 'line' : 'lines'}` : `Save ${kept.length} as on order`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
