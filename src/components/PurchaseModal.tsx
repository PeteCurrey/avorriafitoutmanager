import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { errorMessage } from '../lib/errors';
import {
  calcOutstanding,
  formatGBP,
  type FitoutItem,
  type FitoutLocation,
  type FitoutSupplier,
} from '../types/fitout';

interface PurchaseModalProps {
  open: boolean;
  items: FitoutItem[];
  suppliers: FitoutSupplier[];
  locations: FitoutLocation[];
  preselectedItemId?: string | null;
  isOnline: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    item_id: string;
    supplier_id?: string | null;
    quantity: number;
    received_qty?: number;
    unit_price: number;
    purchase_status: 'ordered' | 'partially_received' | 'received';
    order_reference?: string | null;
    purchase_date?: string;
    received_date?: string | null;
    notes?: string | null;
    place_location_id?: string | null;
  }) => Promise<void>;
}

export function PurchaseModal({
  open,
  items,
  suppliers,
  locations,
  preselectedItemId,
  isOnline,
  onClose,
  onSubmit,
}: PurchaseModalProps) {
  const [itemId, setItemId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [receivedQty, setReceivedQty] = useState(0);
  const [unitPrice, setUnitPrice] = useState('0');
  const [purchaseStatus, setPurchaseStatus] = useState<'ordered' | 'partially_received' | 'received'>('ordered');
  const [orderRef, setOrderRef] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [placeAt, setPlaceAt] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const chosen =
      items.find((i) => i.id === preselectedItemId) ??
      items.find((i) => calcOutstanding(i) > 0) ??
      items[0];
    if (chosen) {
      setItemId(chosen.id);
      setSupplierId(chosen.supplier_id ?? '');
      const out = calcOutstanding(chosen);
      setQuantity(out > 0 ? out : 1);
      setReceivedQty(0);
      setUnitPrice(String(chosen.actual_unit_price ?? chosen.estimated_unit_price ?? 0));
    }
    setPurchaseStatus('ordered');
    setOrderRef('');
    setPurchaseDate(new Date().toISOString().slice(0, 10));
    setNotes('');
    setPlaceAt('');
    // Only when it opens: a background reload must not wipe what's been typed.
  }, [open, preselectedItemId]);

  if (!open) return null;

  const handleItemChange = (nextId: string) => {
    setItemId(nextId);
    const chosen = items.find((i) => i.id === nextId);
    if (chosen) {
      setSupplierId(chosen.supplier_id ?? '');
      const out = calcOutstanding(chosen);
      setQuantity(out > 0 ? out : 1);
      setUnitPrice(String(chosen.actual_unit_price ?? chosen.estimated_unit_price ?? 0));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      setError('You are offline. Reconnect before recording a purchase.');
      return;
    }
    if (!itemId) {
      setError('Please select an inventory item.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        item_id: itemId,
        supplier_id: supplierId || null,
        quantity: Math.max(1, quantity),
        received_qty:
          purchaseStatus === 'received'
            ? quantity
            : purchaseStatus === 'partially_received'
              ? Math.min(quantity, Math.max(0, receivedQty))
              : 0,
        unit_price: Math.max(0, Number(unitPrice) || 0),
        purchase_status: purchaseStatus,
        order_reference: orderRef.trim() || null,
        purchase_date: purchaseDate,
        received_date: purchaseStatus === 'received' ? purchaseDate : null,
        notes: notes.trim() || null,
        place_location_id: purchaseStatus === 'ordered' ? null : placeAt || null,
      });
      onClose();
    } catch (err) {
      setError(errorMessage(err, 'Failed to record purchase.'));
    } finally {
      setSaving(false);
    }
  };

  const lineTotal = (Math.max(1, quantity) * (Number(unitPrice) || 0)) || 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div className="fixed inset-0 bg-black/35 backdrop-blur-[1px]" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full sm:max-w-lg bg-[#F8F8F6] border border-[#DEDEDA] rounded-t-2xl sm:rounded-2xl max-h-[90vh] flex flex-col shadow-xl pb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#161819]/[0.06] shrink-0">
          <h2 className="text-sm font-medium text-[#161819]">Record Purchase</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F0F0ED] flex items-center justify-center text-[#5C5E5B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-800">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
              Inventory Item *
            </label>
            <select
              value={itemId}
              onChange={(e) => handleItemChange(e.target.value)}
              className="w-full min-h-[44px] av-input px-3 text-sm"
            >
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} {i.model_sku ? `(${i.model_sku})` : ''} — Out: {calcOutstanding(i)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                Status
              </label>
              <select
                value={purchaseStatus}
                onChange={(e) =>
                  setPurchaseStatus(e.target.value as 'ordered' | 'partially_received' | 'received')
                }
                className="w-full min-h-[44px] av-input px-3 text-sm"
              >
                <option value="ordered">Ordered</option>
                <option value="partially_received">Partially Received</option>
                <option value="received">Received (In Stock)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                Supplier
              </label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full min-h-[44px] av-input px-3 text-sm"
              >
                <option value="">Unassigned</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                Qty
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                className="w-full min-h-[44px] av-input px-3 text-sm tabular-nums"
              />
            </div>

            {purchaseStatus === 'partially_received' ? (
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                  Received
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={quantity}
                  value={receivedQty}
                  onChange={(e) => setReceivedQty(Math.min(quantity, Math.max(0, Number(e.target.value))))}
                  className="w-full min-h-[44px] av-input px-3 text-sm tabular-nums"
                />
              </div>
            ) : (
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                  Total
                </label>
                <div className="w-full min-h-[44px] av-card-muted px-3 flex items-center text-sm tabular-nums text-[#4b523f] font-medium">
                  {formatGBP(lineTotal)}
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                Unit (£)
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="w-full min-h-[44px] av-input px-3 text-sm tabular-nums"
              />
            </div>
          </div>

          {purchaseStatus !== 'ordered' && (
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                Put received units in
              </label>
              <select
                value={placeAt}
                onChange={(e) => setPlaceAt(e.target.value)}
                className="w-full min-h-[44px] av-input px-3 text-sm"
              >
                <option value="">Decide later</option>
                {locations
                  .filter((l) => l.status === 'active')
                  .map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.reference_code})
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                Order Ref
              </label>
              <input
                type="text"
                value={orderRef}
                onChange={(e) => setOrderRef(e.target.value)}
                placeholder="PO / Invoice #"
                className="w-full min-h-[44px] av-input px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                Date
              </label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full min-h-[44px] av-input px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
              Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full min-h-[44px] av-input px-3 text-sm"
            />
          </div>
        </div>

        <div className="flex gap-3 px-5 py-3.5 border-t border-[#161819]/[0.06] bg-[#F0F0ED] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 sm:flex-none min-h-[44px] px-5 av-btn-secondary text-xs cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || !isOnline}
            className="flex-1 sm:flex-none min-h-[44px] px-6 av-btn-primary text-xs cursor-pointer"
          >
            {saving ? 'Recording…' : 'Record Purchase'}
          </button>
        </div>
      </form>
    </div>
  );
}
