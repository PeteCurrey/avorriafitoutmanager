import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Menu } from 'lucide-react';
import { ChecklistView } from './components/ChecklistView';
import { DashboardView } from './components/DashboardView';
import { InventoryView } from './components/InventoryView';
import { ItemDrawer } from './components/ItemDrawer';
import { LoginScreen } from './components/LoginScreen';
import { PurchaseModal } from './components/PurchaseModal';
import { SettingsView } from './components/SettingsView';
import { ShoppingListView } from './components/ShoppingListView';
import { NAV_ITEMS, Sidebar, type NavSection } from './components/Sidebar';
import { SuppliersView } from './components/SuppliersView';
import { ZonesView } from './components/ZonesView';
import { useFitoutData } from './hooks/useFitoutData';
import { OWNER_USER_ID, supabase } from './lib/supabase';
import type { FitoutItem, FitoutTask } from './types/fitout';

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [unauthorizedMsg, setUnauthorizedMsg] = useState<string | null>(null);
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<FitoutItem | null>(null);
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [purchaseItemId, setPurchaseItemId] = useState<string | null>(null);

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

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#161819] flex items-center justify-center text-xs uppercase tracking-[0.2em] text-[#F4F4F0]/50">
        Initialising Avorria Workshop…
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

  const handleSaveItem = async (payload: Partial<FitoutItem>, existingId?: string) => {
    if (existingId) {
      await data.updateItem(existingId, payload);
    } else {
      await data.createItem(payload);
    }
  };

  const handleToggleTask = (task: FitoutTask) => {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    void data.updateTask(task.id, {
      status: nextStatus,
      completion_date: nextStatus === 'completed' ? new Date().toISOString().slice(0, 10) : null,
    });
  };

  const specialistItems = data.items.filter(
    (i) => i.is_specialist || i.category_id === data.categories.find((c) => c.code === '16')?.id
  );
  const consumableItems = data.items.filter(
    (i) => i.is_consumable || i.category_id === data.categories.find((c) => c.code === '12')?.id
  );

  const currentNavLabel = NAV_ITEMS.find((n) => n.id === activeNav)?.label ?? 'Dashboard';

  return (
    <div className="min-h-screen bg-[#161819] text-[#F4F4F0] flex">
      <Sidebar
        active={activeNav}
        onSelect={setActiveNav}
        onSignOut={() => void supabase.auth.signOut()}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        userEmail={session?.user.email ?? 'pete@avorria.com'}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile/Tablet Top Bar */}
        <header className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-[#292C2D] bg-[#161819] sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="p-1.5 border border-[#292C2D] text-[#F4F4F0]"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F4F4F0]">
              {currentNavLabel}
            </span>
          </div>
          <img src="/avorria-mark.svg" alt="Avorria" className="w-6 h-6 rounded-sm" />
        </header>

        <main className="flex-1 p-5 sm:p-7 max-w-[1440px] w-full mx-auto">
          {data.error && (
            <div className="mb-5 border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 flex items-center justify-between">
              <span>{data.error}</span>
              <button type="button" onClick={() => void data.refresh()} className="underline cursor-pointer">
                Retry
              </button>
            </div>
          )}

          {data.loading && data.items.length === 0 ? (
            <div className="py-16 text-center text-xs uppercase tracking-[0.18em] text-[#F4F4F0]/50">
              Loading workshop inventory…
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
                  subtitle="Complete Sprinter L3H2 tool, equipment & consumable register"
                  items={data.items}
                  categories={data.categories}
                  zones={data.zones}
                  suppliers={data.suppliers}
                  onAddItem={openAddDrawer}
                  onEditItem={openEditDrawer}
                  onDuplicateItem={data.duplicateItem}
                  onDeleteItem={data.deleteItem}
                  onUpdateItem={data.updateItem}
                  onBulkStatus={data.bulkUpdateStatus}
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
                  onUpdatePurchase={data.updatePurchase}
                  onEditItem={openEditDrawer}
                />
              )}

              {activeNav === 'zones' && (
                <ZonesView
                  zones={data.zones}
                  items={data.items}
                  tasks={data.tasks}
                  onUpdateZone={data.updateZone}
                  onEditItem={openEditDrawer}
                />
              )}

              {activeNav === 'specialist' && (
                <InventoryView
                  title="Specialist Equipment"
                  subtitle="Precision alignment, suspension damper, frame prep & electronic diagnostics"
                  items={specialistItems}
                  categories={data.categories}
                  zones={data.zones}
                  suppliers={data.suppliers}
                  onAddItem={openAddDrawer}
                  onEditItem={openEditDrawer}
                  onDuplicateItem={data.duplicateItem}
                  onDeleteItem={data.deleteItem}
                  onUpdateItem={data.updateItem}
                  onBulkStatus={data.bulkUpdateStatus}
                  onOrderItem={openPurchaseModal}
                />
              )}

              {activeNav === 'consumables' && (
                <InventoryView
                  title="Consumables & Supplies"
                  subtitle="Greases, fluids, cables, hydraulic hardware, pads & workshop PPE"
                  items={consumableItems}
                  categories={data.categories}
                  zones={data.zones}
                  suppliers={data.suppliers}
                  onAddItem={openAddDrawer}
                  onEditItem={openEditDrawer}
                  onDuplicateItem={data.duplicateItem}
                  onDeleteItem={data.deleteItem}
                  onUpdateItem={data.updateItem}
                  onBulkStatus={data.bulkUpdateStatus}
                  onOrderItem={openPurchaseModal}
                />
              )}

              {activeNav === 'checklist' && (
                <ChecklistView
                  tasks={data.tasks}
                  zones={data.zones}
                  onCreateTask={data.createTask}
                  onUpdateTask={data.updateTask}
                  onDeleteTask={data.deleteTask}
                />
              )}

              {activeNav === 'suppliers' && (
                <SuppliersView
                  suppliers={data.suppliers}
                  items={data.items}
                  onCreateSupplier={data.createSupplier}
                  onUpdateSupplier={data.updateSupplier}
                  onDeleteSupplier={data.deleteSupplier}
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
                  onRefresh={data.refresh}
                />
              )}
            </>
          )}
        </main>
      </div>

      <ItemDrawer
        open={drawerOpen}
        item={editingItem}
        categories={data.categories}
        zones={data.zones}
        suppliers={data.suppliers}
        purchases={data.purchases}
        defaultIsConsumable={activeNav === 'consumables'}
        defaultIsSpecialist={activeNav === 'specialist'}
        onClose={() => setDrawerOpen(false)}
        onSave={handleSaveItem}
      />

      <PurchaseModal
        open={purchaseModalOpen}
        items={data.items}
        suppliers={data.suppliers}
        preselectedItemId={purchaseItemId}
        onClose={() => setPurchaseModalOpen(false)}
        onSubmit={data.createPurchase}
      />
    </div>
  );
}

export default App;
