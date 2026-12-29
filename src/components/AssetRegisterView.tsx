import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Camera,
  FileText,
  Plus,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  formatGBP,
  type AssetCondition,
  type AssetStatus,
  type DocumentType,
  type FitoutAsset,
  type FitoutAssetDocument,
  type FitoutAssetMaintenance,
  type FitoutCategory,
  type FitoutLocation,
  type FitoutMovementHistory,
  type FitoutSupplier,
  type MaintenanceType,
} from '../types/fitout';
import { AssetConditionBadge, AssetStatusBadge } from './Badges';

interface AssetRegisterViewProps {
  assets: FitoutAsset[];
  locations: FitoutLocation[];
  categories: FitoutCategory[];
  suppliers: FitoutSupplier[];
  maintenance: FitoutAssetMaintenance[];
  documents: FitoutAssetDocument[];
  movements: FitoutMovementHistory[];
  selectedAssetId: string | null;
  onSelectAssetId: (id: string | null) => void;
  onCreateAsset: (payload: Partial<FitoutAsset>) => Promise<void>;
  onUpdateAsset: (id: string, patch: Partial<FitoutAsset>) => Promise<void>;
  onDeleteAsset: (id: string) => Promise<void>;
  onRecordMaintenance: (payload: Partial<FitoutAssetMaintenance>) => Promise<void>;
  onAddDocument: (payload: Partial<FitoutAssetDocument>) => Promise<void>;
  onDeleteDocument: (id: string) => Promise<void>;
  onStartTransferAsset: (assetId: string) => void;
}

