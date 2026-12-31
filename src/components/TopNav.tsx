import { useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Droplets,
  Home,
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
} from 'lucide-react';
import type { NavSection } from './Sidebar';

interface TopNavProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  onOpenScanner: () => void;
  onSignOut: () => void;
  userEmail: string;
}

const PRIMARY_LINKS: Array<{ id: NavSection; label: string; icon: typeof Home }> = [
  { id: 'dashboard', label: 'Today', icon: Home },
  { id: 'sam', label: 'Sam', icon: MessageCircle },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'assets', label: 'Assets', icon: Tag },
  { id: 'locations', label: 'Locations', icon: MapPin },
  { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight },
  { id: 'shopping', label: 'Shopping', icon: ShoppingCart },
  { id: 'orders', label: 'Orders', icon: ClipboardCheck },
];

const MORE_LINKS: Array<{ id: NavSection; label: string; icon: typeof Home }> = [
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'stocktake', label: 'Stocktake & Adjustments', icon: ClipboardList },
  { id: 'zones', label: 'Workshop Zones', icon: Wrench },
  { id: 'checklist', label: 'Fitout Checklist', icon: CheckSquare },
  { id: 'specialist', label: 'Specialist Equipment', icon: Wrench },
  { id: 'consumables', label: 'Consumables & Supplies', icon: Droplets },
  { id: 'suppliers', label: 'Suppliers Directory', icon: Store },
  { id: 'settings', label: 'Settings & Backups', icon: Settings },
];

export function TopNav({ active, onSelect, onOpenScanner, onSignOut, userEmail }: TopNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const isMoreActive = MORE_LINKS.some((m) => m.id === active);

  return (
    <header className="hidden lg:block sticky top-0 z-30 bg-[#E8E8E5]/90 backdrop-blur-md border-b border-[#161819]/[0.06]">
      <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
        {/* Left Wordmark */}
        <button
          type="button"
          onClick={() => onSelect('dashboard')}
          className="flex items-center gap-2.5 shrink-0 cursor-pointer"
        >
          <span className="text-[15px] font-semibold tracking-[0.28em] text-[#161819] uppercase">
            AVORRIA
          </span>
        </button>

        {/* Center Pill Navigation */}
        <nav aria-label="Primary desktop navigation" className="flex items-center gap-1.5">
          {PRIMARY_LINKS.map(({ id, label, icon: Icon }) => {
            const isActive = active === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onSelect(id);
                }}
                className={`inline-flex items-center gap-1.5 px-3 xl:px-3.5 py-1.5 rounded-full text-[12px] transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#161819] text-white shadow-sm font-normal'
                    : 'bg-[#F8F8F6] text-[#161819]/75 border border-[#161819]/[0.07] hover:bg-white hover:text-[#161819]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 hidden xl:block" />
                <span>{label}</span>
              </button>
            );
          })}

          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen((o) => !o)}
              className={`inline-flex items-center gap-1 px-3 xl:px-3.5 py-1.5 rounded-full text-[12px] transition-all cursor-pointer ${
                isMoreActive || moreOpen
                  ? 'bg-[#161819] text-white shadow-sm'
                  : 'bg-[#F8F8F6] text-[#161819]/75 border border-[#161819]/[0.07] hover:bg-white hover:text-[#161819]'
              }`}
            >
              <span>Workshop</span>
              <ChevronDown className="w-3 h-3 opacity-70" />
            </button>

            {moreOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMoreOpen(false)} />
                <div className="absolute right-0 mt-2 w-60 av-card py-1.5 z-20">
                  {MORE_LINKS.map(({ id, label, icon: Icon }) => {
                    const isSubActive = active === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setMoreOpen(false);
                          onSelect(id);
                        }}
                        className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-left transition-colors cursor-pointer ${
                          isSubActive
                            ? 'bg-[#F0F0ED] text-[#161819] font-medium'
                            : 'text-[#161819]/75 hover:bg-[#F0F0ED]/70 hover:text-[#161819]'
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 ${isSubActive ? 'text-[#89917A]' : 'text-[#848682]'}`} />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenScanner}
            title="Scan QR / Asset Lookup"
            className="w-8 h-8 rounded-full bg-[#F8F8F6] border border-[#161819]/[0.08] flex items-center justify-center text-[#161819]/75 hover:bg-white hover:text-[#161819] cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onSelect('settings')}
            title="Settings & Backups"
            className="w-8 h-8 rounded-full bg-[#F8F8F6] border border-[#161819]/[0.08] flex items-center justify-center text-[#161819]/75 hover:bg-white hover:text-[#161819] cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>

          <div className="hidden xl:flex items-center gap-2 pl-2 pr-3 py-1 rounded-full bg-[#F8F8F6] border border-[#161819]/[0.08]">
            <div className="w-5 h-5 rounded-full bg-[#161819] text-white text-[10px] flex items-center justify-center font-medium">
              PC
            </div>
            <div className="leading-tight">
              <div className="text-[11px] font-medium text-[#161819]">Peter Currey</div>
              <div className="text-[9px] text-[#848682] truncate max-w-[110px]">{userEmail}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            title="Sign Out"
            className="w-8 h-8 rounded-full bg-[#F8F8F6] border border-[#161819]/[0.08] flex items-center justify-center text-[#161819]/75 hover:bg-white hover:text-[#161819] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
