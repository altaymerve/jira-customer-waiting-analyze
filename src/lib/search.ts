import { fold } from "./assign";

/** Arama paletinde gösterilen talep özeti. */
export interface PaletteTicket {
  key: string;
  summary: string;
  module: string;
  customer: string;
  priority: string;
  /** Türkçe durum adı */
  status: string;
}

const alnum = (s: string) => fold(s).replace(/[^a-z0-9]/g, "");

/**
 * Talep araması. Türkçe karakter ve büyük/küçük harf farkı yoktur.
 *  - "1226", "mdm-1226", "MDM1226": talep numarası (tam eşleşme önce, sonra numaranın başı, sonra içinde geçenler)
 *  - Diğer metin: boşlukla ayrılan her sözcük özet, modül, müşteri, öncelik, durum veya numarada geçmelidir;
 *    sözcüğün özette geçmesi, yalnızca modülde/müşteride geçmesinden önce gelir.
 * Eşit puanda yeni talep (büyük numara) önce gelir. Boş sorgu sonuç döndürmez.
 */
export function searchTickets(items: PaletteTicket[], query: string, limit = 8): PaletteTicket[] {
  const q = fold(query).trim();
  if (!q) return [];
  const compact = alnum(q);
  const numberLike = /^(mdm)?\d+$/.test(compact);
  const digits = compact.replace(/^mdm/, "");

  const scored: { t: PaletteTicket; score: number; n: number }[] = [];
  for (const t of items) {
    const n = Number(t.key.replace(/\D/g, ""));
    if (numberLike) {
      const kd = t.key.replace(/\D/g, "");
      const score = kd === digits ? 0 : kd.startsWith(digits) ? 1 : kd.includes(digits) ? 2 : -1;
      if (score >= 0) scored.push({ t, score, n });
      continue;
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    const summary = fold(t.summary);
    const rest = fold(`${t.module} ${t.customer} ${t.priority} ${t.status} ${t.key}`);
    let score = 0;
    let ok = true;
    for (const tok of tokens) {
      if (summary.includes(tok)) score += summary.startsWith(tok) ? 0 : 1;
      else if (rest.includes(tok)) score += 3;
      else { ok = false; break; }
    }
    if (ok) scored.push({ t, score, n });
  }
  return scored.sort((a, b) => a.score - b.score || b.n - a.n).slice(0, limit).map((x) => x.t);
}
