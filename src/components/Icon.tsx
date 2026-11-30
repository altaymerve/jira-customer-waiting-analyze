import type { SVGProps } from "react";

const PATHS = {
  overview: "M4 19V9m6 10V5m6 14v-7m4 7H2",
  assign: "M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm9 8v-1.2a3 3 0 0 0-2-2.8M16 5.2a3.5 3.5 0 0 1 0 6.6",
  bell: "M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Zm4 11.5a2.2 2.2 0 0 0 4 0",
  sprint: "M4 5h4.5v14H4V5Zm5.75 0h4.5v9h-4.5V5ZM15.5 5H20v12h-4.5V5Z",
  status: "m12 3 9 4.5-9 4.5-9-4.5L12 3Zm9 9-9 4.5L3 12m18 4.5L12 21l-9-4.5",
  sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0-13v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4",
  moon: "M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z",
  chevron: "m9 6 6 6-6 6",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v4.5l3 1.5",
  check: "m5 12.5 4.5 4.5L19 7.5",
  alert: "M12 4 2.8 19.5h18.4L12 4Zm0 6v4.5m0 3h.01",
  copy: "M9 9h10.5v11.5H9V9Zm-3.5 6H4.5V3.5H15V5",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 3-4.2-4.2",
  gauge: "m12 14 4-4M3.3 19a10 10 0 1 1 17.4 0",
  pool: "M4 6c0-1.1 3.6-2 8-2s8 .9 8 2-3.6 2-8 2-8-.9-8-2Zm0 0v6c0 1.1 3.6 2 8 2s8-.9 8-2V6M4 12v6c0 1.1 3.6 2 8 2s8-.9 8-2v-6",
  team: "M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm10 8v-1.2a3 3 0 0 0-2.2-2.9M15.5 5.3a3.5 3.5 0 0 1 0 6.4",
  board: "M4 4h5v16H4V4Zm5.5 0h5v10h-5V4ZM15 4h5v13h-5V4Z",
  list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18, ...rest }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...rest}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Marka işareti: bekleyen taleplerin sıralı çubukları. */
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <span aria-hidden className="brand-tile inline-flex shrink-0 items-center justify-center rounded-[10px]" style={{ width: size, height: size }}>
      <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 20 20" fill="none">
        <rect x="2" y="11" width="3.4" height="7" rx="1.2" fill="#fff" opacity="0.55" />
        <rect x="8.3" y="6" width="3.4" height="12" rx="1.2" fill="#fff" opacity="0.8" />
        <rect x="14.6" y="2" width="3.4" height="16" rx="1.2" fill="#fff" />
      </svg>
    </span>
  );
}
