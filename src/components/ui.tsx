import type { ComponentProps, CSSProperties, ReactNode } from "react";
import type { Group } from "@/lib/statuses";
import { GLOSSARY, type GlossaryKey } from "@/lib/glossary";
import { Icon, type IconName } from "./Icon";

export const groupColor: Record<Group, string> = {
  Destek: "var(--s-blue)",
  Müşteri: "var(--s-orange)",
  Satış: "var(--s-aqua)",
  Ekip: "var(--s-gray)",
};

/**
 * Durum işareti: bekleme sahibi renkle BİR DE biçimle anlatılır (renk tek başına anlam taşımaz).
 * Destek ● daire, Müşteri ▲ üçgen, Satış ◆ baklava, Ekip ■ kare.
 */
export function GroupMark({ group, size = 10, className = "" }: { group: Group; size?: number; className?: string }) {
  const fill = groupColor[group];
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" aria-hidden className={`inline-block shrink-0 ${className}`}>
      {group === "Destek" && <circle cx="5" cy="5" r="4.6" fill={fill} />}
      {group === "Müşteri" && <polygon points="5,0.6 9.7,9.4 0.3,9.4" fill={fill} />}
      {group === "Satış" && <polygon points="5,0.1 9.9,5 5,9.9 0.1,5" fill={fill} />}
      {group === "Ekip" && <rect x="0.9" y="0.9" width="8.2" height="8.2" rx="1.6" fill={fill} />}
    </svg>
  );
}

const delay = (i: number): CSSProperties => ({ ["--i" as string]: i });

export function PageHead({
  eyebrow, title, lede,
}: { eyebrow?: string; title: ReactNode; lede: ReactNode }) {
  return (
    <header className="rise mb-6 max-w-[68ch]">
      {eyebrow && (
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary-wash px-2.5 py-0.5 text-[12px] font-medium text-primary-ink">
          <span aria-hidden className="size-1.5 rounded-full bg-primary" />
          {eyebrow}
        </div>
      )}
      <h1 className="text-[clamp(1.6rem,2.7vw,2.2rem)] font-semibold leading-[1.1] tracking-[-0.03em]">{title}</h1>
      <p className="mt-2.5 text-[14.5px] leading-snug text-body">{lede}</p>
    </header>
  );
}

/** Başlıkta tek bir kısa kelimeye gradyan vurgusu. */
export const Accent = ({ children }: { children: ReactNode }) => <span className="text-display">{children}</span>;

