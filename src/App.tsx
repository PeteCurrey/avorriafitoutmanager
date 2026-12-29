import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { WifiOff } from 'lucide-react';
import { BottomNav, type MobileTab } from './components/BottomNav';
import { ChecklistView } from './components/ChecklistView';
import { DashboardView } from './components/DashboardView';
import { InventoryView } from './components/InventoryView';
import { ItemDrawer } from './components/ItemDrawer';
import { LoginScreen } from './components/LoginScreen';
import { MobileHeader } from './components/MobileHeader';
import { PurchaseModal } from './components/PurchaseModal';
import { SettingsView } from './components/SettingsView';
import { ShoppingListView } from './components/ShoppingListView';
import { NAV_ITEMS, Sidebar, type NavSection } from './components/Sidebar';
import { SuppliersView } from './components/SuppliersView';
import { ToastBanner, type ToastMessage } from './components/Toast';
import { WorkshopHubView } from './components/WorkshopHubView';
import { ZonesView } from './components/ZonesView';
import { useFitoutData } from './hooks/useFitoutData';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { OWNER_USER_ID, supabase } from './lib/supabase';
import { calcOutstanding, type FitoutItem, type FitoutTask, type ItemStatus } from './types/fitout';

type ActiveRoute = NavSection | 'workshop';

