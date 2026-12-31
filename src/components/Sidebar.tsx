import {
  ArrowLeftRight,
  BarChart3,
  CheckSquare,
  ClipboardCheck,
  ClipboardList,
  Droplets,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageCircle,
  Package,
  QrCode,
  Settings,
  ShoppingCart,
  Store,
  Tag,
  Wrench,
  X,
} from 'lucide-react';

export type NavSection =
  | 'dashboard'
  | 'sam'
  | 'orders'
  | 'inventory'
  | 'assets'
  | 'locations'
  | 'transfers'
  | 'stocktake'
  | 'shopping'
  | 'reports'
  | 'zones'
  | 'checklist'
  | 'specialist'
  | 'consumables'
  | 'suppliers'
  | 'settings';

export const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'sam', label: 'Sam', icon: MessageCircle },
  { id: 'orders', label: 'Orders', icon: ClipboardCheck },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'assets', label: 'Asset Register', icon: Tag },
  { id: 'locations', label: 'Locations & Vans', icon: MapPin },
  { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight },
  { id: 'stocktake', label: 'Stocktake', icon: ClipboardList },
  { id: 'shopping', label: 'Shopping List', icon: ShoppingCart },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'zones', label: 'Workshop Zones', icon: Wrench },
  { id: 'checklist', label: 'Fitout Checklist', icon: CheckSquare },
  { id: 'specialist', label: 'Specialist Tools', icon: Wrench },
  { id: 'consumables', label: 'Consumables', icon: Droplets },
  { id: 'suppliers', label: 'Suppliers', icon: Store },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface SidebarProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  onOpenScanner: () => void;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  userEmail: string;
}

export function Sidebar({
  active,
  onSelect,
  onOpenScanner,
  onSignOut,
  mobileOpen,
  onCloseMobile,
  userEmail,
}: SidebarProps) {
  const navContent = (
    <div className="flex flex-col h-full bg-[#161819] border-r border-[#292C2D]">
      <div className="flex items-center justify-between px-5 py-5 border-b border-[#292C2D]">
        <div className="flex items-center gap-3">
          <img src="/avorria-mark.svg" alt="Avorria" className="w-8 h-8 rounded-sm" />
          <div>
            <div className="text-xs font-semibold tracking-[0.22em] text-[#F4F4F0] uppercase">
              AVORRIA
            </div>
            <div className="text-[9px] tracking-[0.16em] text-[#89917A] uppercase mt-0.5">
              WORKSHOP OPS
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden text-[#F4F4F0]/60 hover:text-[#F4F4F0] p-1"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-3 pt-3">
        <button
          type="button"
          onClick={onOpenScanner}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 border border-[#89917A]/50 bg-[#202324] hover:border-[#89917A] text-xs font-medium text-[#F4F4F0] cursor-pointer"
        >
          <QrCode className="w-3.5 h-3.5 text-[#89917A]" />
          <span>Scan QR / Lookup</span>
        </button>
      </div>

      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onSelect(id);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-3 px-3 py-2 text-[13px] transition-colors cursor-pointer text-left border-l-2 ${
                isActive
                  ? 'border-[#89917A] bg-[#202324] text-[#F4F4F0] font-medium'
                  : 'border-transparent text-[#F4F4F0]/65 hover:text-[#F4F4F0] hover:bg-[#202324]/50'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#89917A]' : 'text-[#F4F4F0]/45'}`} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#292C2D] bg-[#161819]">
        <div className="text-[11px] text-[#F4F4F0]/50 truncate mb-2.5">{userEmail}</div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-1.5 border border-[#292C2D] bg-[#202324] hover:border-[#3a3e40] text-xs text-[#F4F4F0]/80 hover:text-[#F4F4F0] transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-60 shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={onCloseMobile} />
          <aside className="relative w-64 max-w-[80vw] h-full z-10">{navContent}</aside>
        </div>
      )}
    </>
  );
}
