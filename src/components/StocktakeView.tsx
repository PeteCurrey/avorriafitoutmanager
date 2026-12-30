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
  onStartStocktake: (locationId: string, notes?: string) => Promise<FitoutStocktake>;
  onUpsertLine: (
    stocktakeId: string,
    itemId: string,
    expectedQty: number,
    countedQty: number,
    notes?: string
  ) => Promise<void>;
  onConfirmStocktake: (stocktakeId: string) => Promise<void>;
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
  onUpsertLine,
  onConfirmStocktake,
}: StocktakeViewProps) {
  const [selectedLocId, setSelectedLocId] = useState(presetLocationId || locations[0]?.id || '');
  const [activeStocktakeId, setActiveStocktakeId] = useState<string | null>(
    stocktakes.find((s) => s.status === 'in_progress')?.id ?? null
  );

  const [adjOpen, setAdjOpen] = useState(false);
  const [adjItemId, setAdjItemId] = useState(items[0]?.id ?? '');
  const [adjNewQty, setAdjNewQty] = useState(0);
  const [adjMinLevel, setAdjMinLevel] = useState(0);
  const [adjReason, setAdjReason] = useState<StockAdjustmentReason>('increase');
  const [adjNotes, setAdjNotes] = useState('');

  const [addLineItemId, setAddLineItemId] = useState('');
  const [addLineCount, setAddLineCount] = useState(0);

  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const locMap = useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);

  const locStockRows = useMemo(
    () => locationStock.filter((s) => !selectedLocId || s.location_id === selectedLocId),
    [locationStock, selectedLocId]
  );

  const activeStocktake = activeStocktakeId
    ? stocktakes.find((s) => s.id === activeStocktakeId) ?? null
    : null;
  const activeLines = activeStocktake
    ? stocktakeLines.filter((l) => l.stocktake_id === activeStocktake.id)
    : [];

  const handleOpenAdjustment = (itemId?: string) => {
    const chosenId = itemId || items[0]?.id || '';
    setAdjItemId(chosenId);
    const existing = locationStock.find(
      (s) => s.item_id === chosenId && s.location_id === selectedLocId
    );
    setAdjNewQty(existing?.quantity_on_hand ?? 0);
    setAdjMinLevel(existing?.min_stock_level ?? 0);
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
            onClick={async () => {
              if (!selectedLocId) return;
              const st = await onStartStocktake(selectedLocId);
              setActiveStocktakeId(st.id);
            }}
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
      </div>

      {/* Active Stocktake Session */}
      {activeStocktake && activeStocktake.status === 'in_progress' && (
        <div className="av-card p-5 space-y-4 border-[#89917A]/50">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#161819]/[0.06] pb-3">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#4b523f] font-medium">
                Active Stocktake &middot; {locMap.get(activeStocktake.location_id)?.name}
              </div>
              <div className="text-xs text-[#5C5E5B] mt-0.5">
                Enter physical counts below. Stock balances are only updated when you confirm.
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                await onConfirmStocktake(activeStocktake.id);
                setActiveStocktakeId(null);
              }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 av-btn-primary text-xs cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Confirm Stocktake
            </button>
          </div>

          <div className="divide-y divide-[#161819]/[0.06] av-card-muted">
            {activeLines.map((line) => {
              const it = itemMap.get(line.item_id);
              const diff = line.counted_qty - line.expected_qty;
              return (
                <div key={line.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-[#161819] truncate">{it?.name ?? 'Item'}</div>
                    <div className="text-[11px] text-[#848682] tabular-nums">
                      Expected: {line.expected_qty} &middot; Discrepancy:{' '}
                      <span className={diff === 0 ? 'text-[#4b523f]' : 'text-amber-700 font-semibold'}>
                        {diff > 0 ? `+${diff}` : diff}
                      </span>
                    </div>
                  </div>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={line.counted_qty}
                    onChange={(e) =>
                      void onUpsertLine(
                        activeStocktake.id,
                        line.item_id,
                        line.expected_qty,
                        Math.max(0, Number(e.target.value))
                      )
                    }
                    className="w-20 min-h-[40px] av-input px-2 text-center text-sm tabular-nums"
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
              {items.map((it) => (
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
              onClick={async () => {
                if (!addLineItemId) return;
                await onUpsertLine(activeStocktake.id, addLineItemId, 0, addLineCount);
                setAddLineItemId('');
                setAddLineCount(0);
              }}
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
              await onAdjustStock({
                item_id: adjItemId,
                location_id: selectedLocId,
                new_qty: adjNewQty,
                min_stock_level: adjMinLevel,
                reason: adjReason,
                notes: adjNotes.trim() || undefined,
              });
              setAdjOpen(false);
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
                onChange={(e) => setAdjItemId(e.target.value)}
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
