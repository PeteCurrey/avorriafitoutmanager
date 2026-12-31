import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, History, Plus, Truck, X } from 'lucide-react';
import { errorMessage } from '../lib/errors';
import { OWNER_EMAIL } from '../lib/supabase';
import type {
  FitoutAsset,
  FitoutItem,
  FitoutLocation,
  FitoutLocationStock,
  FitoutMovementHistory,
  FitoutTransfer,
  FitoutTransferItem,
  TransferStatus,
} from '../types/fitout';
import { TransferStatusBadge } from './Badges';

interface TransfersViewProps {
  locations: FitoutLocation[];
  assets: FitoutAsset[];
  items: FitoutItem[];
  locationStock: FitoutLocationStock[];
  transfers: FitoutTransfer[];
  transferItems: FitoutTransferItem[];
  movements: FitoutMovementHistory[];
  presetSourceLocationId?: string | null;
  presetAssetId?: string | null;
  openCreateSignal?: number;
  onCreateTransfer: (payload: {
    source_location_id: string;
    destination_location_id: string;
    carried_out_by?: string;
    notes?: string;
    executeNow?: boolean;
    lines: Array<{ asset_id?: string | null; item_id?: string | null; quantity: number; notes?: string }>;
  }) => Promise<void>;
  onExecuteTransfer: (
    transferId: string,
    targetStatus: Exclude<TransferStatus, 'draft'>,
    responsiblePerson?: string
  ) => Promise<void>;
}

