import { num } from "@/lib/format";

export interface ChartPoint {
  label: string;
  value: number | null;
  n: number;
}

function niceMax(m: number) {
  const mag = 10 ** Math.floor(Math.log10(m || 1));
  return Math.ceil((m * 1.15) / mag) * mag; // yarısı da yuvarlak çıkar (ör. 70 → 35)
}

/**
 * Tek serili alan grafiği (SVG). İlk, son ve zirve noktası etiketli; her ayın üzerine
 * gelince (ya da odaklanınca) ipucu çıkar. Son ay devam ediyorsa son parça kesikli.
 */
export function AreaChart({
  id, points, format, color = "var(--primary)", ariaLabel, partialLast = false,
}: {
  id: string;
  points: ChartPoint[];
  format: (v: number) => string;
  color?: string;
  ariaLabel: string;
  partialLast?: boolean;
}) {
  const W = 500, H = 250, L = 34, R = 26, T = 36, B = 32;
  const present = points
    .map((p, i) => ({ ...p, i }))
    .filter((p): p is ChartPoint & { i: number; value: number } => p.value !== null);
  const max = niceMax(Math.max(...present.map((p) => p.value), 1));
  const x = (i: number) => L + (i * (W - L - R)) / Math.max(points.length - 1, 1);
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const peak = present.reduce((a, b) => (b.value > a.value ? b : a), present[0]);
  const labelled = new Set([present[0]?.i, present[present.length - 1]?.i, peak?.i]);
  const line = (pts: typeof present) => pts.map((p, k) => `${k ? "L" : "M"}${x(p.i)},${y(p.value)}`).join(" ");
  const solid = partialLast ? present.slice(0, -1) : present;
  const area = `${line(present)} L${x(present[present.length - 1].i)},${y(0)} L${x(present[0].i)},${y(0)} Z`;
  const slot = (W - L - R) / Math.max(points.length - 1, 1);

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} className="block h-auto w-full overflow-visible">
        <defs>
          <linearGradient id={`fill-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style={{ stopColor: color, stopOpacity: 0.28 }} />
            <stop offset="100%" style={{ stopColor: color, stopOpacity: 0 }} />
          </linearGradient>
        </defs>

        {[0, max / 2, max].map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} strokeWidth={1} strokeDasharray={t === 0 ? undefined : "2 5"} style={{ stroke: t === 0 ? "var(--line-strong)" : "var(--line)" }} />
            <text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize={12} style={{ fill: "var(--text-muted)" }}>{num(t, 0)}</text>
          </g>
        ))}
        {points.map((p, i) => (
          <text key={p.label} x={x(i)} y={H - 8} textAnchor="middle" fontSize={13} style={{ fill: "var(--text-muted)" }}>{p.label}</text>
        ))}

        <path d={area} style={{ fill: `url(#fill-${id})` }} />
        <path d={line(solid)} fill="none" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" style={{ stroke: color }} />
        {partialLast && present.length > 1 && (
          <path d={line(present.slice(-2))} fill="none" strokeWidth={2.4} strokeDasharray="4 5" strokeLinecap="round" style={{ stroke: color }} />
        )}

        {present.map((p) => {
          const tx = Math.min(W - 64, Math.max(64, x(p.i)));
          return (
            <g key={p.i} className="group outline-none" tabIndex={0} aria-label={`${p.label}: ${format(p.value)}, ${p.n} talep`}>
              <rect x={x(p.i) - slot / 2} y={T - 10} width={slot} height={H - T - B + 10} fill="transparent" />
              <line x1={x(p.i)} x2={x(p.i)} y1={T - 6} y2={y(0)} strokeWidth={1} className="opacity-0 group-hover:opacity-100 group-focus:opacity-100" style={{ stroke: "var(--line-strong)" }} />
              <circle cx={x(p.i)} cy={y(p.value)} r={5} strokeWidth={2.5} className="transition-[r] duration-200 group-hover:[r:7px] group-focus:[r:7px]" style={{ fill: color, stroke: "var(--page-bg)" }} />
              {labelled.has(p.i) && (
                <text x={x(p.i)} y={y(p.value) - 13} textAnchor="middle" fontSize={14.5} fontWeight={600} className="group-hover:opacity-0" style={{ fill: "var(--text-strong)" }}>
                  {format(p.value)}
                </text>
              )}
              <g className="pointer-events-none opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus:opacity-100" transform={`translate(${tx}, ${Math.max(2, y(p.value) - 58)})`}>
                <rect x={-62} width={124} height={50} rx={10} style={{ fill: "var(--overlay)", stroke: "var(--line-strong)" }} />
                <text y={20} textAnchor="middle" fontSize={12} style={{ fill: "var(--text-muted)" }}>{p.label} · {p.n} talep</text>
                <text y={40} textAnchor="middle" fontSize={15} fontWeight={600} style={{ fill: "var(--text-strong)" }}>{format(p.value)}</text>
              </g>
            </g>
          );
        })}
      </svg>
      <table className="sr-only">
        <caption>{ariaLabel}</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.label}>
              <th scope="row">{p.label}</th>
              <td>{p.value === null ? "veri yok" : format(p.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
