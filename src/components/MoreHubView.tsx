import {
  BarChart3,
  CheckSquare,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Droplets,
  MapPin,
  MessageCircle,
  QrCode,
  Settings,
  ShoppingCart,
  Store,
  Tag,
  Wrench,
} from 'lucide-react';
import type { NavSection } from './Sidebar';

interface MoreHubViewProps {
  draftsCount: number;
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
  draftsCount,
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
      section: 'sam',
      title: 'Sam',
      subtitle: 'Ask your AI stores manager what to buy or where it is',
      stat: 'Ask',
      icon: MessageCircle,
    },
    {
      section: 'orders',
      title: 'Orders',
      subtitle: 'Drafts to check, orders to arrive and invoices to read',
      stat: draftsCount ? `${draftsCount} to check` : 'Open',
      icon: ClipboardCheck,
    },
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl av-heading">More &amp; Operations</h1>
          <p className="text-xs text-[#848682] mt-0.5">
            Assets, procurement, stocktaking, reports &amp; workshop fitout.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenScanner}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-4 av-btn-primary text-xs cursor-pointer"
        >
          <QrCode className="w-3.5 h-3.5" />
          <span>Scan QR</span>
        </button>
      </div>

      <div className="space-y-2.5">
        {items.map(({ section, title, subtitle, stat, icon: Icon }) => (
          <button
            key={section}
            type="button"
            onClick={() => onSelectSection(section)}
            className="w-full flex items-center justify-between gap-3 av-card p-3.5 text-left active:scale-[0.99] transition-transform cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#F0F0ED] flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4 text-[#161819]" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#161819]">{title}</div>
                <div className="text-[11px] text-[#848682] truncate">{subtitle}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] tabular-nums text-[#89917A] font-medium">{stat}</span>
              <ChevronRight className="w-4 h-4 text-[#848682]" />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
