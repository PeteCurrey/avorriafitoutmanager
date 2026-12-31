import { ArrowLeftRight, Home, MapPin, Menu, Package } from 'lucide-react';
import type { NavSection } from './Sidebar';

export type MobileTab = 'home' | 'inventory' | 'locations' | 'transfers' | 'more';

interface BottomNavProps {
  activeSection: NavSection | 'more';
  onSelectTab: (tab: MobileTab) => void;
  openTransfersCount: number;
}

const MORE_SUBSECTIONS: NavSection[] = [
  'sam',
  'orders',
  'assets',
  'shopping',
  'reports',
  'stocktake',
  'zones',
  'checklist',
  'specialist',
  'consumables',
  'suppliers',
  'settings',
];

export function getActiveMobileTab(section: NavSection | 'more'): MobileTab {
  if (section === 'dashboard') return 'home';
  if (section === 'inventory') return 'inventory';
  if (section === 'locations') return 'locations';
  if (section === 'transfers') return 'transfers';
  if (section === 'more' || MORE_SUBSECTIONS.includes(section)) return 'more';
  return 'home';
}

export function BottomNav({ activeSection, onSelectTab, openTransfersCount }: BottomNavProps) {
  const activeTab = getActiveMobileTab(activeSection);

  const tabs: Array<{ id: MobileTab; label: string; icon: typeof Home; badge?: number }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'inventory', label: 'Inventory', icon: Package },
    { id: 'locations', label: 'Locations', icon: MapPin },
    {
      id: 'transfers',
      label: 'Transfers',
      icon: ArrowLeftRight,
      badge: openTransfersCount > 0 ? openTransfersCount : undefined,
    },
    { id: 'more', label: 'More', icon: Menu },
  ];

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#F8F8F6]/95 backdrop-blur-md border-t border-[#161819]/[0.08] shadow-[0_-4px_16px_rgba(22,24,25,0.05)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-16 px-1.5">
        {tabs.map(({ id, label, icon: Icon, badge }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              className="relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] cursor-pointer"
            >
              <div
                className={`relative flex items-center justify-center w-11 h-7 rounded-full transition-colors ${
                  isActive ? 'bg-[#161819] text-white' : 'text-[#5C5E5B]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {badge !== undefined && (
                  <span className="absolute -top-1 -right-1.5 min-w-[16px] h-4 px-1 bg-[#89917A] text-white text-[10px] font-medium rounded-full flex items-center justify-center tabular-nums">
                    {badge > 99 ? '99+' : badge}
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] tracking-wide ${
                  isActive ? 'text-[#161819] font-medium' : 'text-[#848682]'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
