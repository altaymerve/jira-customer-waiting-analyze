"use client";

import Link from "next/link";
import { useState } from "react";
import { num } from "@/lib/format";
import {
  SORTS, STAGE, STAGE_ORDER, filterRows, sortRows, type ReminderRow, type ReminderStage, type SortKey,
} from "@/lib/remindersView";
import { CopyButton } from "./CopyButton";
import { Icon } from "./Icon";
import { Badge, EmptyState, Mono, Panel, Ring } from "./ui";

const select =
  "min-h-10 rounded-md border border-line-strong bg-surface px-3 text-[13.5px] text-strong pointer-coarse:min-h-11";

function Steps({ r, reminderDays, closeAfter }: { r: ReminderRow; reminderDays: number[]; closeAfter: number }) {
  return (
    <ol className="flex items-center gap-1.5" aria-label="Hatırlatma adımları">
      {reminderDays.map((d) => {
        const done = r.due.includes(d);
        return (
          <li
            key={d}
            className={`t-brand inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-[11.5px] font-medium ${
              done ? "bg-strong text-page" : "bg-sunken text-muted"
            }`}
          >
            {done && <Icon name="check" size={11} />}
            {d === closeAfter ? `${closeAfter}. Gün Son` : `${d}. Gün`}
          </li>
        );
      })}
    </ol>
  );
}

/** Takip listesi: aşamaya göre süzülür, dört ölçüte göre sıralanır. Seçimler yalnızca bu sayfada durur, yenilenince sıfırlanır. */
export function ReminderList({
  rows, reminderDays, closeAfter,
}: { rows: ReminderRow[]; reminderDays: number[]; closeAfter: number }) {
  const [sort, setSort] = useState<SortKey>("kalan");
  const [stage, setStage] = useState<ReminderStage | "hepsi">("hepsi");
  const shown = sortRows(filterRows(rows, stage), sort);
  const count = (s: ReminderStage) => rows.filter((r) => r.stage === s).length;

  const chip = (id: ReminderStage | "hepsi", text: string, n: number) => (
    <button
      key={id}
      type="button"
      aria-pressed={stage === id}
      onClick={() => setStage(id)}
      className={`t-brand min-h-9 rounded-full px-3.5 text-[13px] pointer-coarse:min-h-11 ${
        stage === id ? "bg-primary-wash font-medium text-primary-ink" : "bg-surface text-body hover:bg-raised"
      }`}
    >
      {text} <span className="text-muted">({n})</span>
    </button>
  );

  return (
    <Panel
      i={5}
      title="Takip Listesi"
      note="Satıra tıklayınca hatırlatma taslağı açılır. Aşamaya göre süzebilir, dört ölçüte göre sıralayabilirsin."
      padded={false}
      aside={
        <label className="flex shrink-0 items-center gap-2 text-[12.5px] text-muted">
          <span className="hidden sm:inline">Sırala</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className={select} aria-label="Sıralama ölçütü">
            {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
      }
    >
      <div className="flex flex-wrap items-center gap-2 px-5 pb-3 sm:px-6" role="group" aria-label="Aşamaya göre süz">
        {chip("hepsi", "Tümü", rows.length)}
        {STAGE_ORDER.map((s) => chip(s, STAGE[s].text, count(s)))}
      </div>
      <p role="status" aria-live="polite" className="px-5 pb-2 text-[12.5px] text-muted sm:px-6">
        {shown.length} / {rows.length} talep gösteriliyor
      </p>

      {rows.length === 0 && (
        <div className="px-5 pb-5 sm:px-6">
          <EmptyState icon="check" title="Müşteri yanıtı bekleyen talep yok">
            Şu an hiçbir talep müşteri durumunda değil, hatırlatma gerekmiyor.
          </EmptyState>
        </div>
      )}
      {rows.length > 0 && shown.length === 0 && (
        <div className="px-5 pb-5 sm:px-6">
          <EmptyState title="Bu aşamada talep yok">
            <button type="button" onClick={() => setStage("hepsi")} className="font-medium text-primary-ink underline underline-offset-2">
              Tümünü göster
            </button>
          </EmptyState>
        </div>
      )}

      <ul className="divide-y divide-line px-5 pb-2 sm:px-6">
        {shown.map((r) => {
          const st = STAGE[r.stage];
          return (
            <li key={r.key} className="py-4">
              <details>
                <summary className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-3">
                  <Ring value={r.daysWaiting / closeAfter} size={60} stroke={5} color={st.color}>
                    <span className="leading-none">
                      <span className="block text-[18px] font-semibold tabular-nums text-strong">{num(r.daysWaiting, 0)}</span>
                      <span className="block text-[10px] text-muted">gün</span>
                    </span>
                  </Ring>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-x-2">
                      <Mono>{r.key}</Mono>
                      <span className="text-[12px] text-muted">{r.customer} · {r.priority}</span>
                    </span>
                    <span className="mt-0.5 block text-[15px] font-medium text-strong">{r.summary}</span>
                    <span className="mt-0.5 block text-[12.5px] text-muted">
                      {r.statusTr} · {r.enteredLabel}’ten beri
                      {r.nextLabel && ` · ${r.nextLabel}`}
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-2">
                    <Badge tone={st.tone}>{r.daysLeft > 0 ? `${num(r.daysLeft)} gün kaldı` : "Süre Doldu"}</Badge>
                    <Icon name="chevron" size={16} className="chev t-brand text-muted" />
                  </span>
                  <span className="col-span-3 sm:col-start-2 sm:col-span-2">
                    <Steps r={r} reminderDays={reminderDays} closeAfter={closeAfter} />
                  </span>
                </summary>
                <div className="mt-4 sm:ml-[76px]">
                  <Link
                    href={`/talep/${r.key}`}
                    className="t-brand mb-3 inline-flex min-h-9 items-center gap-1.5 text-[13.5px] font-medium text-primary-ink hover:underline pointer-coarse:min-h-11"
                  >
                    Talep Detayını Aç <Icon name="arrow" size={15} />
                  </Link>
                  <div className="floating border border-line">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3">
                      <div className="min-w-0">
                        <div className="text-[11.5px] uppercase tracking-wide text-muted">Taslak · {r.draftDay}. gün hatırlatması</div>
                        <div className="mt-0.5 text-[14.5px] font-semibold text-strong">{r.mailSubject}</div>
                      </div>
                      <CopyButton text={`Konu: ${r.mailSubject}\n\n${r.mailBody}`} label="Taslağı Kopyala" />
                    </div>
                    <pre className="whitespace-pre-wrap px-4 py-3 font-sans text-[14px] leading-relaxed text-body">{r.mailBody}</pre>
                  </div>
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
