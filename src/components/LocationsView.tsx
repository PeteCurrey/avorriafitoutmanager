import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  MapPin,
  Plus,
  Trash2,
  Truck,
  Warehouse,
  X,
} from 'lucide-react';
import { errorMessage } from '../lib/errors';
import type { StockLine } from '../hooks/useFitoutData';
import { findUnplaced, isAssetActive } from '../lib/stock';
import {
  formatGBP,
  type FitoutAsset,
  type FitoutCategory,
  type FitoutItem,
  type FitoutLocation,
  type FitoutLocationStock,
  type FitoutMovementHistory,
  type FitoutVehicle,
  type FitoutVehicleReadinessItem,
  type LocationStatus,
  type LocationType,
  type VehicleStatus,
} from '../types/fitout';
import {
  AssetConditionBadge,
  AssetStatusBadge,
  LocationTypeBadge,
  VehicleStatusBadge,
} from './Badges';
import { LabelSheet, type QrLabel } from './LabelSheet';

interface LocationsViewProps {
  locations: FitoutLocation[];
  vehicles: FitoutVehicle[];
  readinessItems: FitoutVehicleReadinessItem[];
  assets: FitoutAsset[];
  items: FitoutItem[];
  categories: FitoutCategory[];
  locationStock: FitoutLocationStock[];
  movements: FitoutMovementHistory[];
  selectedLocationId: string | null;
  onSelectLocationId: (id: string | null) => void;
  onCreateLocation: (
    payload: Partial<FitoutLocation>,
    vehicleProfile?: Partial<FitoutVehicle>
  ) => Promise<void>;
  onUpdateLocation: (
    id: string,
    patch: Partial<FitoutLocation>,
    vehicleProfile?: Partial<FitoutVehicle>
  ) => Promise<void>;
  onPlaceStock: (lines: StockLine[], locationId: string) => Promise<void>;
  onCreateReadinessItem: (payload: Partial<FitoutVehicleReadinessItem>) => Promise<void>;
  onDeleteReadinessItem: (id: string) => Promise<void>;
  onStartTransferFrom: (sourceLocationId: string) => void;
  onStartStocktakeAt: (locationId: string) => void;
  onSelectAsset: (assetId: string) => void;
}

