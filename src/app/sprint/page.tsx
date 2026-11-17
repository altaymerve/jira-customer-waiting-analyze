import Link from "next/link";
import { Accent, Avatar, Badge, PageHead, Panel } from "@/components/ui";
import { currentStatus } from "@/lib/analytics";
import { rankAssignees, type Ranked } from "@/lib/assign";
import { currentLoads, dataset, history } from "@/lib/data";
import { fmtDate, num } from "@/lib/format";
import { STATUS_INFO } from "@/lib/statuses";
import { PRIORITIES, type Priority, type Ticket } from "@/lib/types";

export const metadata = { title: "Sprint Planı · Talep Akış Analizi" };

interface Plan {
  ticket: Ticket;
  pick: Ranked;
  over: boolean;
}

const PRIO_COLOR: Record<Priority, string> = {
  Highest: "var(--st-critical)",
  High: "var(--st-serious)",
  Medium: "var(--text-muted)",
  Low: "var(--text-muted)",
  Lowest: "var(--text-muted)",
};

export default function SprintPage() {
  const { tickets, people } = dataset;
  const loads = currentLoads();

  const candidates = tickets
    .filter((t) => ["Ready For Development", "Backlog"].includes(currentStatus(t)))
    .sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || a.created - b.created);

  // Açgözlü yerleştirme: her iş için en yüksek puanlı, kapasitesi yeten kişi.
  const used: Record<string, number> = { ...loads };
  const plans: Plan[] = candidates.map((t) => {
    const ranked = rankAssignees(
      { summary: t.summary, module: t.module, priority: t.priority, customer: t.customer, effortDays: t.effortDays, tags: t.tags },
      history, people, used,
    );
    const fits = ranked.find((r) => (used[r.person.name] ?? 0) + t.effortDays <= r.person.capacityDays);
    const pick = fits ?? ranked[0];
    used[pick.person.name] = (used[pick.person.name] ?? 0) + t.effortDays;
    return { ticket: t, pick, over: !fits };
  });

  const total = plans.reduce((s, p) => s + p.ticket.effortDays, 0);
  const overCount = plans.filter((p) => p.over).length;

  return (
    <>
      <PageHead
        eyebrow="Sprint Planı"
        title={<>Sprint Planı <Accent>Taslağı</Accent></>}
        lede={`Geliştirmeye hazır ${candidates.length} iş, toplam ${num(total)} adam/gün. Her iş için kısa bir not ve önerilen kişi; kapasiteye sığan en yüksek puanlı kişi seçilir, kimse sığmıyorsa iş işaretlenir (${overCount} iş sığmıyor). Toplantıda tartışmak için bir başlangıç, karar değil.`}
      />

      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {people.map((p, k) => {
          const now = loads[p.name] ?? 0;
          const after = used[p.name] ?? 0;
          const over = after > p.capacityDays;
          const mine = plans.filter((x) => x.pick.person.id === p.id);
          return (
            <section key={p.id} className="panel rise flex flex-col" style={{ ["--i" as string]: k + 1 }} aria-label={`${p.name} sütunu`}>
              <header className="border-b border-line p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={p.name} />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[15px] font-semibold">{p.name}</h2>
                    <p className="truncate text-[12px] text-muted">{p.modules.join(" · ")}</p>
                  </div>
                  <span className="text-right text-[13px] text-body">
                    <span className="font-semibold text-strong">{num(after)}</span> / {p.capacityDays}
                  </span>
                </div>
                <div className="relative mt-3 h-2 rounded-full bg-sunken" aria-hidden>
                  <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, (after / p.capacityDays) * 100)}%`, background: over ? "var(--st-critical)" : "var(--primary)" }} />
                  <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, (now / p.capacityDays) * 100)}%`, background: "var(--text-body)" }} />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11.5px] text-muted">
                  <span>Mevcut yük {num(now)} gün</span>
                  {over && <Badge tone="critical">Kapasiteyi Aşıyor</Badge>}
                </div>
              </header>

              <ul className="flex flex-1 flex-col gap-2.5 p-3">
                {mine.length === 0 && (
                  <li className="rounded-md border border-dashed border-line-strong px-3 py-6 text-center text-[13px] text-muted">
                    Bu sprint için iş önerilmedi
                  </li>
                )}
                {mine.map(({ ticket: t, pick, over: tooBig }) => (
                  <li key={t.key} className="rounded-md border border-line bg-page p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <Link href={`/talep/${t.key}`} className="font-mono text-[12.5px] text-primary-ink underline-offset-2 hover:underline">{t.key}</Link>
                      <span className="inline-flex items-center gap-1.5 text-[11.5px] text-body">
                        <span aria-hidden className="size-1.5 rounded-full" style={{ background: PRIO_COLOR[t.priority] }} />
                        {t.priority}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[14px] font-medium leading-snug text-strong">{t.summary}</p>
                    <p className="mt-1.5 text-[12px] leading-snug text-muted">
                      {t.module} · {t.customer} · {fmtDate(t.created)}’de açıldı · {STATUS_INFO[currentStatus(t)].tr}
                      {t.scoped && " · kapsamlı iş, ücret teklifi gerekir"}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <Badge tone="primary">{num(t.effortDays)} adam/gün</Badge>
                      <span className="text-[12px] tabular-nums text-muted">Puan {num(pick.score, 0)}</span>
                      {tooBig && <Badge tone="serious">Kapasite Yetmiyor</Badge>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <Panel i={8} className="mt-5">
        <p className="text-[13px] leading-relaxed text-muted">
          Kapasite çubuğu: koyu parça mevcut açık iş yükü (devam eden işlerin kalan eforu), renkli parça bu taslakla eklenenler.
          Sprint başına adam/gün kapasite bir varsayımdır.
        </p>
      </Panel>
    </>
  );
}