export function Panel({
  title, note, aside, children, className = "", i = 0, padded = true,
}: {
  title?: string; note?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string; i?: number; padded?: boolean;
}) {
  return (
    <section className={`panel rise ${padded ? "p-4 sm:p-5" : ""} ${className}`} style={delay(i)}>
      {(title || aside) && (
        <div className={`mb-3.5 flex items-start justify-between gap-4 ${padded ? "" : "px-4 pt-4 sm:px-5 sm:pt-5"}`}>
          <div className="min-w-0">
            {title && <h2 className="text-[15.5px] font-semibold tracking-tight">{title}</h2>}
            {note && <p className="mt-0.5 max-w-[64ch] text-[12.5px] leading-snug text-muted">{note}</p>}
          </div>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export function Legend({ items }: { items: { label: string; color: string; group?: Group }[] }) {
  return (
    <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-body">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-1.5">
          {it.group ? (
            <GroupMark group={it.group} />
          ) : (
            <span aria-hidden className="inline-block size-2.5 rounded-full" style={{ background: it.color }} />
          )}
          {it.label}
        </li>
      ))}
    </ul>
  );
}

export const GROUP_LEGEND: { label: string; color: string; group: Group }[] = [
  { label: "Destek (NAR Sistem)", color: groupColor.Destek, group: "Destek" },
  { label: "Müşteri", color: groupColor.Müşteri, group: "Müşteri" },
  { label: "Satış", color: groupColor.Satış, group: "Satış" },
  { label: "Ekip içi çalışma / sıra", color: groupColor.Ekip, group: "Ekip" },
];

export interface BarRow {
  label: string;
  hint?: string;
  value: number;
  text: string;
  color: string;
  /** Verilirse etiketin önünde grup işareti (biçim) gösterilir */
  group?: Group;
}

/** Yatay çubuk listesi: etiket solda, değer çubuğun yanında. Tek eksen. */
export function BarList({ rows, max }: { rows: BarRow[]; max?: number }) {
  const top = max ?? Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-3.5">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${r.text}`} className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1.5">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            {r.group && <GroupMark group={r.group} className="self-center" />}
            <span className="text-[14px] text-strong">{r.label}</span>
            {r.hint && <span className="whitespace-nowrap text-[12px] text-muted">{r.hint}</span>}
          </div>
          <div className="text-right text-[13.5px] font-medium text-strong">{r.text}</div>
          <div className="col-span-2 h-2 rounded-full bg-sunken">
            <div
              className="h-full rounded-full"
              style={{ width: `${Math.max(1.5, (r.value / top) * 100)}%`, background: r.color }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

type Tone = "neutral" | "primary" | "ok" | "warn" | "serious" | "critical";
const TONE: Record<Tone, { c: string; i: string }> = {
  neutral: { c: "var(--text-body)", i: "" },
  primary: { c: "var(--primary-ink)", i: "" },
  ok: { c: "var(--st-ok)", i: "●" },
  warn: { c: "var(--st-warn)", i: "▲" },
  serious: { c: "var(--st-serious)", i: "▲" },
  critical: { c: "var(--st-critical)", i: "■" },
};

/** Rozet: renk tek başına anlam taşımaz, durum tonlarında ikon da var. */
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  const t = TONE[tone];
  return (
    <span
      className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-small font-medium"
      style={{ color: t.c, background: `color-mix(in srgb, ${t.c} 11%, transparent)` }}
    >
      {t.i && <span aria-hidden className="text-[8px] leading-none">{t.i}</span>}
      {children}
    </span>
  );
}

export const Risk = Badge;

export function Mono({ children }: { children: ReactNode }) {
  return <span className="font-mono text-[12.5px] text-body">{children}</span>;
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name.split(/[\s.]+/).filter(Boolean).slice(0, 2).map((s) => s[0]).join("");
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-primary-wash font-semibold text-primary-ink"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials}
    </span>
  );
}

/** Halka gösterge: 0–1 ilerleme, ortada serbest içerik. */
export function Ring({
  value, size = 56, stroke = 5, color = "var(--primary)", children,
}: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} style={{ stroke: "var(--surface-raised)" }} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, Math.max(0, value)))}
          style={{ stroke: color, transition: "stroke-dashoffset .8s var(--ease-brand)" }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-center">{children}</span>
    </span>
  );
}

export function Sparkline({ values, color = "var(--primary)" }: { values: (number | null)[]; color?: string }) {
  const pts = values.map((v, i) => ({ v, i })).filter((p): p is { v: number; i: number } => p.v !== null);
  if (pts.length < 2) return null;
  const W = 96, H = 32, P = 3;
  const max = Math.max(...pts.map((p) => p.v));
  const min = Math.min(...pts.map((p) => p.v));
  const x = (i: number) => P + (i * (W - 2 * P)) / (values.length - 1);
  const y = (v: number) => H - P - ((v - min) / (max - min || 1)) * (H - 2 * P);
  const d = pts.map((p, k) => `${k ? "L" : "M"}${x(p.i)},${y(p.v)}`).join(" ");
  const last = pts[pts.length - 1];
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden className="shrink-0">
      <path d={d} fill="none" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" style={{ stroke: color }} />
      <circle cx={x(last.i)} cy={y(last.v)} r={3} style={{ fill: color }} />
    </svg>
  );
}

