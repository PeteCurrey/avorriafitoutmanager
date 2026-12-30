import { useState } from 'react';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import type { FitoutItem, FitoutSupplier } from '../types/fitout';

interface SuppliersViewProps {
  suppliers: FitoutSupplier[];
  items: FitoutItem[];
  onCreateSupplier: (payload: Partial<FitoutSupplier>) => Promise<void>;
  onUpdateSupplier: (id: string, patch: Partial<FitoutSupplier>) => Promise<void>;
  onDeleteSupplier: (id: string) => Promise<void>;
}

export function SuppliersView({
  suppliers,
  items,
  onCreateSupplier,
  onUpdateSupplier,
  onDeleteSupplier,
}: SuppliersViewProps) {
  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [accountRef, setAccountRef] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [notes, setNotes] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const resetForm = () => {
    setName('');
    setWebsite('');
    setAccountRef('');
    setContactInfo('');
    setNotes('');
    setEditingId(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      website: website.trim() || null,
      account_reference: accountRef.trim() || null,
      contact_info: contactInfo.trim() || null,
      purchasing_notes: notes.trim() || null,
    };
    if (editingId) {
      await onUpdateSupplier(editingId, payload);
    } else {
      await onCreateSupplier(payload);
    }
    resetForm();
  };

  const startEdit = (s: FitoutSupplier) => {
    setEditingId(s.id);
    setName(s.name);
    setWebsite(s.website ?? '');
    setAccountRef(s.account_reference ?? '');
    setContactInfo(s.contact_info ?? '');
    setNotes(s.purchasing_notes ?? '');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl av-heading">Suppliers Directory</h1>
        <p className="text-xs text-[#848682] mt-0.5">
          Trade accounts, websites, and purchasing references (never store passwords).
        </p>
      </div>

      <form onSubmit={handleSubmit} className="av-card p-5 space-y-3">
        <div className="text-xs font-medium text-[#161819]">
          {editingId ? 'Edit Supplier' : 'Add Supplier'}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Supplier name *"
            className="min-h-[42px] av-input px-3 text-xs"
          />
          <input
            type="url"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="Website (https://...)"
            className="min-h-[42px] av-input px-3 text-xs"
          />
          <input
            type="text"
            value={accountRef}
            onChange={(e) => setAccountRef(e.target.value)}
            placeholder="Account reference (no passwords)"
            className="min-h-[42px] av-input px-3 text-xs"
          />
          <input
            type="text"
            value={contactInfo}
            onChange={(e) => setContactInfo(e.target.value)}
            placeholder="Contact email / phone"
            className="min-h-[42px] av-input px-3 text-xs"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Purchasing notes, trade terms, carriage thresholds…"
            className="flex-1 min-h-[42px] av-input px-3 text-xs"
          />
          <div className="flex gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[42px] px-4 av-btn-secondary text-xs cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 min-h-[42px] px-5 av-btn-primary text-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {editingId ? 'Save Supplier' : 'Add Supplier'}
            </button>
          </div>
        </div>
      </form>

      {suppliers.length === 0 ? (
        <div className="av-card p-8 text-center text-xs text-[#848682]">
          No suppliers added yet. Add trade suppliers above and assign them to inventory items.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {suppliers.map((s) => {
            const linkedItems = items.filter((i) => i.supplier_id === s.id);
            return (
              <div key={s.id} className="av-card p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-medium text-[#161819]">{s.name}</h2>
                    {s.website && (
                      <a
                        href={s.website}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-[#4b523f] hover:underline mt-0.5"
                      >
                        {s.website} <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(s)}
                      className="px-3 py-1 av-btn-secondary text-[11px] cursor-pointer"
                    >
                      Edit
                    </button>
                    {confirmDeleteId === s.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          void onDeleteSupplier(s.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-[10px] cursor-pointer"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(s.id)}
                        className="w-7 h-7 rounded-full border border-[#DEDEDA] bg-white flex items-center justify-center text-[#848682] hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="text-xs text-[#5C5E5B] space-y-1 pt-1">
                  {s.account_reference && <div>Account Ref: {s.account_reference}</div>}
                  {s.contact_info && <div>Contact: {s.contact_info}</div>}
                  {s.purchasing_notes && <div className="text-[#848682]">{s.purchasing_notes}</div>}
                </div>

                <div className="pt-2.5 border-t border-[#161819]/[0.06] text-[11px] text-[#4b523f] font-medium tabular-nums">
                  {linkedItems.length} linked inventory {linkedItems.length === 1 ? 'item' : 'items'}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
