import { ArrowLeftRight, Home, MapPin, Menu, Package } from 'lucide-react';
import type { NavSection } from './Sidebar';

export type MobileTab = 'home' | 'inventory' | 'locations' | 'transfers' | 'more';

interface BottomNavProps {
  activeSection: NavSection | 'more';
  onSelectTab: (tab: MobileTab) => void;
  openTransfersCount: number;
}

const MORE_SUBSECTIONS: NavSection[] = [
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
              {isActive && <span className="absolute top-0 inset-x-3 h-0.5 bg-[#89917A]" />}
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
