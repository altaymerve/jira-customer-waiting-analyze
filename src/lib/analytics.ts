import { HOUR, DAY } from "./generate";
import { STATUS_INFO, isTerminal, type Group } from "./statuses";
import { PRIORITIES, type ModuleName, type Priority, type StatusName, type Ticket } from "./types";

export interface Segment {
  key: string;
  status: StatusName;
  start: number;
  end: number;
  hours: number;
  /** Talep hâlâ bu durumda mı? (süre `now`a kadar sayılır) */
  open: boolean;
}

/** Süreler takvim saatiyle ölçülür (iş saati değil). */
export function segments(t: Ticket, now: number): Segment[] {
  const tr = t.transitions;
  return tr.map((x, i) => {
    const last = i === tr.length - 1;
    const terminal = isTerminal(x.to);
    const end = last ? (terminal ? x.at : now) : tr[i + 1].at;
    return { key: t.key, status: x.to, start: x.at, end, hours: (end - x.at) / HOUR, open: last && !terminal };
  });
}

export function currentStatus(t: Ticket): StatusName {
  return t.transitions[t.transitions.length - 1].to;
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * İlk dönüş = "Waiting for Support" durumunda geçen süre.
 * Talep hâlâ destekte bekliyorsa geçen süre alt sınır olarak sayılır.
 */
export function firstResponseHours(t: Ticket, now: number): number | null {
  const seg = segments(t, now).find((s) => s.status === "Waiting for Support");
  return seg ? seg.hours : null;
}

export function resolvedAt(t: Ticket): number | null {
  return t.transitions.find((x) => x.to === "Done")?.at ?? null;
}

export function resolutionDays(t: Ticket): number | null {
  const at = resolvedAt(t);
  return at === null ? null : (at - t.created) / DAY;
}

/** Istanbul saatine göre "2026-10" biçiminde ay anahtarı. */
export const monthKey = (ms: number) => new Date(ms + 3 * HOUR).toISOString().slice(0, 7);

export const MONTH_LABELS: Record<string, string> = {
  "06": "Haz", "07": "Tem", "08": "Ağu", "09": "Eyl", "10": "Eki", "11": "Kas",
};
export const monthLabel = (k: string) => MONTH_LABELS[k.slice(5)] ?? k;

export interface MonthPoint { month: string; value: number | null; n: number }

export function monthlyMedian(
  tickets: Ticket[],
  months: string[],
  pick: (t: Ticket) => { month: string; value: number } | null,
): MonthPoint[] {
  const buckets = new Map<string, number[]>(months.map((m) => [m, []]));
  for (const t of tickets) {
    const p = pick(t);
    if (p && buckets.has(p.month)) buckets.get(p.month)!.push(p.value);
  }
  return months.map((m) => ({ month: m, value: median(buckets.get(m)!), n: buckets.get(m)!.length }));
}

export interface WaitRow { status: StatusName; group: Group; totalHours: number; medianHours: number; visits: number }

/** Her durum için: toplam kaybedilen süre ve ziyaret başına tipik. */
export function statusStats(tickets: Ticket[], now: number): WaitRow[] {
  const acc = new Map<StatusName, number[]>();
  for (const t of tickets) {
    for (const s of segments(t, now)) {
      if (isTerminal(s.status)) continue;
      if (!acc.has(s.status)) acc.set(s.status, []);
      acc.get(s.status)!.push(s.hours);
    }
  }
  return [...acc.entries()].map(([status, hs]) => ({
    status,
    group: STATUS_INFO[status].group,
    totalHours: hs.reduce((a, b) => a + b, 0),
    medianHours: median(hs) ?? 0,
    visits: hs.length,
  }));
}

/** Pareto: yalnızca bekleme (wait) durumları, toplam saate göre azalan, kümülatif yüzdeyle. */
export function waitPareto(tickets: Ticket[], now: number) {
  const rows = statusStats(tickets, now)
    .filter((r) => STATUS_INFO[r.status].kind === "wait")
    .sort((a, b) => b.totalHours - a.totalHours);
  const total = rows.reduce((s, r) => s + r.totalHours, 0);
  let run = 0;
  return rows.map((r) => {
    run += r.totalHours;
    return { ...r, share: total ? r.totalHours / total : 0, cumulative: total ? run / total : 0 };
  });
}

/** Üç bekleme türü (Destek / Müşteri / Satış) için toplam ve pay. */
export function waitByGroup(tickets: Ticket[], now: number) {
  const rows = statusStats(tickets, now).filter((r) => STATUS_INFO[r.status].kind === "wait");
  const groups: Group[] = ["Destek", "Müşteri", "Satış"];
  const total = rows.reduce((s, r) => s + r.totalHours, 0);
  return groups.map((g) => {
    const hours = rows.filter((r) => r.group === g).reduce((s, r) => s + r.totalHours, 0);
    return { group: g, hours, share: total ? hours / total : 0 };
  });
}

export function firstResponseByPriority(tickets: Ticket[], now: number) {
  return PRIORITIES.map((p) => {
    const xs = tickets
      .filter((t) => t.priority === p)
      .map((t) => firstResponseHours(t, now))
      .filter((x): x is number => x !== null);
    return { priority: p as Priority, median: median(xs), n: xs.length };
  });
}

/** Modül bazında bir talebin toplam bekleme (wait) süresinin tipik değeri. */
export function waitByModule(tickets: Ticket[], modules: readonly ModuleName[], now: number) {
  return modules.map((m) => {
    const xs = tickets
      .filter((t) => t.module === m)
      .map((t) =>
        segments(t, now)
          .filter((s) => STATUS_INFO[s.status].kind === "wait")
          .reduce((a, s) => a + s.hours, 0),
      );
    return { module: m, median: median(xs), n: xs.length };
  });
}

export function isOpen(t: Ticket) {
  return !isTerminal(currentStatus(t));
}