export function LocationsView({
  locations,
  vehicles,
  readinessItems,
  assets,
  items,
  categories,
  locationStock,
  movements,
  selectedLocationId,
  onSelectLocationId,
  onCreateLocation,
  onUpdateLocation,
  onPlaceStock,
  onCreateReadinessItem,
  onDeleteReadinessItem,
  onStartTransferFrom,
  onStartStocktakeAt,
  onSelectAsset,
}: LocationsViewProps) {
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [showInactive, setShowInactive] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<FitoutLocation | null>(null);

  const [name, setName] = useState('');
  const [locType, setLocType] = useState<LocationType>('mobile_workshop');
  const [refCode, setRefCode] = useState('');
  const [parentId, setParentId] = useState('');
  const [responsible, setResponsible] = useState('Peter Currey');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [makeModel, setMakeModel] = useState('Mercedes-Benz Sprinter L3H2');
  const [vehicleStatus, setVehicleStatus] = useState<VehicleStatus>('fitout_in_progress');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [newReadyTitle, setNewReadyTitle] = useState('');
  const [newReadyCatId, setNewReadyCatId] = useState('');
  const [newReadyQty, setNewReadyQty] = useState(1);

  const [placing, setPlacing] = useState(false);
  const [labels, setLabels] = useState<QrLabel[] | null>(null);

  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const locMap = useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);
  const vehicleByLocId = useMemo(() => new Map(vehicles.map((v) => [v.location_id, v])), [vehicles]);

  const unplaced = useMemo(() => findUnplaced(items, locationStock, assets), [items, locationStock, assets]);

  const topLocations = useMemo(() => {
    return locations.filter((l) => {
      if (!showInactive && l.status === 'inactive') return false;
      if (typeFilter && l.location_type !== typeFilter) return false;
      if (!typeFilter && l.parent_location_id) return false;
      return true;
    });
  }, [locations, showInactive, typeFilter]);

  const activeLocation = selectedLocationId ? locMap.get(selectedLocationId) ?? null : null;

  const getDescendantIds = (rootId: string): string[] => {
    const children = locations.filter((l) => l.parent_location_id === rootId).map((l) => l.id);
    return [rootId, ...children];
  };

  const openCreateModal = (presetParentId = '') => {
    setEditingLocation(null);
    setName('');
    setLocType(presetParentId ? 'storage_unit' : 'mobile_workshop');
    setRefCode('');
    setParentId(presetParentId);
    setResponsible('Peter Currey');
    setAddress('');
    setDescription('');
    setNotes('');
    setRegNumber('');
    setMakeModel('Mercedes-Benz Sprinter L3H2');
    setVehicleStatus('fitout_in_progress');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (loc: FitoutLocation) => {
    setEditingLocation(loc);
    setName(loc.name);
    setLocType(loc.location_type);
    setRefCode(loc.reference_code);
    setParentId(loc.parent_location_id ?? '');
    setResponsible(loc.responsible_person ?? '');
    setAddress(loc.address ?? '');
    setDescription(loc.description ?? '');
    setNotes(loc.notes ?? '');
    const veh = vehicleByLocId.get(loc.id);
    setRegNumber(veh?.registration_number ?? '');
    setMakeModel(veh?.make_model ?? '');
    setVehicleStatus(veh?.vehicle_status ?? 'operational');
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !refCode.trim()) {
      setFormError('Location name and unique reference code are required.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const details: Partial<FitoutLocation> = {
        name: name.trim(),
        location_type: locType,
        reference_code: refCode.trim().toUpperCase(),
        parent_location_id: parentId || null,
        responsible_person: responsible.trim() || null,
        address: address.trim() || null,
        description: description.trim() || null,
        notes: notes.trim() || null,
      };
      const vehicleProfile: Partial<FitoutVehicle> | undefined =
        locType === 'mobile_workshop'
          ? {
              vehicle_name: name.trim().toUpperCase(),
              vehicle_reference: refCode.trim().toUpperCase(),
              registration_number: regNumber.trim() || null,
              make_model: makeModel.trim() || null,
              vehicle_status: vehicleStatus,
              assigned_engineer: responsible.trim() || null,
            }
          : undefined;
      if (editingLocation) {
        await onUpdateLocation(editingLocation.id, details, vehicleProfile);
      } else {
        await onCreateLocation({ ...details, status: 'active' }, vehicleProfile);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(errorMessage(err, 'Failed to save location.'));
    } finally {
      setSaving(false);
    }
  };

  const locationForm = formOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <div className="fixed inset-0 bg-black/35 backdrop-blur-[1px]" onClick={() => setFormOpen(false)} />
          <form
            onSubmit={handleSaveLocation}
            className="relative z-10 w-full sm:max-w-lg bg-[#F8F8F6] border border-[#DEDEDA] rounded-t-2xl sm:rounded-2xl max-h-[90vh] flex flex-col shadow-xl pb-[env(safe-area-inset-bottom)]"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#161819]/[0.06]">
              <h2 className="text-sm font-medium text-[#161819]">
                {editingLocation ? 'Edit Location' : 'Create Location / Vehicle'}
              </h2>
              <button type="button" onClick={() => setFormOpen(false)} className="w-8 h-8 rounded-full bg-[#F0F0ED] flex items-center justify-center text-[#5C5E5B]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 overflow-y-auto">
              {formError && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-800">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                    Location Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Avorria Sprinter 002"
                    className="w-full min-h-[42px] av-input px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                    Reference Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={refCode}
                    onChange={(e) => setRefCode(e.target.value)}
                    placeholder="e.g. VAN-002"
                    className="w-full min-h-[42px] av-input px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                    Location Type
                  </label>
                  <select
                    value={locType}
                    onChange={(e) => setLocType(e.target.value as LocationType)}
                    className="w-full min-h-[42px] av-input px-3 text-sm"
                  >
                    <option value="mobile_workshop">Mobile Workshop / Van</option>
                    <option value="warehouse">Warehouse</option>
                    <option value="main_workshop">Main Workshop</option>
                    <option value="storage_unit">Storage Unit</option>
                    <option value="office">Office</option>
                    <option value="supplier">Supplier</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                    Parent Location
                  </label>
                  <select
                    value={parentId}
                    onChange={(e) => setParentId(e.target.value)}
                    className="w-full min-h-[42px] av-input px-3 text-sm"
                  >
                    <option value="">None (Top-Level)</option>
                    {locations
                      .filter((l) => l.id !== editingLocation?.id && !l.parent_location_id)
                      .map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name} ({l.reference_code})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {locType === 'mobile_workshop' && (
                <div className="av-card-muted p-3.5 space-y-3">
                  <div className="text-[11px] uppercase tracking-wider text-[#5C5E5B]">
                    Vehicle Profile
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={regNumber}
                      onChange={(e) => setRegNumber(e.target.value)}
                      placeholder="Registration number"
                      className="w-full min-h-[40px] av-input px-3 text-sm"
                    />
                    <input
                      type="text"
                      value={makeModel}
                      onChange={(e) => setMakeModel(e.target.value)}
                      placeholder="Make & Model"
                      className="w-full min-h-[40px] av-input px-3 text-sm"
                    />
                  </div>
                  <select
                    value={vehicleStatus}
                    onChange={(e) => setVehicleStatus(e.target.value as VehicleStatus)}
                    className="w-full min-h-[40px] av-input px-3 text-sm"
                  >
                    <option value="fitout_in_progress">Fitout in Progress</option>
                    <option value="operational">Operational</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="off_road">Off Road</option>
                    <option value="retired">Retired</option>
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                    Responsible Person
                  </label>
                  <input
                    type="text"
                    value={responsible}
                    onChange={(e) => setResponsible(e.target.value)}
                    className="w-full min-h-[42px] av-input px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                    Address (Optional)
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full min-h-[42px] av-input px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#848682] mb-1">
                  Description / Notes
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full av-input px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex gap-3 px-5 py-3.5 border-t border-[#161819]/[0.06] bg-[#F0F0ED]">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="flex-1 min-h-[44px] av-btn-secondary text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 min-h-[44px] av-btn-primary text-xs cursor-pointer"
              >
                {saving ? 'Saving…' : 'Save Location'}
              </button>
            </div>
          </form>
        </div>
      );

  if (activeLocation) {
    const scopeIds = getDescendantIds(activeLocation.id);
    const childLocations = locations.filter((l) => l.parent_location_id === activeLocation.id);
    const locAssets = assets.filter(
      (a) => a.current_location_id && scopeIds.includes(a.current_location_id)
    );
    const locStock = locationStock.filter(
      (s) => scopeIds.includes(s.location_id) && s.quantity_on_hand > 0
    );
    const locMovements = movements
      .filter(
        (m) =>
          (m.source_location_id && scopeIds.includes(m.source_location_id)) ||
          (m.destination_location_id && scopeIds.includes(m.destination_location_id))
      )
      .slice(0, 15);

    const totalAssetVal = locAssets.reduce(
      (sum, a) => sum + (Number(a.current_estimated_value ?? a.purchase_cost) || 0),
      0
    );
    const vehicle = vehicleByLocId.get(activeLocation.id);
    const vehReadiness = vehicle
      ? readinessItems.filter((r) => r.vehicle_id === vehicle.id)
      : [];

    const checkReadinessMatch = (req: FitoutVehicleReadinessItem) => {
      const matchingAssets = locAssets.filter(
        (a) =>
          (!req.category_id || a.category_id === req.category_id) &&
          isAssetActive(a) &&
          a.condition !== 'damaged'
      );
      const matchingStockQty = locStock
        .filter((s) => {
          const it = itemMap.get(s.item_id);
          return it && (!req.category_id || it.category_id === req.category_id);
        })
        .reduce((sum, s) => sum + s.quantity_on_hand, 0);

      const availableCount = matchingAssets.length + matchingStockQty;
      return {
        availableCount,
        ready: availableCount >= req.required_qty,
      };
    };

    const unplacedFor = (req: FitoutVehicleReadinessItem) =>
      unplaced
        .filter((u) => !req.category_id || u.item.category_id === req.category_id)
        .reduce((sum, u) => sum + u.quantity, 0);
    const unplacedUnits = unplaced.reduce((sum, u) => sum + u.quantity, 0);

    const place = async (lines: StockLine[]) => {
      setPlacing(true);
      try {
        await onPlaceStock(lines, activeLocation.id);
      } catch {
        // The reason has already been shown as a message.
      } finally {
        setPlacing(false);
      }
    };

    const readyCount = vehReadiness.filter((r) => checkReadinessMatch(r).ready).length;

    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => onSelectLocationId(null)}
              className="w-10 h-10 rounded-full bg-[#F8F8F6] border border-[#DEDEDA] flex items-center justify-center text-[#161819] shrink-0 cursor-pointer"
              aria-label="Back to Locations"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono text-[#848682]">{activeLocation.reference_code}</span>
                <LocationTypeBadge type={activeLocation.location_type} />
                {vehicle && <VehicleStatusBadge status={vehicle.vehicle_status} />}
              </div>
              <h1 className="text-2xl av-heading mt-1">{activeLocation.name}</h1>
              <p className="text-xs text-[#848682] mt-0.5">
                {activeLocation.responsible_person ? `Lead: ${activeLocation.responsible_person}` : ''}
                {vehicle?.registration_number ? ` · Reg: ${vehicle.registration_number}` : ''}
                {activeLocation.qr_code ? ` · QR: ${activeLocation.qr_code}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onStartTransferFrom(activeLocation.id)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 av-btn-primary text-xs cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Transfer Out
            </button>
            <button
              type="button"
              onClick={() => onStartStocktakeAt(activeLocation.id)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 av-btn-secondary text-xs cursor-pointer"
            >
              <ClipboardList className="w-3.5 h-3.5 text-[#89917A]" />
              Stocktake
            </button>
            <button
              type="button"
              onClick={() =>
                setLabels(
                  [activeLocation, ...childLocations].map((l) => ({
                    code: l.qr_code || `LOC:${l.reference_code}`,
                    title: l.name,
                    reference: l.reference_code,
                  }))
                )
              }
              className="min-h-[40px] px-4 av-btn-secondary text-xs cursor-pointer"
            >
              {childLocations.length > 0 ? 'QR Labels' : 'QR Label'}
            </button>
            <button
              type="button"
              onClick={() => openEditModal(activeLocation)}
              className="min-h-[40px] px-4 av-btn-secondary text-xs cursor-pointer"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() =>
                void onUpdateLocation(activeLocation.id, {
                  status: (activeLocation.status === 'active' ? 'inactive' : 'active') as LocationStatus,
                })
              }
              className="min-h-[40px] px-4 av-btn-secondary text-xs text-[#5C5E5B] cursor-pointer"
            >
              {activeLocation.status === 'active' ? 'Deactivate' : 'Reactivate'}
            </button>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="av-card p-4">
            <div className="text-[11px] text-[#848682]">Assigned assets</div>
            <div className="text-2xl av-heading tabular-nums mt-1">{locAssets.length}</div>
          </div>
          <div className="av-card p-4">
            <div className="text-[11px] text-[#848682]">Asset valuation</div>
            <div className="text-2xl av-heading tabular-nums mt-1">{formatGBP(totalAssetVal)}</div>
          </div>
          <div className="av-card p-4">
            <div className="text-[11px] text-[#848682]">Bulk stock lines</div>
            <div className="text-2xl av-heading tabular-nums mt-1">{locStock.length}</div>
          </div>
          <div className="av-card p-4">
            <div className="text-[11px] text-[#848682]">Sublocations</div>
            <div className="text-2xl av-heading tabular-nums mt-1">{childLocations.length}</div>
          </div>
        </div>

        {/* Sublocations */}
        <div className="av-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-medium text-[#161819]">
              Internal Storage / Sublocations ({childLocations.length})
            </h2>
            <button
              type="button"
              onClick={() => openCreateModal(activeLocation.id)}
              className="inline-flex items-center gap-1 px-3 py-1.5 av-btn-secondary text-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Sublocation
            </button>
          </div>
          {childLocations.length === 0 ? (
            <p className="text-xs text-[#848682]">No sublocations defined yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {childLocations.map((sub) => {
                const subAssetCount = assets.filter((a) => a.current_location_id === sub.id).length;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => onSelectLocationId(sub.id)}
                    className="flex items-center justify-between av-card-muted p-3.5 text-left hover:bg-[#E8E8E5]/70 cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-medium text-[#161819]">{sub.name}</div>
                      <div className="text-[11px] text-[#848682] mt-0.5">
                        {sub.reference_code} &middot; {subAssetCount} assets
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#848682]" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Vehicle Readiness Checklist */}
        {vehicle && (
          <div className="av-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xs font-medium text-[#161819]">Vehicle Readiness Checklist</h2>
                <p className="text-[11px] text-[#848682] mt-0.5">
                  {readyCount} of {vehReadiness.length} essential categories satisfied in {vehicle.vehicle_name}
                </p>
              </div>
              <span className="text-base av-heading tabular-nums">
                {vehReadiness.length > 0 ? Math.round((readyCount / vehReadiness.length) * 100) : 0}%
              </span>
            </div>

            <div className="divide-y divide-[#161819]/[0.06] av-card-muted">
              {vehReadiness.map((req) => {
                const { availableCount, ready } = checkReadinessMatch(req);
                const waiting = ready ? 0 : unplacedFor(req);
                return (
                  <div key={req.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {ready ? (
                        <CheckCircle2 className="w-4 h-4 text-[#89917A] shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="font-medium text-[#161819] truncate">{req.title}</div>
                        <div className="text-[11px] text-[#848682] tabular-nums">
                          {availableCount} / {req.required_qty} available in vehicle
                          {waiting > 0 && (
                            <span className="text-amber-800"> &middot; {waiting} owned but not placed</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteReadinessItem(req.id)}
                      className="p-1.5 text-[#848682] hover:text-rose-600 cursor-pointer"
                      aria-label="Remove requirement"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newReadyTitle.trim()) return;
                await onCreateReadinessItem({
                  vehicle_id: vehicle.id,
                  title: newReadyTitle.trim(),
                  category_id: newReadyCatId || null,
                  required_qty: Math.max(1, newReadyQty),
                  is_essential: true,
                  sort_order: vehReadiness.length + 1,
                });
                setNewReadyTitle('');
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1"
            >
              <input
                type="text"
                value={newReadyTitle}
                onChange={(e) => setNewReadyTitle(e.target.value)}
                placeholder="Add readiness requirement…"
                className="sm:col-span-2 min-h-[40px] av-input px-3 text-xs"
              />
              <select
                value={newReadyCatId}
                onChange={(e) => setNewReadyCatId(e.target.value)}
                className="min-h-[40px] av-input px-2.5 text-xs"
              >
                <option value="">Any Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code}. {c.name}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={newReadyQty}
                  onChange={(e) => setNewReadyQty(Math.max(1, Number(e.target.value)))}
                  className="w-16 min-h-[40px] av-input px-2 text-center text-xs tabular-nums"
                />
                <button
                  type="submit"
                  className="flex-1 min-h-[40px] av-btn-primary text-xs cursor-pointer"
                >
                  Add
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Owned but not recorded anywhere */}
        {unplaced.length > 0 && activeLocation.status === 'active' && (
          <div className="av-card p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-medium text-[#161819]">Owned, not placed yet ({unplacedUnits} units)</h2>
                <p className="text-[11px] text-[#848682] mt-0.5">
                  You own these, but they aren’t recorded in any van or store.
                </p>
              </div>
              <button
                type="button"
                disabled={placing}
                onClick={() => {
                  if (window.confirm(`Record all ${unplacedUnits} units as being in ${activeLocation.name}?`)) {
                    void place(unplaced.map((u) => ({ item_id: u.item.id, quantity: u.quantity })));
                  }
                }}
                className="min-h-[38px] px-4 av-btn-secondary text-xs cursor-pointer"
              >
                {placing ? 'Saving…' : 'Put all here'}
              </button>
            </div>
            <div className="divide-y divide-[#161819]/[0.06] max-h-72 overflow-y-auto">
              {unplaced.map(({ item, quantity }) => (
                <div key={item.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#161819] min-w-0 truncate">
                    {item.name} <span className="text-[#848682] tabular-nums">×{quantity}</span>
                  </span>
                  <button
                    type="button"
                    disabled={placing}
                    onClick={() => void place([{ item_id: item.id, quantity }])}
                    className="shrink-0 min-h-[36px] px-3 av-btn-secondary text-xs cursor-pointer"
                  >
                    Put here
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Assets & Bulk Stock */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="av-card p-5">
            <div className="text-xs font-medium text-[#161819] mb-3">
              Assets Held Here ({locAssets.length})
            </div>
            <div className="divide-y divide-[#161819]/[0.06] max-h-80 overflow-y-auto">
              {locAssets.length === 0 ? (
                <div className="py-4 text-xs text-[#848682]">No individual assets assigned here.</div>
              ) : (
                locAssets.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onSelectAsset(a.id)}
                    className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#F0F0ED]/60 px-2 rounded-lg cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#161819] truncate">{a.name}</div>
                      <div className="text-[11px] text-[#848682]">
                        {a.asset_tag} &middot; {locMap.get(a.current_location_id ?? '')?.name}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <AssetConditionBadge condition={a.condition} />
                      <AssetStatusBadge status={a.status} />
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="av-card p-5">
            <div className="text-xs font-medium text-[#161819] mb-3">
              Bulk Stock Balances ({locStock.length})
            </div>
            <div className="divide-y divide-[#161819]/[0.06] max-h-80 overflow-y-auto">
              {locStock.length === 0 ? (
                <div className="py-4 text-xs text-[#848682]">No bulk stock recorded at this location.</div>
              ) : (
                locStock.map((s) => {
                  const it = itemMap.get(s.item_id);
                  return (
                    <div key={s.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-medium text-[#161819] truncate">{it?.name ?? 'Item'}</div>
                        <div className="text-[11px] text-[#848682]">
                          {locMap.get(s.location_id)?.name}
                          {s.min_stock_level > 0 ? ` · Min ${s.min_stock_level}` : ''}
                        </div>
                      </div>
                      <div className="text-sm font-semibold tabular-nums text-[#4b523f]">
                        {s.quantity_on_hand}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Recent Location Movements */}
        <div className="av-card p-5">
          <div className="text-xs font-medium text-[#161819] mb-3">
            Recent Movement History ({locMovements.length})
          </div>
          <div className="divide-y divide-[#161819]/[0.06]">
            {locMovements.length === 0 ? (
              <div className="py-3 text-xs text-[#848682]">No movements recorded yet.</div>
            ) : (
              locMovements.map((m) => (
                <div key={m.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="text-[#161819] truncate">
                      {m.transfer_ref ?? m.movement_type} &middot; Qty {m.quantity}
                    </div>
                    <div className="text-[11px] text-[#848682] truncate">
                      {m.source_location_id ? locMap.get(m.source_location_id)?.name : '—'} →{' '}
                      {m.destination_location_id ? locMap.get(m.destination_location_id)?.name : '—'}
                    </div>
                  </div>
                  <div className="text-[11px] text-[#848682] shrink-0">
                    {new Date(m.occurred_at).toLocaleDateString('en-GB')}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
        {locationForm}
        {labels && <LabelSheet labels={labels} onClose={() => setLabels(null)} />}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl av-heading">Locations &amp; Vehicles</h1>
          <p className="text-xs text-[#848682] mt-0.5">
            Mobile workshops, warehouses, internal storage hierarchies &amp; van readiness.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal('')}
          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 av-btn-primary text-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Location / Van
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="min-h-[40px] av-input px-3 text-xs"
        >
          <option value="">Top-Level Locations</option>
          <option value="mobile_workshop">Mobile Workshops / Vans</option>
          <option value="warehouse">Warehouses</option>
          <option value="main_workshop">Main Workshops</option>
          <option value="storage_unit">Storage Units</option>
          <option value="office">Offices</option>
          <option value="supplier">Suppliers</option>
        </select>

        <label className="inline-flex items-center gap-2 text-xs text-[#5C5E5B] cursor-pointer">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="w-4 h-4 accent-[#161819]"
          />
          Show inactive
        </label>
      </div>

      {/* Locations Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {topLocations.map((loc) => {
          const scopeIds = getDescendantIds(loc.id);
          const locAssets = assets.filter(
            (a) => a.current_location_id && scopeIds.includes(a.current_location_id)
          );
          const locStockUnits = locationStock
            .filter((s) => scopeIds.includes(s.location_id))
            .reduce((sum, s) => sum + s.quantity_on_hand, 0);
          const locVal = locAssets.reduce(
            (sum, a) => sum + (Number(a.current_estimated_value ?? a.purchase_cost) || 0),
            0
          );
          const veh = vehicleByLocId.get(loc.id);

          return (
            <button
              key={loc.id}
              type="button"
              onClick={() => onSelectLocationId(loc.id)}
              className="av-card p-5 text-left hover:border-[#161819]/20 transition-all space-y-3.5 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#F0F0ED] flex items-center justify-center shrink-0">
                    {loc.location_type === 'mobile_workshop' ? (
                      <Truck className="w-4 h-4 text-[#161819]" />
                    ) : loc.location_type === 'warehouse' ? (
                      <Warehouse className="w-4 h-4 text-[#161819]" />
                    ) : (
                      <MapPin className="w-4 h-4 text-[#161819]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono text-[#848682]">{loc.reference_code}</div>
                    <div className="text-sm font-medium text-[#161819] truncate">{loc.name}</div>
                  </div>
                </div>
                {veh ? (
                  <VehicleStatusBadge status={veh.vehicle_status} />
                ) : (
                  <LocationTypeBadge type={loc.location_type} />
                )}
              </div>

              {loc.description && (
                <p className="text-xs text-[#5C5E5B] line-clamp-2">{loc.description}</p>
              )}

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#161819]/[0.06] text-xs tabular-nums">
                <div>
                  <span className="text-[10px] text-[#848682] block">Assets</span>
                  <span className="font-medium text-[#161819]">{locAssets.length}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#848682] block">Stock Units</span>
                  <span className="font-medium text-[#161819]">{locStockUnits}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#848682] block">Value</span>
                  <span className="font-medium text-[#4b523f]">{formatGBP(locVal)}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {locationForm}
    </div>
  );
}