export function StatTile({
  label, value, delta, tone = "neutral", foot, spark, sparkColor, i = 0,
}: {
  label: string; value: ReactNode; delta?: string; tone?: Tone; foot?: ReactNode;
  spark?: (number | null)[]; sparkColor?: string; i?: number;
}) {
  return (
    // row-span-3 + subgrid: aynı satırdaki kartların etiket, değer ve alt not satırları birbirine hizalanır
    // (metin uzunluğu farkı değeri kaydırmaz). Üst öğe bir grid değilse sıradan dikey akışa döner.
    <div className="panel rise row-span-3 grid grid-rows-subgrid gap-y-2.5 p-4" style={delay(i)}>
      <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
        <span className="text-[12.5px] font-medium text-body">{label}</span>
        {delta && <Badge tone={tone}>{delta}</Badge>}
      </div>
      <div className="flex items-end justify-between gap-3">
        <span className="whitespace-nowrap text-[30px] font-semibold leading-none tracking-[-0.03em] text-strong">
          {typeof value === "string" && value.includes(" ") ? (
            <>
              {value.slice(0, value.lastIndexOf(" "))}
              <span className="ml-1 text-[14px] font-medium tracking-normal text-muted">{value.slice(value.lastIndexOf(" ") + 1)}</span>
            </>
          ) : (
            value
          )}
        </span>
        {spark && <Sparkline values={spark} color={sparkColor} />}
      </div>
      <div className="text-[12px] leading-snug text-muted">{foot}</div>
    </div>
  );
}

/**
 * Kutucuklu ölçer (dev-starter meter, ticks): her kutucuk 1 birimdir (1 adam/gün ya da 1 iş).
 * Koyu parça mevcut yük, renkli parça bu taslakla eklenenler. Kapasiteyi aşan kutucuklar kritik renkle çıkar,
 * böylece "kaç birim fazla" tek bakışta sayılır. 40'tan fazla kutucuk çizilmez (okunmaz hale gelir).
 */
export function TickMeter({
  capacity, base, added = 0, label, valueText,
}: { capacity: number; base: number; added?: number; label: string; valueText?: string }) {
  const total = base + added;
  const cells = Math.min(40, Math.max(Math.ceil(capacity), Math.ceil(total), 1));
  const part = (x: number, k: number) => Math.max(0, Math.min(1, x - k));
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.max(capacity, 0)}
      aria-valuenow={Math.min(total, Math.max(capacity, total))}
      aria-valuetext={valueText}
      className="flex h-2.5 gap-[2px]"
    >
      {Array.from({ length: cells }, (_, k) => {
        const beyond = k >= capacity - 1e-9; // kapasitenin dışındaki kutucuk
        return (
          <span key={k} className="relative flex-1 overflow-hidden rounded-[2px] bg-sunken">
            <span
              className="absolute inset-y-0 left-0"
              style={{ width: `${part(total, k) * 100}%`, background: beyond ? "var(--st-critical)" : "var(--primary)" }}
            />
            <span className="absolute inset-y-0 left-0" style={{ width: `${part(base, k) * 100}%`, background: beyond ? "var(--st-critical)" : "var(--text-body)" }} />
          </span>
        );
      })}
    </div>
  );
}

/** Jira tarzı durum adı: BÜYÜK HARF. CSS uppercase kullanılmaz (lang="tr" iken "in" → "İN" olur); harf büyütme burada, en-US ile yapılır. */
export const jiraCase = (s: string) => s.toLocaleUpperCase("en-US");

/**
 * Durum etiketi (pano sütun başlığı ve yolculuk adımı için ortak görsel dil): renkli zemin, büyük harfli Jira durum adı,
 * altında Türkçe karşılığı, sağda isteğe bağlı sayaç.
 */
export function StatusTag({
  label, sub, color, count,
}: { label: string; sub?: string; color: string; count?: number }) {
  return (
    <div
      className="flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5"
      style={{ background: `color-mix(in srgb, ${color} 13%, transparent)` }}
    >
      <span className="min-w-0">
        <span title={label} className="block truncate text-[10.5px] font-semibold leading-tight tracking-[0.07em] text-strong">{label}</span>
        {sub && <span title={sub} className="block truncate text-[11px] leading-tight text-muted">{sub}</span>}
      </span>
      {count !== undefined && (
        <span className="rounded-full bg-page/70 px-1.5 py-px text-[11px] font-semibold tabular-nums text-body">{count}</span>
      )}
    </div>
  );
}

