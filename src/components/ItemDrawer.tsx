import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import {
  calcOutstanding,
  deriveStatus,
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
      setError(err instanceof Error ? err.message : 'Failed to save item.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end">
      <div className="fixed inset-0 bg-black/75" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full sm:max-w-2xl bg-[#202324] border-t sm:border-t-0 sm:border-l border-[#292C2D] rounded-t-lg sm:rounded-none max-h-[92vh] sm:max-h-none sm:h-full flex flex-col pb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#292C2D] bg-[#161819] shrink-0">
          <div>
            <h2 className="text-sm font-semibold tracking-wide uppercase text-[#F4F4F0]">
              {item ? 'Edit Item' : 'Quick Add Item'}
            </h2>
            {item && (
              <p className="text-[11px] text-[#F4F4F0]/50 mt-0.5">
                Updated {new Date(item.updated_at).toLocaleDateString('en-GB')}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center text-[#F4F4F0]/60 hover:text-[#F4F4F0] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="space-y-3.5">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#F4F4F0]/60 mb-1">
                Item Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Digital Torque Wrench"
                className="w-full min-h-[44px] bg-[#161819] border border-[#292C2D] px-3 py-2 text-sm text-[#F4F4F0] focus:outline-none focus:border-[#89917A]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#F4F4F0]/60 mb-1">
                  Category *
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full min-h-[44px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code}. {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#F4F4F0]/60 mb-1">
                  Workshop Zone
                </label>
                <select
                  value={zoneId}
                  onChange={(e) => setZoneId(e.target.value)}
                  className="w-full min-h-[44px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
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

            {/* Segmented Priority Control */}
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#F4F4F0]/60 mb-1">
                Priority
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['essential', 'important', 'advanced'] as ItemPriority[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`min-h-[42px] border text-xs uppercase tracking-wider font-medium cursor-pointer ${
                      priority === p
                        ? 'border-[#89917A] bg-[#89917A]/20 text-[#F4F4F0]'
                        : 'border-[#292C2D] bg-[#161819] text-[#F4F4F0]/60'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Quantities & Status */}
          <div className="border border-[#292C2D] bg-[#161819] p-4 space-y-3">
            <div className="text-[11px] uppercase tracking-wider text-[#89917A]">
              Quantities &amp; Status
            </div>
            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="block text-[10px] uppercase text-[#F4F4F0]/55 mb-1">Req</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={requiredQty}
                  onChange={(e) => handleQtyChange(Number(e.target.value), ownedQty, orderedQty)}
                  className="w-full min-h-[42px] bg-[#202324] border border-[#292C2D] px-2 text-center text-sm tabular-nums text-[#F4F4F0]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[#F4F4F0]/55 mb-1">Owned</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={ownedQty}
                  onChange={(e) => handleQtyChange(requiredQty, Number(e.target.value), orderedQty)}
                  className="w-full min-h-[42px] bg-[#202324] border border-[#292C2D] px-2 text-center text-sm tabular-nums text-[#F4F4F0]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[#F4F4F0]/55 mb-1">Ord</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={orderedQty}
                  onChange={(e) => handleQtyChange(requiredQty, ownedQty, Number(e.target.value))}
                  className="w-full min-h-[42px] bg-[#202324] border border-[#292C2D] px-2 text-center text-sm tabular-nums text-[#F4F4F0]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[#F4F4F0]/55 mb-1">Out</label>
                <div className="w-full min-h-[42px] bg-[#202324]/60 border border-[#292C2D] flex items-center justify-center text-sm tabular-nums text-[#89917A] font-semibold">
                  {liveOutstanding}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] uppercase text-[#F4F4F0]/55 mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ItemStatus)}
                  className="w-full min-h-[42px] bg-[#202324] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                >
                  <option value="not_acquired">Not acquired</option>
                  <option value="partially_acquired">Partially acquired</option>
                  <option value="ordered">Ordered</option>
                  <option value="owned">Owned</option>
                  <option value="not_required">Not required</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[#F4F4F0]/55 mb-1">
                  Est. Unit Price (£)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={estimatedPrice}
                  onChange={(e) => setEstimatedPrice(e.target.value)}
                  className="w-full min-h-[42px] bg-[#202324] border border-[#292C2D] px-3 text-sm tabular-nums text-[#F4F4F0]"
                />
              </div>
            </div>
          </div>

          {/* Progressive Disclosure for Full Details */}
          <button
            type="button"
            onClick={() => setShowAdvanced((s) => !s)}
            className="w-full flex items-center justify-between px-3.5 py-2.5 border border-[#292C2D] bg-[#161819] text-xs uppercase tracking-wider text-[#F4F4F0]/80 cursor-pointer"
          >
            <span>Manufacturer, Supplier, Storage &amp; Notes</span>
            {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showAdvanced && (
            <div className="space-y-3.5 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#F4F4F0]/60 mb-1">
                    Manufacturer / Brand
                  </label>
                  <input
                    type="text"
                    value={manufacturer}
                    onChange={(e) => setManufacturer(e.target.value)}
                    placeholder="e.g. Park Tool"
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#F4F4F0]/60 mb-1">
                    Model / SKU
                  </label>
                  <input
                    type="text"
                    value={modelSku}
                    onChange={(e) => setModelSku(e.target.value)}
                    placeholder="e.g. TS-2.3"
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#F4F4F0]/60 mb-1">
                    Subcategory
                  </label>
                  <input
                    type="text"
                    value={subcategory}
                    onChange={(e) => setSubcategory(e.target.value)}
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#F4F4F0]/60 mb-1">
                    Storage Location
                  </label>
                  <input
                    type="text"
                    value={storageLocation}
                    onChange={(e) => setStorageLocation(e.target.value)}
                    placeholder="e.g. Drawer 1"
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#F4F4F0]/60 mb-1">
                    Actual Unit Price (£)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={actualPrice}
                    onChange={(e) => setActualPrice(e.target.value)}
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm tabular-nums text-[#F4F4F0]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#F4F4F0]/60 mb-1">
                    Purchase Date
                  </label>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#F4F4F0]/60 mb-1">
                    Supplier
                  </label>
                  <select
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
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
                  <label className="block text-[11px] uppercase tracking-wider text-[#F4F4F0]/60 mb-1">
                    Product URL
                  </label>
                  <input
                    type="url"
                    value={supplierUrl}
                    onChange={(e) => setSupplierUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#F4F4F0]/60 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[#161819] border border-[#292C2D] px-3 py-2 text-sm text-[#F4F4F0]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#F4F4F0]/60 mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-[#161819] border border-[#292C2D] px-3 py-2 text-sm text-[#F4F4F0]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#F4F4F0]/60 mb-1">
                  Image URL (Optional)
                </label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-[#F4F4F0]/80 min-h-[36px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isConsumable}
                    onChange={(e) => setIsConsumable(e.target.checked)}
                    className="w-4 h-4 accent-[#89917A]"
                  />
                  Consumable
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-[#F4F4F0]/80 min-h-[36px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isSpecialist}
                    onChange={(e) => setIsSpecialist(e.target.checked)}
                    className="w-4 h-4 accent-[#89917A]"
                  />
                  Specialist Equipment
                </label>
              </div>
            </div>
          )}

          {itemPurchases.length > 0 && (
            <div className="border-t border-[#292C2D] pt-3">
              <div className="text-[11px] uppercase tracking-wider text-[#F4F4F0]/60 mb-2">
                Purchase History ({itemPurchases.length})
              </div>
              <div className="space-y-1.5">
                {itemPurchases.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between text-xs bg-[#161819] border border-[#292C2D] px-3 py-2"
                  >
                    <div>
                      <span className="text-[#F4F4F0] font-medium tabular-nums">
                        {p.received_qty}/{p.quantity}
                      </span>{' '}
                      <span className="text-[#F4F4F0]/60">@ {formatGBP(Number(p.unit_price))}</span>
                    </div>
                    <div className="text-[#F4F4F0]/60">
                      {p.purchase_status} &middot; {p.purchase_date}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div className="flex items-center gap-3 px-5 py-3.5 border-t border-[#292C2D] bg-[#161819] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 sm:flex-none min-h-[44px] px-4 border border-[#292C2D] text-xs uppercase tracking-wider text-[#F4F4F0]/75 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || !isOnline}
            className="flex-1 sm:flex-none min-h-[44px] px-6 bg-[#89917A] hover:bg-[#97a087] disabled:opacity-50 text-[#161819] text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            {saving ? 'Saving…' : item ? 'Save Changes' : 'Save Item'}
          </button>
        </div>
      </form>
    </div>
  );
}
