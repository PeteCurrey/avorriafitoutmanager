import { useMemo, useState } from 'react';
import { Check, ClipboardList, Plus, X } from 'lucide-react';
import type {
  FitoutItem,
  FitoutLocation,
  FitoutLocationStock,
  FitoutStockAdjustment,
  FitoutStocktake,
  FitoutStocktakeLine,
  StockAdjustmentReason,
} from '../types/fitout';

interface StocktakeViewProps {
  locations: FitoutLocation[];
  items: FitoutItem[];
  locationStock: FitoutLocationStock[];
  adjustments: FitoutStockAdjustment[];
  stocktakes: FitoutStocktake[];
  stocktakeLines: FitoutStocktakeLine[];
  presetLocationId?: string | null;
  onAdjustStock: (payload: {
    item_id: string;
    location_id: string;
    new_qty: number;
    min_stock_level?: number;
    reorder_qty?: number;
    reason: StockAdjustmentReason;
    notes?: string;
  }) => Promise<void>;
  onStartStocktake: (locationId: string) => Promise<void>;
  onSaveCount: (stocktakeId: string, itemId: string, expectedQty: number, countedQty: number) => Promise<void>;
  onClearCount: (lineId: string) => Promise<void>;
  onConfirmStocktake: (stocktakeId: string) => Promise<void>;
  onCancelStocktake: (stocktakeId: string) => Promise<void>;
}

interface CountInputProps {
  label: string;
  /** The saved count, or null when the item hasn't been counted. */
  saved: number | null;
  onSave: (count: number | null) => Promise<void>;
}

/** Saves when you leave the box or press return, not on every key press. */
function CountInput({ label, saved, onSave }: CountInputProps) {
  const savedText = saved === null ? '' : String(saved);
  const [text, setText] = useState(savedText);

  const commit = () => {
    if (text === savedText) return;
    const count = text === '' ? null : Math.max(0, Math.floor(Number(text)));
    onSave(count).catch(() => setText(savedText));
  };

  return (
    <input
      type="number"
      inputMode="numeric"
      min={0}
      aria-label={label}
      placeholder="Count"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      className="w-20 min-h-[40px] av-input px-2 text-center text-sm tabular-nums"
    />
  );
}

