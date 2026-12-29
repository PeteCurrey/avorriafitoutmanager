import {
  BarChart3,
  CheckSquare,
  ChevronRight,
  ClipboardList,
  Droplets,
  MapPin,
  QrCode,
  Settings,
  ShoppingCart,
  Store,
  Tag,
  Wrench,
} from 'lucide-react';
import type { NavSection } from './Sidebar';

interface MoreHubViewProps {
  assetsCount: number;
  shoppingCount: number;
  zonesReadyCount: number;
  zonesCount: number;
  tasksOpenCount: number;
  suppliersCount: number;
  onSelectSection: (section: NavSection) => void;
  onOpenScanner: () => void;
}

export function MoreHubView({
  assetsCount,
  shoppingCount,
  zonesReadyCount,
  zonesCount,
  tasksOpenCount,
  suppliersCount,
  onSelectSection,
  onOpenScanner,
}: MoreHubViewProps) {
  const items: Array<{
    section: NavSection;
    title: string;
    subtitle: string;
    stat: string;
    icon: typeof Tag;
  }> = [
    {
      section: 'assets',
      title: 'Asset Register',
      subtitle: 'Individual tracked tools, serials, condition & maintenance',
      stat: `${assetsCount} assets`,
      icon: Tag,
    },
    {
      section: 'shopping',
      title: 'Shopping List',
      subtitle: 'Outstanding procurement grouped by supplier',
      stat: `${shoppingCount} needed`,
      icon: ShoppingCart,
    },
    {
      section: 'reports',
      title: 'Reports & Exports',
      subtitle: 'Location, vehicle, valuation, movement & stock reports',
      stat: 'CSV / Print',
      icon: BarChart3,
    },
    {
      section: 'stocktake',
      title: 'Stocktake & Adjustments',
      subtitle: 'Physical location counts, discrepancies & reconciliations',
      stat: 'Count stock',
      icon: ClipboardList,
    },
    {
      section: 'zones',
      title: 'Workshop Fitout Zones',
      subtitle: 'Sprinter L3H2 bays, storage & installation status',
      stat: `${zonesReadyCount}/${zonesCount} ready`,
      icon: MapPin,
    },
    {
      section: 'checklist',
      title: 'Fitout Checklist',
      subtitle: 'Physical vehicle preparation & safety sign-off',
      stat: `${tasksOpenCount} open`,
      icon: CheckSquare,
    },
    {
      section: 'specialist',
      title: 'Specialist Equipment',
      subtitle: 'Precision alignment, suspension & diagnostic tools',
      stat: 'View all',
      icon: Wrench,
    },
    {
      section: 'consumables',
      title: 'Consumables & Supplies',
      subtitle: 'Greases, fluids, cables, pads & workshop PPE',
      stat: 'View all',
      icon: Droplets,
    },
    {
      section: 'suppliers',
      title: 'Suppliers Directory',
      subtitle: 'Trade accounts, websites & purchasing notes',
      stat: `${suppliersCount} suppliers`,
      icon: Store,
    },
    {
      section: 'settings',
      title: 'Settings & Backups',
      subtitle: 'JSON/CSV backups, Supabase sync & session',
      stat: 'System',
      icon: Settings,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-[#292C2D] pb-3">
        <div>
          <h1 className="text-lg font-semibold text-[#F4F4F0] tracking-tight">More &amp; Operations</h1>
          <p className="text-xs text-[#F4F4F0]/55 mt-0.5">
            Assets, procurement, stocktaking, reports &amp; workshop fitout.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenScanner}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 border border-[#89917A]/50 bg-[#202324] text-xs font-medium text-[#F4F4F0] cursor-pointer"
        >
          <QrCode className="w-4 h-4 text-[#89917A]" />
          <span>Scan QR</span>
        </button>
      </div>

      <div className="space-y-2">
        {items.map(({ section, title, subtitle, stat, icon: Icon }) => (
          <button
            key={section}
            type="button"
            onClick={() => onSelectSection(section)}
            className="w-full flex items-center justify-between gap-3 border border-[#292C2D] bg-[#202324] active:bg-[#292C2D] p-3.5 text-left cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 bg-[#161819] border border-[#292C2D] flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4 text-[#89917A]" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#F4F4F0]">{title}</div>
                <div className="text-[11px] text-[#F4F4F0]/55 truncate">{subtitle}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] tabular-nums text-[#89917A] font-medium">{stat}</span>
              <ChevronRight className="w-4 h-4 text-[#F4F4F0]/40" />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
