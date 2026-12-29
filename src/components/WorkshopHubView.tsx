import { CheckSquare, ChevronRight, Droplets, MapPin, Store, Wrench } from 'lucide-react';
import type { NavSection } from './Sidebar';

interface WorkshopHubViewProps {
  zonesCount: number;
  zonesReadyCount: number;
  tasksOpenCount: number;
  specialistCount: number;
  consumablesCount: number;
  suppliersCount: number;
  onSelectSection: (section: NavSection) => void;
}

export function WorkshopHubView({
  zonesCount,
  zonesReadyCount,
  tasksOpenCount,
  specialistCount,
  consumablesCount,
  suppliersCount,
  onSelectSection,
}: WorkshopHubViewProps) {
  const cards: Array<{
    section: NavSection;
    title: string;
    subtitle: string;
    stat: string;
    icon: typeof MapPin;
  }> = [
    {
      section: 'zones',
      title: 'Workshop Zones',
      subtitle: 'Sprinter L3H2 physical bays & storage locations',
      stat: `${zonesReadyCount}/${zonesCount} ready`,
      icon: MapPin,
    },
    {
      section: 'checklist',
      title: 'Fitout Checklist',
      subtitle: 'Vehicle preparation, electrical & safety tasks',
      stat: `${tasksOpenCount} open`,
      icon: CheckSquare,
    },
    {
      section: 'specialist',
      title: 'Specialist Equipment',
      subtitle: 'Precision alignment, suspension & diagnostics',
      stat: `${specialistCount} items`,
      icon: Wrench,
    },
    {
      section: 'consumables',
      title: 'Consumables & Supplies',
      subtitle: 'Greases, fluids, cables, pads & workshop PPE',
      stat: `${consumablesCount} items`,
      icon: Droplets,
    },
    {
      section: 'suppliers',
      title: 'Suppliers Directory',
      subtitle: 'Trade accounts, websites & purchasing notes',
      stat: `${suppliersCount} suppliers`,
      icon: Store,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="border-b border-[#292C2D] pb-3">
        <h1 className="text-lg font-semibold text-[#F4F4F0] tracking-tight">Workshop Operations</h1>
        <p className="text-xs text-[#F4F4F0]/55 mt-0.5">
          Sprinter L3H2 fitout zones, tasks, specialist tooling, consumables &amp; trade suppliers.
        </p>
      </div>

      <div className="space-y-2.5">
        {cards.map(({ section, title, subtitle, stat, icon: Icon }) => (
          <button
            key={section}
            type="button"
            onClick={() => onSelectSection(section)}
            className="w-full flex items-center justify-between gap-3 border border-[#292C2D] bg-[#202324] active:bg-[#292C2D] p-4 text-left cursor-pointer"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-10 h-10 bg-[#161819] border border-[#292C2D] flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5 text-[#89917A]" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#F4F4F0]">{title}</div>
                <div className="text-xs text-[#F4F4F0]/55 mt-0.5 leading-snug">{subtitle}</div>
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
