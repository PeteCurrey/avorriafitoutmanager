import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { errorMessage } from '../lib/errors';
import {
  calcOutstanding,
  deriveStatus,
  quantitiesForStatus,
  formatGBP,
  type FitoutCategory,
  type FitoutItem,
  type FitoutPurchaseRecord,
  type FitoutSupplier,
  type FitoutZone,
  type ItemPriority,
  type ItemStatus,
} from '../types/fitout';

interface ItemDrawerProps {
  open: boolean;
  item: FitoutItem | null;
  categories: FitoutCategory[];
  zones: FitoutZone[];
  suppliers: FitoutSupplier[];
  purchases: FitoutPurchaseRecord[];
  defaultCategoryId?: string;
  defaultIsConsumable?: boolean;
  defaultIsSpecialist?: boolean;
  isOnline: boolean;
  onClose: () => void;
  onSave: (payload: Partial<FitoutItem>, existingId?: string) => Promise<void>;
}

export function ItemDrawer({
  open,
  item,
  categories,
  zones,
  suppliers,
  purchases,
  defaultCategoryId,
  defaultIsConsumable = false,
  defaultIsSpecialist = false,
  isOnline,
  onClose,
  onSave,
}: ItemDrawerProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [modelSku, setModelSku] = useState('');
  const [requiredQty, setRequiredQty] = useState(1);
  const [ownedQty, setOwnedQty] = useState(0);
  const [orderedQty, setOrderedQty] = useState(0);
  const [status, setStatus] = useState<ItemStatus>('not_acquired');
  const [priority, setPriority] = useState<ItemPriority>('essential');
  const [estimatedPrice, setEstimatedPrice] = useState('');
  const [actualPrice, setActualPrice] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [supplierUrl, setSupplierUrl] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [storageLocation, setStorageLocation] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [isConsumable, setIsConsumable] = useState(false);
  const [isSpecialist, setIsSpecialist] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (item) {
      setName(item.name);
      setDescription(item.description ?? '');
      setCategoryId(item.category_id);
      setSubcategory(item.subcategory ?? '');
      setManufacturer(item.manufacturer ?? '');
      setModelSku(item.model_sku ?? '');
      setRequiredQty(item.required_qty);
      setOwnedQty(item.owned_qty);
      setOrderedQty(item.ordered_qty);
      setStatus(item.status);
      setPriority(item.priority);
      setEstimatedPrice(item.estimated_unit_price !== null ? String(item.estimated_unit_price) : '');
      setActualPrice(item.actual_unit_price !== null ? String(item.actual_unit_price) : '');
      setSupplierId(item.supplier_id ?? '');
      setSupplierUrl(item.supplier_url ?? '');
      setZoneId(item.zone_id ?? '');
      setStorageLocation(item.storage_location ?? '');
      setPurchaseDate(item.purchase_date ?? '');
      setImageUrl(item.image_url ?? '');
      setNotes(item.notes ?? '');
      setIsConsumable(item.is_consumable);
      setIsSpecialist(item.is_specialist);
      setShowAdvanced(true);
    } else {
      setName('');
      setDescription('');
      setCategoryId(defaultCategoryId || categories[0]?.id || '');
      setSubcategory('');
      setManufacturer('');
      setModelSku('');
      setRequiredQty(1);
      setOwnedQty(0);
      setOrderedQty(0);
      setStatus('not_acquired');
      setPriority('essential');
      setEstimatedPrice('');
      setActualPrice('');
      setSupplierId('');
      setSupplierUrl('');
      setZoneId(zones[0]?.id ?? '');
      setStorageLocation('');
      setPurchaseDate('');
      setImageUrl('');
      setNotes('');
      setIsConsumable(defaultIsConsumable);
      setIsSpecialist(defaultIsSpecialist);
      setShowAdvanced(false);
    }
  }, [open, item, categories, zones, defaultCategoryId, defaultIsConsumable, defaultIsSpecialist]);

  if (!open) return null;

  const liveOutstanding = calcOutstanding({
    required_qty: requiredQty,
    owned_qty: ownedQty,
    ordered_qty: orderedQty,
    status,
  });

  const itemPurchases = item ? purchases.filter((p) => p.item_id === item.id) : [];

  const handleQtyChange = (nextReq: number, nextOwn: number, nextOrd: number) => {
    const r = Math.max(0, nextReq);
    const o = Math.max(0, nextOwn);
    const ord = Math.max(0, nextOrd);
    setRequiredQty(r);
    setOwnedQty(o);
    setOrderedQty(ord);
    if (status !== 'not_required') {
      setStatus(deriveStatus(r, o, ord, status));
    }
  };

  // Picking a status sets the quantities that go with it, so the two can't disagree.
  const handleStatusChange = (next: ItemStatus) => {
    const openOrders = itemPurchases
      .filter((p) => p.purchase_status === 'ordered' || p.purchase_status === 'partially_received')
      .reduce((sum, p) => sum + p.quantity - p.received_qty, 0);
    const result = quantitiesForStatus(
      { required_qty: requiredQty, owned_qty: ownedQty, ordered_qty: orderedQty },
      next,
      openOrders
    );
    setOwnedQty(result.owned_qty);
    setOrderedQty(result.ordered_qty);
    setStatus(result.status);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      setError('You are currently offline. Reconnect before saving changes.');
      return;
    }
    if (!name.trim()) {
      setError('Item name is required.');
      return;
    }
    if (!categoryId) {
      setError('Category is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          name: name.trim(),
          description: description.trim() || null,
          category_id: categoryId,
          subcategory: subcategory.trim() || null,
          manufacturer: manufacturer.trim() || null,
          model_sku: modelSku.trim() || null,
          required_qty: requiredQty,
          owned_qty: ownedQty,
          ordered_qty: orderedQty,
          status,
          priority,
          estimated_unit_price: estimatedPrice !== '' ? Number(estimatedPrice) : null,
          actual_unit_price: actualPrice !== '' ? Number(actualPrice) : null,
          supplier_id: supplierId || null,
          supplier_url: supplierUrl.trim() || null,
          zone_id: zoneId || null,
          storage_location: storageLocation.trim() || null,
          purchase_date: purchaseDate || null,
          image_url: imageUrl.trim() || null,
          notes: notes.trim() || null,
          is_consumable: isConsumable,
          is_specialist: isSpecialist,
        },
        item?.id
      );
      onClose();
    } catch (err) {
      setError(errorMessage(err, 'Failed to save item.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end">
      <div className="fixed inset-0 bg-black/35 backdrop-blur-[1px]" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full sm:max-w-2xl bg-[#F8F8F6] border-t sm:border-t-0 sm:border-l border-[#DEDEDA] rounded-t-2xl sm:rounded-none max-h-[92vh] sm:max-h-none sm:h-full flex flex-col shadow-xl pb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#161819]/[0.06] shrink-0">
          <div>
            <h2 className="text-sm font-medium text-[#161819]">
              {item ? 'Edit Item' : 'Quick Add Item'}
            </h2>
            {item && (
              <p className="text-[11px] text-[#848682] mt-0.5">
                Updated {new Date(item.updated_at).toLocaleDateString('en-GB')}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F0F0ED] flex items-center justify-center text-[#5C5E5B] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-800">
              {error}
            </div>
          )}

          <div className="space-y-3.5">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                Item Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Digital Torque Wrench"
                className="w-full min-h-[44px] av-input px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                  Category *
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full min-h-[44px] av-input px-3 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code}. {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                  Workshop Zone
                </label>
                <select
                  value={zoneId}
                  onChange={(e) => setZoneId(e.target.value)}
                  className="w-full min-h-[44px] av-input px-3 text-sm"
                >
                  <option value="">Unassigned</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.code} — {z.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                Priority
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['essential', 'important', 'advanced'] as ItemPriority[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`min-h-[40px] rounded-full border text-xs capitalize font-medium cursor-pointer ${
                      priority === p
                        ? 'border-[#161819] bg-[#161819] text-white'
                        : 'border-[#DEDEDA] bg-white text-[#5C5E5B]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="av-card-muted p-4 space-y-3">
            <div className="text-[11px] uppercase tracking-wider text-[#5C5E5B]">
              Quantities &amp; Status
            </div>
            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="block text-[10px] uppercase text-[#848682] mb-1">Req</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={requiredQty}
                  onChange={(e) => handleQtyChange(Number(e.target.value), ownedQty, orderedQty)}
                  className="w-full min-h-[42px] av-input px-2 text-center text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[#848682] mb-1">Owned</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={ownedQty}
                  onChange={(e) => handleQtyChange(requiredQty, Number(e.target.value), orderedQty)}
                  className="w-full min-h-[42px] av-input px-2 text-center text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[#848682] mb-1">Ord</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={orderedQty}
                  onChange={(e) => handleQtyChange(requiredQty, ownedQty, Number(e.target.value))}
                  className="w-full min-h-[42px] av-input px-2 text-center text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[#848682] mb-1">Out</label>
                <div className="w-full min-h-[42px] bg-white/70 border border-[#DEDEDA] rounded-xl flex items-center justify-center text-sm tabular-nums text-[#4b523f] font-semibold">
                  {liveOutstanding}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] uppercase text-[#848682] mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => handleStatusChange(e.target.value as ItemStatus)}
                  className="w-full min-h-[42px] av-input px-3 text-sm"
                >
                  <option value="not_acquired">Not acquired</option>
                  <option value="partially_acquired">Partially acquired</option>
                  <option value="ordered">Ordered</option>
                  <option value="owned">Owned</option>
                  <option value="not_required">Not required</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[#848682] mb-1">
                  Est. Unit Price (£)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={estimatedPrice}
                  onChange={(e) => setEstimatedPrice(e.target.value)}
                  className="w-full min-h-[42px] av-input px-3 text-sm tabular-nums"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAdvanced((s) => !s)}
            className="w-full flex items-center justify-between px-4 py-2.5 av-card-muted text-xs text-[#5C5E5B] cursor-pointer"
          >
            <span>Manufacturer, Supplier, Storage &amp; Notes</span>
            {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showAdvanced && (
            <div className="space-y-3.5 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                    Manufacturer / Brand
                  </label>
                  <input
                    type="text"
                    value={manufacturer}
                    onChange={(e) => setManufacturer(e.target.value)}
                    placeholder="e.g. Park Tool"
                    className="w-full min-h-[42px] av-input px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                    Model / SKU
                  </label>
                  <input
                    type="text"
                    value={modelSku}
                    onChange={(e) => setModelSku(e.target.value)}
                    placeholder="e.g. TS-2.3"
                    className="w-full min-h-[42px] av-input px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                    Subcategory
                  </label>
                  <input
                    type="text"
                    value={subcategory}
                    onChange={(e) => setSubcategory(e.target.value)}
                    className="w-full min-h-[42px] av-input px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                    Storage Location
                  </label>
                  <input
                    type="text"
                    value={storageLocation}
                    onChange={(e) => setStorageLocation(e.target.value)}
                    placeholder="e.g. Drawer 1"
                    className="w-full min-h-[42px] av-input px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                    Actual Unit Price (£)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={actualPrice}
                    onChange={(e) => setActualPrice(e.target.value)}
                    className="w-full min-h-[42px] av-input px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                    Purchase Date
                  </label>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full min-h-[42px] av-input px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                    Supplier
                  </label>
                  <select
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="w-full min-h-[42px] av-input px-3 text-sm"
                  >
                    <option value="">Unassigned</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                    Product URL
                  </label>
                  <input
                    type="url"
                    value={supplierUrl}
                    onChange={(e) => setSupplierUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full min-h-[42px] av-input px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full av-input px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full av-input px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                  Image URL (Optional)
                </label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[42px] av-input px-3 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-[#5C5E5B] min-h-[36px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isConsumable}
                    onChange={(e) => setIsConsumable(e.target.checked)}
                    className="w-4 h-4 accent-[#161819]"
                  />
                  Consumable
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-[#5C5E5B] min-h-[36px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isSpecialist}
                    onChange={(e) => setIsSpecialist(e.target.checked)}
                    className="w-4 h-4 accent-[#161819]"
                  />
                  Specialist Equipment
                </label>
              </div>
            </div>
          )}

          {itemPurchases.length > 0 && (
            <div className="border-t border-[#161819]/[0.06] pt-3">
              <div className="text-[11px] uppercase tracking-wider text-[#848682] mb-2">
                Purchase History ({itemPurchases.length})
              </div>
              <div className="space-y-1.5">
                {itemPurchases.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between text-xs av-card-muted px-3 py-2"
                  >
                    <div>
                      <span className="text-[#161819] font-medium tabular-nums">
                        {p.received_qty}/{p.quantity}
                      </span>{' '}
                      <span className="text-[#848682]">@ {formatGBP(Number(p.unit_price))}</span>
                    </div>
                    <div className="text-[#848682]">
                      {p.purchase_status} &middot; {p.purchase_date}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 px-5 py-3.5 border-t border-[#161819]/[0.06] bg-[#F0F0ED] shrink-0">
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
            {saving ? 'Saving…' : item ? 'Save Changes' : 'Save Item'}
          </button>
        </div>
      </form>
    </div>
  );
}