export function StocktakeView({
  locations,
  items,
  locationStock,
  adjustments,
  stocktakes,
  stocktakeLines,
  presetLocationId,
  onAdjustStock,
  onStartStocktake,
  onSaveCount,
  onClearCount,
  onConfirmStocktake,
  onCancelStocktake,
}: StocktakeViewProps) {
  const [selectedLocId, setSelectedLocId] = useState(
    presetLocationId ||
      stocktakes.find((s) => s.status === 'in_progress')?.location_id ||
      locations[0]?.id ||
      ''
  );
  const [busy, setBusy] = useState(false);

  const [adjOpen, setAdjOpen] = useState(false);
  const [adjItemId, setAdjItemId] = useState(items[0]?.id ?? '');
  const [adjNewQty, setAdjNewQty] = useState(0);
  const [adjMinLevel, setAdjMinLevel] = useState(0);
  const [adjReason, setAdjReason] = useState<StockAdjustmentReason>('increase');
  const [adjNotes, setAdjNotes] = useState('');

  const [addLineItemId, setAddLineItemId] = useState('');
  const [addLineCount, setAddLineCount] = useState(1);

  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const locMap = useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);

  const locStockRows = useMemo(
    () => locationStock.filter((s) => !selectedLocId || s.location_id === selectedLocId),
    [locationStock, selectedLocId]
  );

  const inProgress = stocktakes.filter((s) => s.status === 'in_progress');
  const activeStocktake = inProgress.find((s) => s.location_id === selectedLocId) ?? null;
  const elsewhere = inProgress.filter((s) => s.location_id !== selectedLocId);
  const childLocations = locations.filter((l) => l.parent_location_id === selectedLocId);

  // Everything recorded here, plus anything found here that wasn't recorded.
  const countRows = useMemo(() => {
    if (!activeStocktake) return [];
    const counted = new Map(
      stocktakeLines.filter((l) => l.stocktake_id === activeStocktake.id).map((l) => [l.item_id, l])
    );
    const recorded = locationStock.filter((s) => s.location_id === activeStocktake.location_id);
    const recordedIds = new Set(recorded.map((s) => s.item_id));
    const rows = [
      ...recorded
        .filter((s) => s.quantity_on_hand > 0 || counted.has(s.item_id))
        .map((s) => ({ itemId: s.item_id, expected: s.quantity_on_hand, line: counted.get(s.item_id) })),
      ...[...counted.values()]
        .filter((l) => !recordedIds.has(l.item_id))
        .map((l) => ({ itemId: l.item_id, expected: 0, line: l as FitoutStocktakeLine | undefined })),
    ];
    const nameOf = (id: string) => itemMap.get(id)?.name ?? '';
    return rows.sort((a, b) => nameOf(a.itemId).localeCompare(nameOf(b.itemId)));
  }, [activeStocktake, stocktakeLines, locationStock, itemMap]);
  const countedCount = countRows.filter((r) => r.line).length;
  const listedIds = new Set(countRows.map((r) => r.itemId));

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch {
      // The reason has already been shown as a message.
    } finally {
      setBusy(false);
    }
  };

  const loadAdjustment = (itemId: string) => {
    const existing = locationStock.find((s) => s.item_id === itemId && s.location_id === selectedLocId);
    setAdjItemId(itemId);
    setAdjNewQty(existing?.quantity_on_hand ?? 0);
    setAdjMinLevel(existing?.min_stock_level ?? 0);
  };

  const handleOpenAdjustment = (itemId?: string) => {
    loadAdjustment(itemId || items[0]?.id || '');
    setAdjReason('correction');
    setAdjNotes('');
    setAdjOpen(true);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl av-heading">Location Stock &amp; Stocktaking</h1>
          <p className="text-xs text-[#848682] mt-0.5">
            Track bulk quantities per location, record stock adjustments, and run physical counts.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleOpenAdjustment()}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 av-btn-secondary text-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Adjust Stock
          </button>
          <button
            type="button"
            disabled={busy || !selectedLocId || Boolean(activeStocktake)}
            onClick={() => void run(() => onStartStocktake(selectedLocId))}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 av-btn-primary text-xs cursor-pointer"
          >
            <ClipboardList className="w-3.5 h-3.5" />
            Start Stocktake
          </button>
        </div>
      </div>

      {/* Location Selector */}
      <div className="max-w-sm">
        <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
          Location
        </label>
        <select
          value={selectedLocId}
          onChange={(e) => setSelectedLocId(e.target.value)}
          className="w-full min-h-[42px] av-input px-3 text-sm"
        >
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name} ({l.reference_code})
            </option>
          ))}
        </select>
        {childLocations.length > 0 && (
          <p className="text-[11px] text-[#848682] mt-1">
            Storage inside this location is counted separately: {childLocations.map((l) => l.name).join(', ')}.
          </p>
        )}
        {elsewhere.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSelectedLocId(s.location_id)}
            className="block text-[11px] text-amber-800 underline mt-1.5 cursor-pointer"
          >
            Unfinished stocktake at {locMap.get(s.location_id)?.name ?? 'another location'}
          </button>
        ))}
      </div>

      {/* Active Stocktake Session */}
      {activeStocktake && (
        <div className="av-card p-5 space-y-4 border-[#89917A]/50">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#161819]/[0.06] pb-3">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#4b523f] font-medium">
                Active Stocktake &middot; {locMap.get(activeStocktake.location_id)?.name}
              </div>
              <div className="text-xs text-[#5C5E5B] mt-0.5">
                {countedCount} of {countRows.length} counted. Anything left blank keeps its current quantity.
                Nothing changes until you confirm.
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (window.confirm('Cancel this stocktake? The counts will be discarded.')) {
                    void run(() => onCancelStocktake(activeStocktake.id));
                  }
                }}
                className="min-h-[40px] px-4 av-btn-secondary text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || countedCount === 0}
                onClick={() => {
                  const missed = countRows.length - countedCount;
                  if (
                    missed === 0 ||
                    window.confirm(`${missed} item${missed > 1 ? 's haven’t' : ' hasn’t'} been counted and will stay unchanged. Confirm anyway?`)
                  ) {
                    void run(() => onConfirmStocktake(activeStocktake.id));
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 av-btn-primary text-xs cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Confirm Stocktake
              </button>
            </div>
          </div>

          <div className="divide-y divide-[#161819]/[0.06] av-card-muted">
            {countRows.length === 0 && (
              <div className="p-3.5 text-xs text-[#848682]">
                Nothing is recorded here yet. Add what you find below.
              </div>
            )}
            {countRows.map(({ itemId, expected, line }) => {
              const diff = line ? line.counted_qty - expected : 0;
              return (
                <div key={itemId} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-[#161819] truncate">{itemMap.get(itemId)?.name ?? 'Item'}</div>
                    <div className="text-[11px] text-[#848682] tabular-nums">
                      Expected: {expected} &middot;{' '}
                      {!line ? (
                        'Not counted'
                      ) : diff === 0 ? (
                        <span className="text-[#4b523f]">Matches</span>
                      ) : (
                        <span className="text-amber-700 font-semibold">{diff > 0 ? `+${diff}` : diff}</span>
                      )}
                    </div>
                  </div>
                  <CountInput
                    key={`${activeStocktake.id}-${itemId}-${line?.counted_qty ?? 'blank'}`}
                    label={`Counted ${itemMap.get(itemId)?.name ?? 'item'}`}
                    saved={line?.counted_qty ?? null}
                    onSave={(count) =>
                      count === null
                        ? line
                          ? onClearCount(line.id)
                          : Promise.resolve()
                        : onSaveCount(activeStocktake.id, itemId, expected, count)
                    }
                  />
                </div>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={addLineItemId}
              onChange={(e) => setAddLineItemId(e.target.value)}
              className="flex-1 min-h-[40px] av-input px-2.5 text-xs"
            >
              <option value="">Add unrecorded item to count…</option>
              {items.filter((it) => !listedIds.has(it.id)).map((it) => (
                <option key={it.id} value={it.id}>
                  {it.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={addLineCount}
              onChange={(e) => setAddLineCount(Math.max(0, Number(e.target.value)))}
              className="w-20 min-h-[40px] av-input px-2 text-center text-xs tabular-nums"
            />
            <button
              type="button"
              disabled={busy || !addLineItemId || addLineCount < 1}
              onClick={() =>
                void run(async () => {
                  await onSaveCount(activeStocktake.id, addLineItemId, 0, addLineCount);
                  setAddLineItemId('');
                  setAddLineCount(1);
                })
              }
              className="min-h-[40px] px-4 av-btn-secondary text-xs cursor-pointer"
            >
              Add Count
            </button>
          </div>
        </div>
      )}

      {/* Current Stock Balances */}
      <div className="av-card overflow-hidden">
        <div className="px-4 py-3 border-b border-[#161819]/[0.06] text-xs font-medium text-[#161819]">
          Stock Balances ({locStockRows.length})
        </div>
        {locStockRows.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#848682]">
            No stock recorded at this location yet. Use &ldquo;Adjust Stock&rdquo; to allocate initial quantities.
          </div>
        ) : (
          <div className="divide-y divide-[#161819]/[0.06]">
            {locStockRows.map((s) => {
              const it = itemMap.get(s.item_id);
              const low = s.min_stock_level > 0 && s.quantity_on_hand < s.min_stock_level;
              return (
                <div key={s.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-[#161819] truncate">{it?.name ?? 'Item'}</div>
                    <div className="text-[11px] text-[#848682]">
                      {locMap.get(s.location_id)?.name}
                      {s.min_stock_level > 0 ? ` · Min: ${s.min_stock_level}` : ''}
                      {low && <span className="text-amber-700 ml-2 font-semibold">LOW STOCK</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-base font-medium tabular-nums text-[#4b523f]">
                      {s.quantity_on_hand}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenAdjustment(s.item_id)}
                      className="min-h-[36px] px-3 av-btn-secondary text-xs cursor-pointer"
                    >
                      Adjust
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Adjustments Log */}
      {adjustments.length > 0 && (
        <div className="av-card overflow-hidden">
          <div className="px-4 py-3 border-b border-[#161819]/[0.06] text-xs font-medium text-[#161819]">
            Recent Stock Adjustments ({adjustments.length})
          </div>
          <div className="divide-y divide-[#161819]/[0.06] max-h-64 overflow-y-auto">
            {adjustments.slice(0, 20).map((adj) => (
              <div key={adj.id} className="px-4 py-2.5 flex justify-between gap-2 text-xs">
                <div>
                  <span className="font-medium text-[#161819]">
                    {itemMap.get(adj.item_id)?.name ?? 'Item'}
                  </span>{' '}
                  <span className="text-[#848682]">
                    ({adj.previous_qty} → {adj.new_qty}, {adj.reason})
                  </span>
                </div>
                <span className="text-[11px] text-[#848682]">
                  {new Date(adj.created_at).toLocaleDateString('en-GB')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {adjOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <div className="fixed inset-0 bg-black/35 backdrop-blur-[1px]" onClick={() => setAdjOpen(false)} />
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!selectedLocId || !adjItemId) return;
              await run(async () => {
                await onAdjustStock({
                  item_id: adjItemId,
                  location_id: selectedLocId,
                  new_qty: adjNewQty,
                  min_stock_level: adjMinLevel,
                  reason: adjReason,
                  notes: adjNotes.trim() || undefined,
                });
                setAdjOpen(false);
              });
            }}
            className="relative z-10 w-full sm:max-w-md bg-[#F8F8F6] border border-[#DEDEDA] rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-xl pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
          >
            <div className="flex items-center justify-between border-b border-[#161819]/[0.06] pb-3">
              <h2 className="text-sm font-medium text-[#161819]">Adjust Location Stock</h2>
              <button type="button" onClick={() => setAdjOpen(false)} className="w-8 h-8 rounded-full bg-[#F0F0ED] flex items-center justify-center text-[#5C5E5B]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] uppercase text-[#848682] mb-1">Inventory Item</label>
              <select
                value={adjItemId}
                onChange={(e) => loadAdjustment(e.target.value)}
                className="w-full min-h-[42px] av-input px-3 text-sm"
              >
                {items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] uppercase text-[#848682] mb-1">New Quantity</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={adjNewQty}
                  onChange={(e) => setAdjNewQty(Math.max(0, Number(e.target.value)))}
                  className="w-full min-h-[42px] av-input px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase text-[#848682] mb-1">Min Stock Level</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={adjMinLevel}
                  onChange={(e) => setAdjMinLevel(Math.max(0, Number(e.target.value)))}
                  className="w-full min-h-[42px] av-input px-3 text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] uppercase text-[#848682] mb-1">Reason</label>
              <select
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value as StockAdjustmentReason)}
                className="w-full min-h-[42px] av-input px-3 text-sm"
              >
                <option value="increase">Increase</option>
                <option value="decrease">Decrease</option>
                <option value="correction">Correction</option>
                <option value="received">Stock Received</option>
                <option value="damaged">Damaged</option>
                <option value="missing">Missing</option>
                <option value="write_off">Written Off</option>
              </select>
            </div>

            <input
              type="text"
              value={adjNotes}
              onChange={(e) => setAdjNotes(e.target.value)}
              placeholder="Adjustment notes…"
              className="w-full min-h-[42px] av-input px-3 text-sm"
            />

            <button
              type="submit"
              className="w-full min-h-[44px] av-btn-primary text-xs cursor-pointer"
            >
              Save Stock Adjustment
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
