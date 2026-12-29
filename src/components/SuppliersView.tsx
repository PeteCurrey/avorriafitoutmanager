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
      <div className="border-b border-[#292C2D] pb-4">
        <h1 className="text-xl font-semibold text-[#F4F4F0] tracking-tight">Suppliers Directory</h1>
        <p className="text-xs text-[#F4F4F0]/55 mt-1">
          Trade accounts, websites, and purchasing references (never store passwords).
        </p>
      </div>

      <form onSubmit={handleSubmit} className="border border-[#292C2D] bg-[#202324] p-4 space-y-3">
        <div className="text-[11px] uppercase tracking-wider text-[#89917A]">
          {editingId ? 'Edit Supplier' : 'Add Supplier'}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Supplier name *"
            className="bg-[#161819] border border-[#292C2D] px-3 py-1.5 text-xs text-[#F4F4F0]"
          />
          <input
            type="url"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="Website (https://...)"
            className="bg-[#161819] border border-[#292C2D] px-3 py-1.5 text-xs text-[#F4F4F0]"
          />
          <input
            type="text"
            value={accountRef}
            onChange={(e) => setAccountRef(e.target.value)}
            placeholder="Account reference (no passwords)"
            className="bg-[#161819] border border-[#292C2D] px-3 py-1.5 text-xs text-[#F4F4F0]"
          />
          <input
            type="text"
            value={contactInfo}
            onChange={(e) => setContactInfo(e.target.value)}
            placeholder="Contact email / phone"
            className="bg-[#161819] border border-[#292C2D] px-3 py-1.5 text-xs text-[#F4F4F0]"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Purchasing notes, trade terms, carriage thresholds…"
            className="flex-1 bg-[#161819] border border-[#292C2D] px-3 py-1.5 text-xs text-[#F4F4F0]"
          />
          <div className="flex gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-1.5 border border-[#292C2D] text-xs uppercase text-[#F4F4F0]/75 cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#89917A] hover:bg-[#97a087] text-[#161819] text-xs font-semibold uppercase tracking-wider cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {editingId ? 'Save Supplier' : 'Add Supplier'}
            </button>
          </div>
        </div>
      </form>

      {suppliers.length === 0 ? (
        <div className="border border-[#292C2D] bg-[#202324] p-8 text-center text-xs text-[#F4F4F0]/55">
          No suppliers added yet. Add trade suppliers above and assign them to inventory items.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {suppliers.map((s) => {
            const linkedItems = items.filter((i) => i.supplier_id === s.id);
            return (
              <div key={s.id} className="border border-[#292C2D] bg-[#202324] p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-medium text-[#F4F4F0]">{s.name}</h2>
                    {s.website && (
                      <a
                        href={s.website}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-[#89917A] hover:underline mt-0.5"
                      >
                        {s.website} <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(s)}
                      className="px-2 py-1 border border-[#292C2D] text-[11px] text-[#F4F4F0]/80 hover:border-[#89917A] cursor-pointer"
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
                        className="px-2 py-1 bg-rose-600 text-white text-[10px] uppercase cursor-pointer"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(s.id)}
                        className="p-1 border border-[#292C2D] hover:border-rose-500/60 text-[#F4F4F0]/55 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="text-xs text-[#F4F4F0]/65 space-y-1 pt-1">
                  {s.account_reference && <div>Account Ref: {s.account_reference}</div>}
                  {s.contact_info && <div>Contact: {s.contact_info}</div>}
                  {s.purchasing_notes && <div className="text-[#F4F4F0]/50">{s.purchasing_notes}</div>}
                </div>

                <div className="pt-2 border-t border-[#292C2D] text-[11px] text-[#89917A] tabular-nums">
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