/**
 * Küçük gösterge: etiket, büyük değer, kısa alt not ve isteğe bağlı durum rozeti. Pano üstündeki özet şeridi için;
 * StatTile'dan daha alçaktır. Renk yalnızca rozette ve metinde (renk tek başına anlam taşımaz).
 */
export function MiniStat({
  label, value, sub, badge, i = 0,
}: { label: string; value: ReactNode; sub?: ReactNode; badge?: ReactNode; i?: number }) {
  return (
    <div className="panel rise flex flex-col justify-between gap-1 px-4 py-3" style={delay(i)}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-[12px] font-medium text-body">{label}</span>
        {badge}
      </div>
      <span className="text-[24px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-strong">{value}</span>
      <span className="min-h-[1.1em] text-[11.5px] leading-snug text-muted">{sub}</span>
    </div>
  );
}

/** Yığılmış pay çubuğu (tek eksen): segmentler arası 2px boşluk. */
export function ShareBar({ parts }: { parts: { label: string; share: number; color: string; detail?: string; group?: Group }[] }) {
  return (
    <div>
      <div className="flex h-4 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={parts.map((p) => `${p.label} ${Math.round(p.share * 100)}%`).join(", ")}>
        {parts.map((p) => (
          <div key={p.label} title={`${p.label}: %${Math.round(p.share * 100)}`} style={{ width: `${p.share * 100}%`, background: p.color }} />
        ))}
      </div>
      {/* Açıklamalar çubuğun kendi parçasının TAM altında: sütun genişlikleri çubuktaki payla aynı orantıda (en dar sütun
          okunur kalsın diye en az 6,5 rem). Telefonda alt alta dizilir. Üstteki ince çizgi parçanın rengini taşır. */}
      <ul
        className="mt-2.5 grid grid-cols-1 gap-3 sm:gap-[2px] sm:[grid-template-columns:var(--cols)]"
        style={{ ["--cols" as string]: parts.map((p) => `minmax(6.5rem,${Math.max(p.share, 0.001) * 100}fr)`).join(" ") } as CSSProperties}
      >
        {parts.map((p) => (
          <li key={p.label} className="flex min-w-0 items-start gap-2 sm:border-t-2 sm:pr-2 sm:pt-2.5" style={{ borderColor: p.color }}>
            {p.group ? (
              <GroupMark group={p.group} size={11} className="mt-1.5" />
            ) : (
              <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
            )}
            <span>
              <span className="block text-[26px] font-semibold leading-none tracking-[-0.02em] text-strong tabular-nums">
                %{Math.round(p.share * 100)}
              </span>
              <span className="mt-1 block text-[13px] text-body">{p.label}</span>
              {p.detail && <span className="block text-[12px] text-muted">{p.detail}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Segmented<T extends string>({
  options, value, onChange, label,
}: { options: readonly T[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-md bg-sunken p-1">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={value === o}
          onClick={() => onChange(o)}
          className={`t-brand min-h-9 flex-1 rounded-[9px] px-2 text-[13px] pointer-coarse:min-h-11 ${
            value === o ? "bg-overlay font-medium text-strong shadow-[0_1px_2px_rgb(0_0_0/0.12)]" : "text-body hover:text-strong"
          }`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

type AlertTone = "info" | "ok" | "warn" | "critical";
const ALERT: Record<AlertTone, { c: string; icon: IconName }> = {
  info: { c: "var(--primary-ink)", icon: "clock" },
  ok: { c: "var(--st-ok)", icon: "check" },
  warn: { c: "var(--st-warn)", icon: "alert" },
  critical: { c: "var(--st-critical)", icon: "alert" },
};

/**
 * Uyarı satırı (dev-starter banner-alert): ton rengi + ikon + başlık. Renk tek başına anlam taşımaz;
 * kritik ton `role="alert"`, diğerleri `role="status"` ile okunur.
 */
export function BannerAlert({
  tone = "info", title, children, className = "", i,
}: { tone?: AlertTone; title?: string; children?: ReactNode; className?: string; i?: number }) {
  const t = ALERT[tone];
  return (
    <div
      role={tone === "critical" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-lg border px-4 py-3.5 ${i !== undefined ? "rise" : ""} ${className}`}
      style={{
        color: "var(--text-body)",
        borderColor: `color-mix(in srgb, ${t.c} 28%, transparent)`,
        background: `color-mix(in srgb, ${t.c} 8%, transparent)`,
        ...(i !== undefined ? delay(i) : {}),
      }}
    >
      <span style={{ color: t.c }} className="mt-0.5 shrink-0">
        <Icon name={t.icon} size={18} />
      </span>
      <div className="min-w-0 text-[14px] leading-snug">
        {title && <div className="font-semibold" style={{ color: t.c }}>{title}</div>}
        {children && <div className={title ? "mt-1" : ""}>{children}</div>}
      </div>
    </div>
  );
}

/**
 * Boş durum ("board" dili, dev-starter empty-state): gri kuyu, üstünde beyaz bir karoda ikon; kesikli çizgi yok
 * (kesik kenar "buraya bırak" der, boş liste bir bırakma alanı değildir). Başlık ne olduğunu, alt cümle sonraki adımı söyler.
 */
export function EmptyState({
  title, children, icon, className = "",
}: { title: string; children?: ReactNode; icon?: IconName; className?: string }) {
  return (
    <div className={`flex flex-col items-center rounded-xl bg-surface px-6 py-8 text-center ${className}`}>
      {icon && (
        <div aria-hidden className="mb-3 grid size-11 place-items-center rounded-lg bg-overlay text-strong shadow-raised">
          <Icon name={icon} size={18} />
        </div>
      )}
      <p className="text-[15px] font-semibold tracking-tight text-strong">{title}</p>
      {children && <div className="mt-1.5 max-w-sm text-[13px] leading-snug text-muted">{children}</div>}
    </div>
  );
}

/**
 * Filtre çipi (dev-starter chip → FilterChip): aç/kapa bir buton (aria-pressed). Seçiliyken zemin primary-wash ve solda ✓
 * belirir (renk tek işaret değil); seçili değilken beyaz, yükseltilmiş çip. Dokunmatikte 44, farede 32 piksel.
 */
export function FilterChip({
  selected, count, className = "", children, ...props
}: Omit<ComponentProps<"button">, "aria-pressed"> & { selected: boolean; count?: number }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`inline-flex min-h-11 shrink-0 cursor-pointer select-none items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[13px] font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 pointer-fine:min-h-8 ${
        selected
          ? "border-transparent bg-primary-wash text-primary-ink"
          : "border-line bg-overlay text-body shadow-raised hover:border-line-strong hover:text-strong"
      } ${className}`}
      {...props}
    >
      {selected && <Icon name="check" size={14} className="-ml-0.5 shrink-0" />}
      {children}
      {typeof count === "number" && (
        <span className={`text-small tabular-nums ${selected ? "text-primary-ink" : "text-muted"}`}>{count}</span>
      )}
    </button>
  );
}

/**
 * "Bu sayfadaki terimler": sayfada geçen terimlerin sade Türkçe tanımı, varsayılan kapalı bir kutuda.
 * Tanımlar tek kaynaktan (glossary.ts) gelir, her sayfada aynıdır.
 */
export function Glossary({
  items, title = "Bu sayfadaki terimler", className = "mt-5",
}: { items: GlossaryKey[]; title?: string; className?: string }) {
  return (
    <details className={`panel px-5 py-1.5 sm:px-6 ${className}`}>
      <summary className="flex min-h-11 items-center justify-between gap-3 text-[14px] font-medium text-strong">
        <span>{title}</span>
        <Icon name="chevron" size={16} className="chev t-brand text-muted" />
      </summary>
      <dl className="grid gap-x-10 gap-y-4 pb-4 pt-2 md:grid-cols-2">
        {items.map((k) => (
          <div key={k}>
            <dt className="text-[13.5px] font-semibold text-strong">{GLOSSARY[k].term}</dt>
            <dd className="mt-0.5 text-[13px] leading-snug text-body">{GLOSSARY[k].meaning}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/** İskelet yükleyici: içerik gelene kadar yerini tutar. Hareket azaltma tercihinde durur. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`skeleton block rounded-md ${className}`} />;
}