export function TransfersView({
  locations,
  assets,
  items,
  locationStock,
  transfers,
  transferItems,
  movements,
  presetSourceLocationId,
  presetAssetId,
  openCreateSignal = 0,
  onCreateTransfer,
  onExecuteTransfer,
}: TransfersViewProps) {
  const [tab, setTab] = useState<'transfers' | 'history'>('transfers');
  const [modalOpen, setModalOpen] = useState(Boolean(presetSourceLocationId || presetAssetId));

  const presetAsset = presetAssetId ? assets.find((a) => a.id === presetAssetId) : undefined;
  const [sourceLocId, setSourceLocId] = useState(
    presetSourceLocationId || presetAsset?.current_location_id || locations[0]?.id || ''
  );
  const [destLocId, setDestLocId] = useState(
    locations.find((l) => l.id !== (presetSourceLocationId || presetAsset?.current_location_id))?.id || ''
  );
  const [carriedBy, setCarriedBy] = useState(OWNER_EMAIL);
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<
    Array<{ asset_id?: string | null; item_id?: string | null; quantity: number }>
  >(presetAsset ? [{ asset_id: presetAsset.id, quantity: 1 }] : []);

  const [selectedAssetToAdd, setSelectedAssetToAdd] = useState('');
  const [selectedItemToAdd, setSelectedItemToAdd] = useState('');
  const [itemQtyToAdd, setItemQtyToAdd] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (openCreateSignal > 0) {
      setFormError(null);
      setLines([]);
      setModalOpen(true);
    }
  }, [openCreateSignal]);

  const locMap = useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);
  const assetMap = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);
  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const sourceAssets = useMemo(
    () =>
      assets.filter(
        (a) =>
          a.current_location_id === sourceLocId &&
          a.status !== 'lost' &&
          a.status !== 'retired' &&
          a.status !== 'disposed' &&
          !lines.some((l) => l.asset_id === a.id)
      ),
    [assets, sourceLocId, lines]
  );

  const sourceStock = useMemo(
    () => locationStock.filter((s) => s.location_id === sourceLocId && s.quantity_on_hand > 0),
    [locationStock, sourceLocId]
  );

  const addAssetLine = () => {
    if (!selectedAssetToAdd) return;
    setLines((prev) => [...prev, { asset_id: selectedAssetToAdd, quantity: 1 }]);
    setSelectedAssetToAdd('');
  };

  const addItemLine = () => {
    if (!selectedItemToAdd) return;
    const avail =
      sourceStock.find((s) => s.item_id === selectedItemToAdd)?.quantity_on_hand ?? 0;
    if (itemQtyToAdd > avail) {
      setFormError(`Only ${avail} units available at the source location.`);
      return;
    }
    setFormError(null);
    setLines((prev) => [
      ...prev,
      { item_id: selectedItemToAdd, quantity: Math.max(1, itemQtyToAdd) },
    ]);
    setSelectedItemToAdd('');
    setItemQtyToAdd(1);
  };

  const handleSubmit = async (executeNow: boolean) => {
    setFormError(null);
    if (!sourceLocId || !destLocId) {
      setFormError('Select both source and destination locations.');
      return;
    }
    if (sourceLocId === destLocId) {
      setFormError('Source and destination locations must be different.');
      return;
    }
    if (lines.length === 0) {
      setFormError('Add at least one asset or stock item to transfer.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateTransfer({
        source_location_id: sourceLocId,
        destination_location_id: destLocId,
        carried_out_by: carriedBy.trim() || OWNER_EMAIL,
        notes: notes.trim() || undefined,
        executeNow,
        lines,
      });
      setModalOpen(false);
      setLines([]);
      setNotes('');
    } catch (err) {
      setFormError(errorMessage(err, 'Transfer failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl av-heading">Transfers &amp; Movements</h1>
          <p className="text-xs text-[#848682] mt-0.5">
            Move assets &amp; bulk stock between warehouses, vans, and storage areas.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setLines([]);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 av-btn-primary text-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Transfer
        </button>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-full bg-[#F0F0ED] border border-[#161819]/[0.06]">
        <button
          type="button"
          onClick={() => setTab('transfers')}
          className={`px-4 py-1.5 rounded-full text-xs cursor-pointer ${
            tab === 'transfers' ? 'bg-[#161819] text-white' : 'text-[#5C5E5B]'
          }`}
        >
          Transfers ({transfers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs cursor-pointer ${
            tab === 'history' ? 'bg-[#161819] text-white' : 'text-[#5C5E5B]'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Movement History ({movements.length})
        </button>
      </div>

      {tab === 'transfers' ? (
        transfers.length === 0 ? (
          <div className="av-card p-8 text-center text-xs text-[#848682]">
            No transfers recorded yet. Tap &ldquo;New Transfer&rdquo; to move equipment or stock.
          </div>
        ) : (
          <div className="space-y-3">
            {transfers.map((t) => {
              const tLines = transferItems.filter((l) => l.transfer_id === t.id);
              const src = locMap.get(t.source_location_id);
              const dst = locMap.get(t.destination_location_id);
              return (
                <div key={t.id} className="av-card p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono text-[#848682]">{t.transfer_ref}</div>
                      <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-[#161819] mt-0.5">
                        <span>{src?.name ?? 'Unknown'}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#89917A]" />
                        <span>{dst?.name ?? 'Unknown'}</span>
                      </div>
                      <div className="text-[11px] text-[#848682] mt-0.5">
                        {t.carried_out_by ?? '—'} &middot; {new Date(t.created_at).toLocaleString('en-GB')}
                      </div>
                    </div>
                    <TransferStatusBadge status={t.status} />
                  </div>

                  <div className="border-t border-[#161819]/[0.06] pt-2.5 space-y-1 text-xs">
                    {tLines.map((l) => {
                      const a = l.asset_id ? assetMap.get(l.asset_id) : undefined;
                      const it = l.item_id ? itemMap.get(l.item_id) : undefined;
                      return (
                        <div key={l.id} className="flex justify-between text-[#161819]">
                          <span>
                            {a ? `${a.name} (${a.asset_tag})` : it ? it.name : 'Line item'}
                          </span>
                          <span className="tabular-nums text-[#4b523f] font-medium">×{l.quantity}</span>
                        </div>
                      );
                    })}
                  </div>

                  {(t.status === 'draft' || t.status === 'in_transit') && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-[#161819]/[0.06]">
                      {t.status === 'draft' && (
                        <button
                          type="button"
                          onClick={() => void onExecuteTransfer(t.id, 'in_transit')}
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 av-btn-secondary text-xs cursor-pointer"
                        >
                          <Truck className="w-3.5 h-3.5 text-amber-600" />
                          Mark In Transit
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void onExecuteTransfer(t.id, 'completed')}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-4 av-btn-primary text-xs cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Complete Transfer
                      </button>
                      <button
                        type="button"
                        onClick={() => void onExecuteTransfer(t.id, 'cancelled')}
                        className="min-h-[38px] px-3.5 rounded-full border border-rose-500/30 bg-rose-500/10 text-xs text-rose-700 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="av-card divide-y divide-[#161819]/[0.06]">
          {movements.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#848682]">No movement history recorded yet.</div>
          ) : (
            movements.map((m) => {
              const a = m.asset_id ? assetMap.get(m.asset_id) : undefined;
              const it = m.item_id ? itemMap.get(m.item_id) : undefined;
              return (
                <div key={m.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-xs">
                  <div>
                    <div className="font-medium text-[#161819]">
                      {a ? `${a.name} (${a.asset_tag})` : it ? it.name : 'Item'} &middot; Qty {m.quantity}
                    </div>
                    <div className="text-[#5C5E5B]">
                      {m.source_location_id ? locMap.get(m.source_location_id)?.name : '—'} →{' '}
                      {m.destination_location_id ? locMap.get(m.destination_location_id)?.name : '—'}
                    </div>
                    <div className="text-[11px] text-[#848682]">
                      {m.transfer_ref ?? m.movement_type} &middot; {m.responsible_person ?? '—'}
                      {m.notes ? ` · ${m.notes}` : ''}
                    </div>
                  </div>
                  <div className="text-[11px] text-[#848682] tabular-nums shrink-0">
                    {new Date(m.occurred_at).toLocaleString('en-GB')}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* New Transfer Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <div className="fixed inset-0 bg-black/35 backdrop-blur-[1px]" onClick={() => setModalOpen(false)} />
          <div className="relative z-10 w-full sm:max-w-xl bg-[#F8F8F6] border border-[#DEDEDA] rounded-t-2xl sm:rounded-2xl max-h-[92vh] flex flex-col shadow-xl pb-[env(safe-area-inset-bottom)]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#161819]/[0.06]">
              <h2 className="text-sm font-medium text-[#161819]">New Asset / Stock Transfer</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="w-8 h-8 rounded-full bg-[#F0F0ED] flex items-center justify-center text-[#5C5E5B]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {formError && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-800">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase text-[#848682] mb-1">Source Location</label>
                  <select
                    value={sourceLocId}
                    onChange={(e) => {
                      setSourceLocId(e.target.value);
                      setLines([]);
                    }}
                    className="w-full min-h-[42px] av-input px-3 text-sm"
                  >
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name} ({l.reference_code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] uppercase text-[#848682] mb-1">Destination Location</label>
                  <select
                    value={destLocId}
                    onChange={(e) => setDestLocId(e.target.value)}
                    className="w-full min-h-[42px] av-input px-3 text-sm"
                  >
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name} ({l.reference_code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="av-card-muted p-3.5 space-y-2.5">
                <div className="text-[11px] uppercase tracking-wider text-[#5C5E5B]">
                  Add Individual Asset from Source
                </div>
                <div className="flex gap-2">
                  <select
                    value={selectedAssetToAdd}
                    onChange={(e) => setSelectedAssetToAdd(e.target.value)}
                    className="flex-1 min-h-[40px] av-input px-2.5 text-xs"
                  >
                    <option value="">Select asset at source…</option>
                    {sourceAssets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.asset_tag})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={addAssetLine}
                    className="min-h-[40px] px-4 av-btn-primary text-xs cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="av-card-muted p-3.5 space-y-2.5">
                <div className="text-[11px] uppercase tracking-wider text-[#5C5E5B]">
                  Add Bulk Stock from Source
                </div>
                <div className="flex gap-2">
                  <select
                    value={selectedItemToAdd}
                    onChange={(e) => setSelectedItemToAdd(e.target.value)}
                    className="flex-1 min-h-[40px] av-input px-2.5 text-xs"
                  >
                    <option value="">Select stock item at source…</option>
                    {sourceStock.map((s) => {
                      const it = itemMap.get(s.item_id);
                      return (
                        <option key={s.id} value={s.item_id}>
                          {it?.name ?? 'Item'} (Avail: {s.quantity_on_hand})
                        </option>
                      );
                    })}
                  </select>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={itemQtyToAdd}
                    onChange={(e) => setItemQtyToAdd(Math.max(1, Number(e.target.value)))}
                    className="w-16 min-h-[40px] av-input px-2 text-center text-xs tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={addItemLine}
                    className="min-h-[40px] px-4 av-btn-primary text-xs cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>

              {lines.length > 0 && (
                <div className="av-card-muted divide-y divide-[#161819]/[0.06]">
                  {lines.map((l, idx) => {
                    const a = l.asset_id ? assetMap.get(l.asset_id) : undefined;
                    const it = l.item_id ? itemMap.get(l.item_id) : undefined;
                    return (
                      <div key={idx} className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                        <span className="text-[#161819]">
                          {a ? `${a.name} (${a.asset_tag})` : it ? `${it.name} (×${l.quantity})` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-rose-600 text-[11px] cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={carriedBy}
                  onChange={(e) => setCarriedBy(e.target.value)}
                  placeholder="Carried out by"
                  className="min-h-[42px] av-input px-3 text-sm"
                />
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Transfer notes"
                  className="min-h-[42px] av-input px-3 text-sm"
                />
              </div>
            </div>

            <div className="flex gap-2.5 px-5 py-3.5 border-t border-[#161819]/[0.06] bg-[#F0F0ED]">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit(false)}
                className="flex-1 min-h-[44px] av-btn-secondary text-xs cursor-pointer"
              >
                Save Draft
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit(true)}
                className="flex-1 min-h-[44px] av-btn-primary text-xs cursor-pointer"
              >
                {submitting ? 'Processing…' : 'Complete Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
