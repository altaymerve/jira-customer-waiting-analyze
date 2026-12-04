import Link from "next/link";
import type { TicketScore } from "@/lib/jobScore";
import { dur, num, pct } from "@/lib/format";
import { Badge } from "./ui";

/** İş skoru rozeti: "Zor · 78". Seviye yazıyla verilir; uyarı rengi kullanılmaz. */
export function JobScoreBadge({ level, total }: { level: string; total: number }) {
  return (
    <Badge tone={level === "Zor" ? "primary" : "neutral"}>
      <span className="sr-only">İş skoru: </span>
      {level} · {total}
    </Badge>
  );
}

const RAW: Record<TicketScore["parts"][number]["id"], (x: number) => string> = {
  effort: (x) => `${num(x)} adam/gün`,
  similar: (x) => dur(x),
  topics: (x) => `${x} konu`,
  returns: (x) => pct(x),
};

/** Talep Detayı: skorun dökümü, hangi bileşenin kaç puan getirdiği. */
export function JobScoreBreakdown({ score }: { score: TicketScore }) {
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <span className="text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-strong">
          {score.total}<span className="text-[15px] font-normal text-muted"> / 100</span>
        </span>
        <JobScoreBadge level={score.level} total={score.total} />
        {score.splitCandidate && <Badge tone="neutral">Bölünmeye Aday</Badge>}
      </div>
      {score.splitCandidate && (
        <p className="mb-3 text-[13px] leading-snug text-body">
          Zor bir iş ve hiçbir geliştiricinin boş kapasitesine sığmıyor. Yalnızca işaretlenir, iş bölünmez.
        </p>
      )}
      <ul aria-label="Skor dökümü" className="space-y-2 rounded-xl bg-surface p-2">
        {score.parts.map((p) => (
          <li key={p.id} className="rounded-lg bg-overlay px-3.5 py-3 shadow-raised">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="text-[13.5px] font-medium text-strong">{p.label}</span>
              <span className="text-[13.5px] font-semibold tabular-nums text-strong">
                {p.points} <span className="font-normal text-muted">/ {num(p.max)} puan</span>
              </span>
            </div>
            <p className="mt-0.5 text-small text-muted">{RAW[p.id](p.raw)}</p>
            <div aria-hidden className="mt-2 h-1.5 rounded-full bg-sunken">
              <div className="h-full rounded-full bg-primary" style={{ width: `${p.value * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      {score.similarKeys.length > 0 && (
        <p className="mt-3 text-[12.5px] leading-snug text-muted">
          Benzer işler:{" "}
          {score.similarKeys.map((k, i) => (
            <span key={k}>
              {i > 0 && ", "}
              <Link href={`/talep/${k}`} className="font-mono text-primary-ink underline-offset-2 hover:underline">{k}</Link>
            </span>
          ))}
          . Seviyeler: 0–39 Kolay, 40–69 Orta, 70–100 Zor. Ağırlıklar bir varsayımdır.
        </p>
      )}
    </>
  );
}