export function AssetRegisterView({
  assets,
  locations,
  categories,
  suppliers,
  maintenance,
  documents,
  movements,
  selectedAssetId,
  onSelectAssetId,
  onCreateAsset,
  onUpdateAsset,
  onDeleteAsset,
  onRecordMaintenance,
  onAddDocument,
  onDeleteDocument,
  onStartTransferAsset,
}: AssetRegisterViewProps) {
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [conditionFilter, setConditionFilter] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<FitoutAsset | null>(null);
  const [name, setName] = useState('');
  const [assetTag, setAssetTag] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [model, setModel] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [locationId, setLocationId] = useState('');
  const [assignedPerson, setAssignedPerson] = useState('');
  const [status, setStatus] = useState<AssetStatus>('available');
  const [condition, setCondition] = useState<AssetCondition>('new');
  const [purchaseCost, setPurchaseCost] = useState('');
  const [estimatedVal, setEstimatedVal] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [warrantyExpiry, setWarrantyExpiry] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [inspectionDays, setInspectionDays] = useState('365');
  const [nextInspection, setNextInspection] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Maintenance & Document quick forms
  const [maintType, setMaintType] = useState<MaintenanceType>('inspection');
  const [maintDate, setMaintDate] = useState(new Date().toISOString().slice(0, 10));
  const [maintNextDate, setMaintNextDate] = useState('');
  const [maintCost, setMaintCost] = useState('');
  const [maintNotes, setMaintNotes] = useState('');

  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState<DocumentType>('receipt');
  const [docUrl, setDocUrl] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const locMap = useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (locationFilter && a.current_location_id !== locationFilter) return false;
      if (statusFilter && a.status !== statusFilter) return false;
      if (conditionFilter && a.condition !== conditionFilter) return false;
      if (q) {
        const hay = [a.name, a.asset_tag, a.manufacturer, a.model, a.serial_number, a.qr_code]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assets, search, locationFilter, statusFilter, conditionFilter]);

  const openCreate = () => {
    setEditingAsset(null);
    setName('');
    setAssetTag(`AV-AST-${String(assets.length + 1).padStart(4, '0')}`);
    setCategoryId(categories[0]?.id ?? '');
    setManufacturer('');
    setModel('');
    setSerialNumber('');
    setLocationId(locations[0]?.id ?? '');
    setAssignedPerson('Peter Currey');
    setStatus('available');
    setCondition('new');
    setPurchaseCost('');
    setEstimatedVal('');
    setPurchaseDate(new Date().toISOString().slice(0, 10));
    setWarrantyExpiry('');
    setSupplierId('');
    setInspectionDays('365');
    setNextInspection('');
    setImageUrl('');
    setNotes('');
    setFormOpen(true);
  };

  const openEdit = (a: FitoutAsset) => {
    setEditingAsset(a);
    setName(a.name);
    setAssetTag(a.asset_tag);
    setCategoryId(a.category_id ?? '');
    setManufacturer(a.manufacturer ?? '');
    setModel(a.model ?? '');
    setSerialNumber(a.serial_number ?? '');
    setLocationId(a.current_location_id ?? '');
    setAssignedPerson(a.assigned_person ?? '');
    setStatus(a.status);
    setCondition(a.condition);
    setPurchaseCost(a.purchase_cost !== null ? String(a.purchase_cost) : '');
    setEstimatedVal(a.current_estimated_value !== null ? String(a.current_estimated_value) : '');
    setPurchaseDate(a.purchase_date ?? '');
    setWarrantyExpiry(a.warranty_expiry ?? '');
    setSupplierId(a.supplier_id ?? '');
    setInspectionDays(a.inspection_frequency_days ? String(a.inspection_frequency_days) : '');
    setNextInspection(a.next_inspection_date ?? '');
    setImageUrl(a.image_url ?? '');
    setNotes(a.notes ?? '');
    setFormOpen(true);
  };

  const handlePhotoCapture = (e: React.ChangeEvent<HTMLInputElement>, assetId?: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const maxDim = 800;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (assetId) {
          await onUpdateAsset(assetId, { image_url: dataUrl });
        } else {
          setImageUrl(dataUrl);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload: Partial<FitoutAsset> = {
        name: name.trim(),
        asset_tag: assetTag.trim().toUpperCase(),
        category_id: categoryId || null,
        manufacturer: manufacturer.trim() || null,
        model: model.trim() || null,
        serial_number: serialNumber.trim() || null,
        current_location_id: locationId || null,
        assigned_person: assignedPerson.trim() || null,
        status,
        condition,
        purchase_cost: purchaseCost !== '' ? Number(purchaseCost) : null,
        current_estimated_value:
          estimatedVal !== '' ? Number(estimatedVal) : purchaseCost !== '' ? Number(purchaseCost) : null,
        purchase_date: purchaseDate || null,
        warranty_expiry: warrantyExpiry || null,
        supplier_id: supplierId || null,
        inspection_frequency_days: inspectionDays ? Number(inspectionDays) : null,
        next_inspection_date: nextInspection || null,
        image_url: imageUrl || null,
        notes: notes.trim() || null,
      };
      if (editingAsset) {
        await onUpdateAsset(editingAsset.id, payload);
      } else {
        await onCreateAsset(payload);
      }
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const activeAsset = selectedAssetId ? assets.find((a) => a.id === selectedAssetId) ?? null : null;

  // Asset Detail Screen
  if (activeAsset) {
    const assetMaint = maintenance.filter((m) => m.asset_id === activeAsset.id);
    const assetDocs = documents.filter((d) => d.asset_id === activeAsset.id);
    const assetMovements = movements.filter((m) => m.asset_id === activeAsset.id);
    const currentLoc = activeAsset.current_location_id
      ? locMap.get(activeAsset.current_location_id)
      : undefined;

    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#292C2D] pb-4">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => {
                onSelectAssetId(null);
                setConfirmDelete(false);
              }}
              className="w-10 h-10 flex items-center justify-center border border-[#292C2D] bg-[#202324] text-[#F4F4F0] shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono text-[#89917A]">{activeAsset.asset_tag}</span>
                <AssetStatusBadge status={activeAsset.status} />
                <AssetConditionBadge condition={activeAsset.condition} />
              </div>
              <h1 className="text-lg sm:text-xl font-semibold text-[#F4F4F0] mt-1">
                {activeAsset.name}
              </h1>
              <p className="text-xs text-[#F4F4F0]/55 mt-0.5">
                {activeAsset.manufacturer ?? '—'} {activeAsset.model ?? ''}
                {activeAsset.serial_number ? ` · S/N: ${activeAsset.serial_number}` : ''}
                {activeAsset.qr_code ? ` · QR: ${activeAsset.qr_code}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onStartTransferAsset(activeAsset.id)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 bg-[#89917A] text-[#161819] text-xs font-semibold uppercase tracking-wider cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Transfer Asset
            </button>
            <button
              type="button"
              onClick={() => openEdit(activeAsset)}
              className="min-h-[40px] px-3 border border-[#292C2D] bg-[#202324] text-xs uppercase tracking-wider text-[#F4F4F0] cursor-pointer"
            >
              Edit
            </button>
            {confirmDelete ? (
              <button
                type="button"
                onClick={async () => {
                  await onDeleteAsset(activeAsset.id);
                  onSelectAssetId(null);
                }}
                className="min-h-[40px] px-3 bg-rose-600 text-white text-xs uppercase tracking-wider cursor-pointer"
              >
                Confirm Delete
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="min-h-[40px] px-3 border border-[#292C2D] text-xs text-rose-300 cursor-pointer"
              >
                Delete
              </button>
            )}
          </div>
        </div>

        {/* Custody, Location & Valuation */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="border border-[#292C2D] bg-[#202324] p-4 space-y-2">
            <div className="text-[11px] uppercase tracking-wider text-[#89917A]">
              Physical Location &amp; Custody
            </div>
            <div className="text-sm font-medium text-[#F4F4F0]">
              {currentLoc ? `${currentLoc.name} (${currentLoc.reference_code})` : 'Unassigned'}
            </div>
            <div className="text-xs text-[#F4F4F0]/60">
              Assigned Person: {activeAsset.assigned_person ?? 'Unassigned'}
            </div>
            <div className="pt-2 flex gap-2">
              <select
                value={activeAsset.status}
                onChange={(e) => void onUpdateAsset(activeAsset.id, { status: e.target.value as AssetStatus })}
                className="flex-1 min-h-[38px] bg-[#161819] border border-[#292C2D] px-2 text-xs text-[#F4F4F0]"
              >
                <option value="in_stock">In Stock</option>
                <option value="available">Available</option>
                <option value="assigned">Assigned</option>
                <option value="under_maintenance">Under Maintenance</option>
                <option value="awaiting_repair">Awaiting Repair</option>
                <option value="lost">Lost</option>
                <option value="retired">Retired</option>
                <option value="disposed">Disposed</option>
              </select>
              <select
                value={activeAsset.condition}
                onChange={(e) =>
                  void onUpdateAsset(activeAsset.id, { condition: e.target.value as AssetCondition })
                }
                className="flex-1 min-h-[38px] bg-[#161819] border border-[#292C2D] px-2 text-xs text-[#F4F4F0]"
              >
                <option value="new">New</option>
                <option value="excellent">Excellent</option>
                <option value="good">Good</option>
                <option value="fair">Fair</option>
                <option value="poor">Poor</option>
                <option value="damaged">Damaged</option>
              </select>
            </div>
          </div>

          <div className="border border-[#292C2D] bg-[#202324] p-4 space-y-1.5 text-xs">
            <div className="text-[11px] uppercase tracking-wider text-[#89917A]">
              Valuation &amp; Purchase
            </div>
            <div className="flex justify-between">
              <span className="text-[#F4F4F0]/55">Purchase Cost</span>
              <span className="tabular-nums font-medium">{formatGBP(activeAsset.purchase_cost)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#F4F4F0]/55">Current Est. Value</span>
              <span className="tabular-nums font-medium text-[#89917A]">
                {formatGBP(activeAsset.current_estimated_value)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#F4F4F0]/55">Purchased</span>
              <span>{activeAsset.purchase_date ?? '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#F4F4F0]/55">Warranty Expiry</span>
              <span>{activeAsset.warranty_expiry ?? '—'}</span>
            </div>
          </div>

          <div className="border border-[#292C2D] bg-[#202324] p-4 space-y-2.5">
            <div className="text-[11px] uppercase tracking-wider text-[#89917A]">
              Asset Photograph
            </div>
            {activeAsset.image_url ? (
              <img
                src={activeAsset.image_url}
                alt={activeAsset.name}
                className="w-full h-32 object-cover border border-[#292C2D]"
              />
            ) : (
              <div className="h-24 bg-[#161819] border border-[#292C2D] flex items-center justify-center text-xs text-[#F4F4F0]/40">
                No photograph
              </div>
            )}
            <label className="inline-flex items-center justify-center gap-1.5 w-full min-h-[38px] border border-[#292C2D] bg-[#161819] text-xs text-[#F4F4F0]/80 cursor-pointer">
              <Camera className="w-3.5 h-3.5 text-[#89917A]" />
              <span>Take / Upload Photo</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => handlePhotoCapture(e, activeAsset.id)}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Maintenance & Inspections + Documents */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="border border-[#292C2D] bg-[#202324] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-[#89917A]" />
                <h2 className="text-xs font-semibold uppercase tracking-wider">
                  Maintenance &amp; Inspections ({assetMaint.length})
                </h2>
              </div>
              {activeAsset.next_inspection_date && (
                <span className="text-[11px] text-[#89917A]">
                  Next due: {activeAsset.next_inspection_date}
                </span>
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await onRecordMaintenance({
                  asset_id: activeAsset.id,
                  maintenance_type: maintType,
                  performed_date: maintDate,
                  next_due_date: maintNextDate || null,
                  cost: maintCost ? Number(maintCost) : null,
                  status: 'completed',
                  notes: maintNotes.trim() || null,
                });
                setMaintNotes('');
                setMaintCost('');
              }}
              className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#161819] border border-[#292C2D] p-3"
            >
              <select
                value={maintType}
                onChange={(e) => setMaintType(e.target.value as MaintenanceType)}
                className="min-h-[38px] bg-[#202324] border border-[#292C2D] px-2 text-xs text-[#F4F4F0]"
              >
                <option value="inspection">Inspection</option>
                <option value="calibration">Calibration</option>
                <option value="service">Service</option>
                <option value="repair">Repair</option>
              </select>
              <input
                type="date"
                value={maintDate}
                onChange={(e) => setMaintDate(e.target.value)}
                className="min-h-[38px] bg-[#202324] border border-[#292C2D] px-2 text-xs text-[#F4F4F0]"
              />
              <input
                type="date"
                value={maintNextDate}
                onChange={(e) => setMaintNextDate(e.target.value)}
                title="Next due date"
                className="min-h-[38px] bg-[#202324] border border-[#292C2D] px-2 text-xs text-[#F4F4F0]"
              />
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                value={maintCost}
                onChange={(e) => setMaintCost(e.target.value)}
                placeholder="Cost £"
                className="min-h-[38px] bg-[#202324] border border-[#292C2D] px-2 text-xs text-[#F4F4F0]"
              />
              <input
                type="text"
                value={maintNotes}
                onChange={(e) => setMaintNotes(e.target.value)}
                placeholder="Inspection / calibration notes…"
                className="col-span-2 sm:col-span-3 min-h-[38px] bg-[#202324] border border-[#292C2D] px-2.5 text-xs text-[#F4F4F0]"
              />
              <button
                type="submit"
                className="col-span-2 sm:col-span-1 min-h-[38px] bg-[#89917A] text-[#161819] text-xs font-semibold uppercase cursor-pointer"
              >
                Log
              </button>
            </form>

            <div className="divide-y divide-[#292C2D] max-h-56 overflow-y-auto">
              {assetMaint.map((m) => (
                <div key={m.id} className="py-2 text-xs flex justify-between gap-2">
                  <div>
                    <div className="font-medium capitalize text-[#F4F4F0]">
                      {m.maintenance_type} &middot; {m.performed_date}
                    </div>
                    {m.notes && <div className="text-[11px] text-[#F4F4F0]/55">{m.notes}</div>}
                  </div>
                  <div className="text-right tabular-nums text-[#89917A]">
                    {m.cost !== null ? formatGBP(m.cost) : '—'}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-[#292C2D] bg-[#202324] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#89917A]" />
              <h2 className="text-xs font-semibold uppercase tracking-wider">
                Asset Documentation ({assetDocs.length})
              </h2>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!docTitle.trim() || !docUrl.trim()) return;
                await onAddDocument({
                  asset_id: activeAsset.id,
                  title: docTitle.trim(),
                  doc_type: docType,
                  file_url: docUrl.trim(),
                });
                setDocTitle('');
                setDocUrl('');
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2 bg-[#161819] border border-[#292C2D] p-3"
            >
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="Document title *"
                className="sm:col-span-2 min-h-[38px] bg-[#202324] border border-[#292C2D] px-2.5 text-xs text-[#F4F4F0]"
              />
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocumentType)}
                className="min-h-[38px] bg-[#202324] border border-[#292C2D] px-2 text-xs text-[#F4F4F0]"
              >
                <option value="receipt">Receipt</option>
                <option value="warranty">Warranty</option>
                <option value="manual">Manual</option>
                <option value="calibration_cert">Calibration Cert</option>
                <option value="inspection_cert">Inspection Cert</option>
                <option value="service_record">Service Record</option>
                <option value="other">Other</option>
              </select>
              <button
                type="submit"
                className="min-h-[38px] bg-[#89917A] text-[#161819] text-xs font-semibold uppercase cursor-pointer"
              >
                Attach
              </button>
              <input
                type="url"
                value={docUrl}
                onChange={(e) => setDocUrl(e.target.value)}
                placeholder="Document / Receipt URL (https://...)"
                className="sm:col-span-4 min-h-[38px] bg-[#202324] border border-[#292C2D] px-2.5 text-xs text-[#F4F4F0]"
              />
            </form>

            <div className="divide-y divide-[#292C2D] max-h-56 overflow-y-auto">
              {assetDocs.map((d) => (
                <div key={d.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <a
                    href={d.file_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#89917A] hover:underline truncate"
                  >
                    {d.title} ({d.doc_type.replace('_', ' ')})
                  </a>
                  <button
                    type="button"
                    onClick={() => void onDeleteDocument(d.id)}
                    className="p-1 text-[#F4F4F0]/45 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Permanent Movement History */}
        <div className="border border-[#292C2D] bg-[#202324]">
          <div className="px-4 py-3 border-b border-[#292C2D] bg-[#161819] text-xs font-semibold uppercase tracking-wider">
            Permanent Movement History ({assetMovements.length})
          </div>
          <div className="divide-y divide-[#292C2D]">
            {assetMovements.length === 0 ? (
              <div className="p-4 text-xs text-[#F4F4F0]/50">No movement history recorded.</div>
            ) : (
              assetMovements.map((m) => (
                <div key={m.id} className="px-4 py-2.5 flex justify-between gap-3 text-xs">
                  <div>
                    <div className="text-[#F4F4F0]">
                      {m.source_location_id ? locMap.get(m.source_location_id)?.name : 'New'} →{' '}
                      {m.destination_location_id ? locMap.get(m.destination_location_id)?.name : '—'}
                    </div>
                    <div className="text-[11px] text-[#F4F4F0]/50">
                      {m.transfer_ref ?? m.movement_type} &middot; By {m.responsible_person ?? '—'}
                      {m.notes ? ` · ${m.notes}` : ''}
                    </div>
                  </div>
                  <div className="text-[11px] text-[#F4F4F0]/45 shrink-0">
                    {new Date(m.occurred_at).toLocaleString('en-GB')}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[#292C2D] pb-4">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold text-[#F4F4F0] tracking-tight">
            Asset Register
          </h1>
          <p className="text-xs text-[#F4F4F0]/55 mt-0.5">
            Individual tracked tools, serial numbers, custody, condition &amp; inspections ({filtered.length} of {assets.length}).
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 bg-[#89917A] hover:bg-[#97a087] text-[#161819] text-xs font-semibold uppercase tracking-wider cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Register Asset
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[#F4F4F0]/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tag, name, serial…"
            className="w-full min-h-[42px] bg-[#202324] border border-[#292C2D] pl-9 pr-3 text-xs text-[#F4F4F0]"
          />
        </div>
        <select
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          className="min-h-[42px] bg-[#202324] border border-[#292C2D] px-2.5 text-xs text-[#F4F4F0]"
        >
          <option value="">All Locations</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name} ({l.reference_code})
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[42px] bg-[#202324] border border-[#292C2D] px-2.5 text-xs text-[#F4F4F0]"
        >
          <option value="">All Statuses</option>
          <option value="available">Available</option>
          <option value="assigned">Assigned</option>
          <option value="in_stock">In Stock</option>
          <option value="in_transit">In Transit</option>
          <option value="under_maintenance">Under Maintenance</option>
          <option value="awaiting_repair">Awaiting Repair</option>
          <option value="lost">Lost</option>
          <option value="retired">Retired</option>
        </select>
        <select
          value={conditionFilter}
          onChange={(e) => setConditionFilter(e.target.value)}
          className="min-h-[42px] bg-[#202324] border border-[#292C2D] px-2.5 text-xs text-[#F4F4F0]"
        >
          <option value="">All Conditions</option>
          <option value="new">New</option>
          <option value="excellent">Excellent</option>
          <option value="good">Good</option>
          <option value="fair">Fair</option>
          <option value="poor">Poor</option>
          <option value="damaged">Damaged</option>
        </select>
      </div>

      {/* Asset Cards */}
      {filtered.length === 0 ? (
        <div className="border border-[#292C2D] bg-[#202324] p-8 text-center text-xs text-[#F4F4F0]/55">
          No individual assets registered matching these filters. Tap &ldquo;Register Asset&rdquo; to track serialized tools and equipment.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.map((a) => {
            const loc = a.current_location_id ? locMap.get(a.current_location_id) : undefined;
            const cat = a.category_id ? catMap.get(a.category_id) : undefined;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => onSelectAssetId(a.id)}
                className="border border-[#292C2D] bg-[#202324] active:bg-[#292C2D] hover:border-[#89917A] p-4 text-left space-y-2.5 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono text-[#89917A]">{a.asset_tag}</div>
                    <div className="text-sm font-medium text-[#F4F4F0] truncate">{a.name}</div>
                    <div className="text-xs text-[#F4F4F0]/55 truncate">
                      {a.manufacturer ?? '—'} {a.model ?? ''}
                    </div>
                  </div>
                  <AssetStatusBadge status={a.status} />
                </div>

                <div className="flex items-center justify-between text-xs pt-2 border-t border-[#292C2D]">
                  <div className="text-[#F4F4F0]/70 truncate">
                    {loc ? loc.name : 'Unassigned'}
                    {cat ? ` · ${cat.code}` : ''}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <AssetConditionBadge condition={a.condition} />
                    <span className="tabular-nums font-medium text-[#F4F4F0]">
                      {formatGBP(a.current_estimated_value ?? a.purchase_cost)}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Register / Edit Asset Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <div className="fixed inset-0 bg-black/75" onClick={() => setFormOpen(false)} />
          <form
            onSubmit={handleSave}
            className="relative z-10 w-full sm:max-w-xl bg-[#202324] border-t sm:border border-[#292C2D] rounded-t-lg sm:rounded-none max-h-[92vh] flex flex-col pb-[env(safe-area-inset-bottom)]"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#292C2D] bg-[#161819]">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#F4F4F0]">
                {editingAsset ? 'Edit Asset' : 'Register Individual Asset'}
              </h2>
              <button type="button" onClick={() => setFormOpen(false)} className="p-1 text-[#F4F4F0]/60">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase text-[#F4F4F0]/60 mb-1">Asset Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Park Tool TW-5.2 Torque Wrench"
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-[#F4F4F0]/60 mb-1">Asset ID / Tag *</label>
                  <input
                    type="text"
                    required
                    value={assetTag}
                    onChange={(e) => setAssetTag(e.target.value)}
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-[#F4F4F0]/60 mb-1">Current Location</label>
                  <select
                    value={locationId}
                    onChange={(e) => setLocationId(e.target.value)}
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  >
                    <option value="">Unassigned</option>
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name} ({l.reference_code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-[#F4F4F0]/60 mb-1">Category</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code}. {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-[#F4F4F0]/60 mb-1">Manufacturer</label>
                  <input
                    type="text"
                    value={manufacturer}
                    onChange={(e) => setManufacturer(e.target.value)}
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-[#F4F4F0]/60 mb-1">Model</label>
                  <input
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-[#F4F4F0]/60 mb-1">Serial Number</label>
                  <input
                    type="text"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-[#F4F4F0]/60 mb-1">Assigned Person</label>
                  <input
                    type="text"
                    value={assignedPerson}
                    onChange={(e) => setAssignedPerson(e.target.value)}
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-[#F4F4F0]/60 mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AssetStatus)}
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  >
                    <option value="available">Available</option>
                    <option value="in_stock">In Stock</option>
                    <option value="assigned">Assigned</option>
                    <option value="under_maintenance">Under Maintenance</option>
                    <option value="awaiting_repair">Awaiting Repair</option>
                    <option value="lost">Lost</option>
                    <option value="retired">Retired</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-[#F4F4F0]/60 mb-1">Condition</label>
                  <select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as AssetCondition)}
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  >
                    <option value="new">New</option>
                    <option value="excellent">Excellent</option>
                    <option value="good">Good</option>
                    <option value="fair">Fair</option>
                    <option value="poor">Poor</option>
                    <option value="damaged">Damaged</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-[#F4F4F0]/60 mb-1">Purchase Cost (£)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    value={purchaseCost}
                    onChange={(e) => setPurchaseCost(e.target.value)}
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-[#F4F4F0]/60 mb-1">Est. Value (£)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    value={estimatedVal}
                    onChange={(e) => setEstimatedVal(e.target.value)}
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-[#F4F4F0]/60 mb-1">Purchase Date</label>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-[#F4F4F0]/60 mb-1">Next Inspection Due</label>
                  <input
                    type="date"
                    value={nextInspection}
                    onChange={(e) => setNextInspection(e.target.value)}
                    className="w-full min-h-[42px] bg-[#161819] border border-[#292C2D] px-3 text-sm text-[#F4F4F0]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-[#F4F4F0]/60 mb-1">Supplier</label>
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
                  <label className="block text-[11px] uppercase text-[#F4F4F0]/60 mb-1">Photo</label>
                  <label className="inline-flex items-center justify-center gap-1.5 w-full min-h-[42px] border border-[#292C2D] bg-[#161819] text-xs text-[#F4F4F0] cursor-pointer">
                    <Camera className="w-3.5 h-3.5 text-[#89917A]" />
                    <span>{imageUrl ? 'Photo Attached' : 'Capture / Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => handlePhotoCapture(e)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase text-[#F4F4F0]/60 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-[#161819] border border-[#292C2D] px-3 py-2 text-sm text-[#F4F4F0]"
                />
              </div>
            </div>

            <div className="flex gap-3 px-5 py-3.5 border-t border-[#292C2D] bg-[#161819]">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="flex-1 min-h-[44px] border border-[#292C2D] text-xs uppercase tracking-wider text-[#F4F4F0]/75 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 min-h-[44px] bg-[#89917A] text-[#161819] text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                {saving ? 'Saving…' : 'Save Asset'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