const WORKSHOP_SUBSECTIONS: NavSection[] = ['zones', 'checklist', 'specialist', 'consumables', 'suppliers'];

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [unauthorizedMsg, setUnauthorizedMsg] = useState<string | null>(null);
  const [activeNav, setActiveNav] = useState<ActiveRoute>('dashboard');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<FitoutItem | null>(null);
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [purchaseItemId, setPurchaseItemId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const isOnline = useOnlineStatus();

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now();
    setToast({ id, type, text });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session && data.session.user.id !== OWNER_USER_ID) {
        setUnauthorizedMsg('Access restricted to the Avorria owner account.');
        void supabase.auth.signOut();
        setSession(null);
      } else {
        setSession(data.session);
      }
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (nextSession && nextSession.user.id !== OWNER_USER_ID) {
        setUnauthorizedMsg('Access restricted to the Avorria owner account.');
        void supabase.auth.signOut();
        setSession(null);
      } else {
        setUnauthorizedMsg(null);
        setSession(nextSession);
      }
      setAuthLoading(false);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const isAuthorised = Boolean(session && session.user.id === OWNER_USER_ID);
  const data = useFitoutData(isAuthorised);

  const guardOnline = useCallback(
    async <T,>(fn: () => Promise<T>, successMsg?: string): Promise<T | undefined> => {
      if (!isOnline) {
        showToast('error', 'Offline — changes cannot be saved until connection returns.');
        throw new Error('Offline — changes cannot be saved until connection returns.');
      }
      try {
        const res = await fn();
        if (successMsg) showToast('success', successMsg);
        return res;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Operation failed.';
        showToast('error', msg);
        throw err;
      }
    },
    [isOnline, showToast]
  );

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#161819] flex flex-col items-center justify-center gap-4 px-6">
        <img src="/avorria-mark.svg" alt="Avorria" className="w-12 h-12 rounded-sm" />
        <div className="text-[11px] uppercase tracking-[0.22em] text-[#F4F4F0]/55">
          Avorria Workshop
        </div>
      </div>
    );
  }

  if (!isAuthorised) {
    return <LoginScreen unauthorizedMessage={unauthorizedMsg} />;
  }

  const openAddDrawer = () => {
    setEditingItem(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (item: FitoutItem) => {
    setEditingItem(item);
    setDrawerOpen(true);
  };

  const openPurchaseModal = (itemId?: string) => {
    setPurchaseItemId(itemId ?? null);
    setPurchaseModalOpen(true);
  };

  const handleMobileTab = (tab: MobileTab) => {
    if (tab === 'home') setActiveNav('dashboard');
    else if (tab === 'inventory') setActiveNav('inventory');
    else if (tab === 'shopping') setActiveNav('shopping');
    else if (tab === 'workshop') setActiveNav('workshop');
    else if (tab === 'settings') setActiveNav('settings');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveItem = async (payload: Partial<FitoutItem>, existingId?: string) => {
    await guardOnline(
      () => (existingId ? data.updateItem(existingId, payload) : data.createItem(payload)),
      existingId ? 'Item updated' : 'Item added'
    );
  };

  const handleUpdateItem = async (id: string, patch: Partial<FitoutItem>) => {
    await guardOnline(() => data.updateItem(id, patch), 'Quantity updated');
  };

  const handleToggleTask = (task: FitoutTask) => {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    void guardOnline(
      () =>
        data.updateTask(task.id, {
          status: nextStatus,
          completion_date: nextStatus === 'completed' ? new Date().toISOString().slice(0, 10) : null,
        }),
      nextStatus === 'completed' ? 'Task completed' : 'Task reopened'
    );
  };

  const specialistItems = data.items.filter(
    (i) => i.is_specialist || i.category_id === data.categories.find((c) => c.code === '16')?.id
  );
  const consumableItems = data.items.filter(
    (i) => i.is_consumable || i.category_id === data.categories.find((c) => c.code === '12')?.id
  );
  const outstandingShoppingCount = data.items.filter(
    (i) => i.status !== 'not_required' && calcOutstanding(i) > 0
  ).length;

  const isWorkshopSubscreen = activeNav !== 'workshop' && WORKSHOP_SUBSECTIONS.includes(activeNav as NavSection);
  const currentNavLabel =
    activeNav === 'workshop'
      ? 'Workshop'
      : activeNav === 'dashboard'
        ? 'Avorria Workshop'
        : NAV_ITEMS.find((n) => n.id === activeNav)?.label ?? 'Avorria Workshop';

  return (
    <div className="min-h-screen bg-[#161819] text-[#F4F4F0] flex overflow-x-hidden">
      <Sidebar
        active={activeNav === 'workshop' ? 'zones' : activeNav}
        onSelect={setActiveNav}
        onSignOut={() => void supabase.auth.signOut()}
        mobileOpen={false}
        onCloseMobile={() => {}}
        userEmail={session?.user.email ?? 'pete@avorria.com'}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <MobileHeader
          title={currentNavLabel}
          showBack={isWorkshopSubscreen}
          onBack={() => setActiveNav('workshop')}
          isOnline={isOnline}
        />

        {!isOnline && (
          <div className="bg-amber-500/15 border-b border-amber-500/40 px-4 py-2 text-xs text-amber-200 flex items-center justify-center gap-2">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>Offline mode — edits are disabled until connection returns.</span>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-7 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-8 max-w-[1440px] w-full mx-auto">
          {data.error && (
            <div className="mb-4 border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 flex items-center justify-between gap-3">
              <span>{data.error}</span>
              <button type="button" onClick={() => void data.refresh()} className="underline shrink-0 cursor-pointer">
                Retry
              </button>
            </div>
          )}

          {data.loading && data.items.length === 0 ? (
            <div className="space-y-3 py-4" aria-label="Loading workshop data">
              <div className="h-20 bg-[#202324] border border-[#292C2D] animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-20 bg-[#202324] border border-[#292C2D] animate-pulse" />
                ))}
              </div>
              <div className="h-48 bg-[#202324] border border-[#292C2D] animate-pulse" />
            </div>
          ) : (
            <>
              {activeNav === 'dashboard' && (
                <DashboardView
                  metrics={data.metrics}
                  items={data.items}
                  tasks={data.tasks}
                  zones={data.zones}
                  onNavigate={setActiveNav}
                  onAddItem={openAddDrawer}
                  onAddPurchase={openPurchaseModal}
                  onEditItem={openEditDrawer}
                  onToggleTask={handleToggleTask}
                />
              )}

              {activeNav === 'inventory' && (
                <InventoryView
                  title="Workshop Inventory"
                  subtitle="Sprinter L3H2 tools, equipment & supplies"
                  items={data.items}
                  categories={data.categories}
                  zones={data.zones}
                  suppliers={data.suppliers}
                  onAddItem={openAddDrawer}
                  onEditItem={openEditDrawer}
                  onDuplicateItem={(it) => guardOnline(() => data.duplicateItem(it), 'Item duplicated').then(() => undefined)}
                  onDeleteItem={(id) => guardOnline(() => data.deleteItem(id), 'Item deleted').then(() => undefined)}
                  onUpdateItem={handleUpdateItem}
                  onBulkStatus={(ids: string[], st: ItemStatus) =>
                    guardOnline(() => data.bulkUpdateStatus(ids, st), 'Bulk status updated').then(() => undefined)
                  }
                  onOrderItem={openPurchaseModal}
                />
              )}

              {activeNav === 'shopping' && (
                <ShoppingListView
                  items={data.items}
                  categories={data.categories}
                  suppliers={data.suppliers}
                  purchases={data.purchases}
                  onOrderItem={openPurchaseModal}
                  onUpdatePurchase={(id, patch) =>
                    guardOnline(() => data.updatePurchase(id, patch), 'Purchase updated').then(() => undefined)
                  }
                  onEditItem={openEditDrawer}
                />
              )}

              {activeNav === 'workshop' && (
                <WorkshopHubView
                  zonesCount={data.zones.length}
                  zonesReadyCount={
                    data.zones.filter(
                      (z) => z.installation_status === 'installed' || z.installation_status === 'verified'
                    ).length
                  }
                  tasksOpenCount={data.tasks.filter((t) => t.status !== 'completed').length}
                  specialistCount={specialistItems.length}
                  consumablesCount={consumableItems.length}
                  suppliersCount={data.suppliers.length}
                  onSelectSection={setActiveNav}
                />
              )}

              {activeNav === 'zones' && (
                <ZonesView
                  zones={data.zones}
                  items={data.items}
                  tasks={data.tasks}
                  onUpdateZone={(id, patch) =>
                    guardOnline(() => data.updateZone(id, patch), 'Zone updated').then(() => undefined)
                  }
                  onEditItem={openEditDrawer}
                />
              )}

              {activeNav === 'specialist' && (
                <InventoryView
                  title="Specialist Equipment"
                  subtitle="Precision alignment, suspension & diagnostics"
                  items={specialistItems}
                  categories={data.categories}
                  zones={data.zones}
                  suppliers={data.suppliers}
                  onAddItem={openAddDrawer}
                  onEditItem={openEditDrawer}
                  onDuplicateItem={(it) => guardOnline(() => data.duplicateItem(it), 'Item duplicated').then(() => undefined)}
                  onDeleteItem={(id) => guardOnline(() => data.deleteItem(id), 'Item deleted').then(() => undefined)}
                  onUpdateItem={handleUpdateItem}
                  onBulkStatus={(ids: string[], st: ItemStatus) =>
                    guardOnline(() => data.bulkUpdateStatus(ids, st), 'Bulk status updated').then(() => undefined)
                  }
                  onOrderItem={openPurchaseModal}
                />
              )}

              {activeNav === 'consumables' && (
                <InventoryView
                  title="Consumables & Supplies"
                  subtitle="Greases, fluids, cables, pads & PPE"
                  items={consumableItems}
                  categories={data.categories}
                  zones={data.zones}
                  suppliers={data.suppliers}
                  onAddItem={openAddDrawer}
                  onEditItem={openEditDrawer}
                  onDuplicateItem={(it) => guardOnline(() => data.duplicateItem(it), 'Item duplicated').then(() => undefined)}
                  onDeleteItem={(id) => guardOnline(() => data.deleteItem(id), 'Item deleted').then(() => undefined)}
                  onUpdateItem={handleUpdateItem}
                  onBulkStatus={(ids: string[], st: ItemStatus) =>
                    guardOnline(() => data.bulkUpdateStatus(ids, st), 'Bulk status updated').then(() => undefined)
                  }
                  onOrderItem={openPurchaseModal}
                />
              )}

              {activeNav === 'checklist' && (
                <ChecklistView
                  tasks={data.tasks}
                  zones={data.zones}
                  onCreateTask={(p) => guardOnline(() => data.createTask(p), 'Task added').then(() => undefined)}
                  onUpdateTask={(id, p) => guardOnline(() => data.updateTask(id, p), 'Task updated').then(() => undefined)}
                  onDeleteTask={(id) => guardOnline(() => data.deleteTask(id), 'Task deleted').then(() => undefined)}
                />
              )}

              {activeNav === 'suppliers' && (
                <SuppliersView
                  suppliers={data.suppliers}
                  items={data.items}
                  onCreateSupplier={(p) => guardOnline(() => data.createSupplier(p), 'Supplier added').then(() => undefined)}
                  onUpdateSupplier={(id, p) => guardOnline(() => data.updateSupplier(id, p), 'Supplier updated').then(() => undefined)}
                  onDeleteSupplier={(id) => guardOnline(() => data.deleteSupplier(id), 'Supplier deleted').then(() => undefined)}
                />
              )}

              {activeNav === 'settings' && (
                <SettingsView
                  categories={data.categories}
                  zones={data.zones}
                  suppliers={data.suppliers}
                  items={data.items}
                  purchases={data.purchases}
                  tasks={data.tasks}
                  onRefresh={() => guardOnline(() => data.refresh(), 'Synced with Supabase').then(() => undefined)}
                  onSignOut={() => void supabase.auth.signOut()}
                />
              )}
            </>
          )}
        </main>
      </div>

      <BottomNav
        activeSection={activeNav}
        onSelectTab={handleMobileTab}
        outstandingShoppingCount={outstandingShoppingCount}
      />

      <ToastBanner toast={toast} />

      <ItemDrawer
        open={drawerOpen}
        item={editingItem}
        categories={data.categories}
        zones={data.zones}
        suppliers={data.suppliers}
        purchases={data.purchases}
        defaultIsConsumable={activeNav === 'consumables'}
        defaultIsSpecialist={activeNav === 'specialist'}
        isOnline={isOnline}
        onClose={() => setDrawerOpen(false)}
        onSave={handleSaveItem}
      />

      <PurchaseModal
        open={purchaseModalOpen}
        items={data.items}
        suppliers={data.suppliers}
        preselectedItemId={purchaseItemId}
        isOnline={isOnline}
        onClose={() => setPurchaseModalOpen(false)}
        onSubmit={(p) => guardOnline(() => data.createPurchase(p), 'Purchase recorded').then(() => undefined)}
      />
    </div>
  );
}

export default App;
