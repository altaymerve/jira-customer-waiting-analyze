import {
  ArrowRight, Bell, ChartColumn, Check, ChevronRight, Clock, Columns3, Copy, Database, Gauge, Kanban, Layers, List,
  Moon, Search, Settings, Sun, TriangleAlert, UserRoundCheck, Users, type LucideIcon,
} from "lucide-react";
import type { SVGProps } from "react";

/** Simge adı -> lucide-react simgesi (dev-starter ile aynı simge kümesi). Adlar uygulamanın diliyle kalır; yeni simge buraya eklenir. */
const ICONS = {
  overview: ChartColumn,
  assign: UserRoundCheck,
  bell: Bell,
  sprint: Kanban,
  status: Layers,
  sun: Sun,
  moon: Moon,
  chevron: ChevronRight,
  arrow: ArrowRight,
  clock: Clock,
  check: Check,
  alert: TriangleAlert,
  copy: Copy,
  search: Search,
  settings: Settings,
  gauge: Gauge,
  pool: Database,
  team: Users,
  board: Columns3,
  list: List,
} as const satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 18, strokeWidth = 1.75, ...rest }: { name: IconName; size?: number } & Omit<SVGProps<SVGSVGElement>, "ref">) {
  const Glyph = ICONS[name];
  return <Glyph aria-hidden size={size} strokeWidth={strokeWidth} {...rest} />;
}

/**
 * Marka işareti: kuyruktan akan talepler (kademeli üç çubuk + uçta nokta). Zemin seçili paletin renginden gelir.
 * Aynı geometri `src/app/icon.svg` ve `src/lib/brand-art.tsx` içinde de var; birini değiştirirsen üçünü de değiştir.
 */
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <span aria-hidden className="brand-tile inline-flex shrink-0 items-center justify-center rounded-[10px]" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <rect x="13" y="14" width="26" height="9" rx="4.5" fill="#fff" opacity="0.55" />
        <rect x="21" y="27.5" width="30" height="9" rx="4.5" fill="#fff" />
        <rect x="13" y="41" width="19" height="9" rx="4.5" fill="#fff" opacity="0.8" />
        <circle cx="43" cy="45.5" r="4.5" fill="#fff" />
      </svg>
    </span>
  );
}
