import { Home, Package, Settings, ShoppingCart, Wrench } from 'lucide-react';
import type { NavSection } from './Sidebar';

export type MobileTab = 'home' | 'inventory' | 'shopping' | 'workshop' | 'settings';

interface BottomNavProps {
  activeSection: NavSection | 'workshop';
  onSelectTab: (tab: MobileTab) => void;
  outstandingShoppingCount: number;
}

const WORKSHOP_SUBSECTIONS: NavSection[] = ['zones', 'checklist', 'specialist', 'consumables', 'suppliers'];

export function getActiveMobileTab(section: NavSection | 'workshop'): MobileTab {
  if (section === 'dashboard') return 'home';
  if (section === 'inventory') return 'inventory';
  if (section === 'shopping') return 'shopping';
  if (section === 'settings') return 'settings';
  if (section === 'workshop' || WORKSHOP_SUBSECTIONS.includes(section)) return 'workshop';
  return 'home';
}

export function BottomNav({ activeSection, onSelectTab, outstandingShoppingCount }: BottomNavProps) {
  const activeTab = getActiveMobileTab(activeSection);

  const tabs: Array<{ id: MobileTab; label: string; icon: typeof Home; badge?: number }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'inventory', label: 'Inventory', icon: Package },
    {
      id: 'shopping',
      label: 'Shopping',
      icon: ShoppingCart,
      badge: outstandingShoppingCount > 0 ? outstandingShoppingCount : undefined,
    },
    { id: 'workshop', label: 'Workshop', icon: Wrench },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#161819]/95 backdrop-blur-sm border-t border-[#292C2D] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-16">
        {tabs.map(({ id, label, icon: Icon, badge }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] active:bg-[#202324] transition-colors cursor-pointer ${
                isActive ? 'text-[#89917A]' : 'text-[#F4F4F0]/60'
              }`}
            >
              {isActive && (
                <span className="absolute top-0 inset-x-4 h-0.5 bg-[#89917A]" />
              )}
              <div className="relative">
                <Icon className="w-5 h-5" />
                {badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 bg-[#89917A] text-[#161819] text-[10px] font-semibold rounded-full flex items-center justify-center tabular-nums">
                    {badge > 99 ? '99+' : badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium tracking-wide">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
