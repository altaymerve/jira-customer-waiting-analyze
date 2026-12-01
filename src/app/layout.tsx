import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Manrope } from "next/font/google";
import { CommandPalette } from "@/components/CommandPalette";
import { MotionProvider } from "@/components/MotionProvider";
import { NavProgress } from "@/components/NavProgress";
import { Notices } from "@/components/Notices";
import { Toaster } from "@/components/ds/toast";
import { TooltipProvider } from "@/components/ds/tooltip";
import { Ayarlar, AyarlarDugmesi } from "@/components/Ayarlar";
import { Brand, MobileNav, SidebarNav } from "@/components/Shell";
import { currentStatus } from "@/lib/analytics";
import { analystOverview } from "@/lib/capacity";
import { ANALYST_DEFAULT_CAPACITY, analystFactors, analysts, developerHistory, developerLoads, developers, little } from "@/lib/data";
import { buildNotices, menuBadges } from "@/lib/notifications";
import { allReminders } from "@/lib/reminders";
import { planSprint, sprintCandidates } from "@/lib/sprint";
import { dataset } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { NOW_MS } from "@/lib/generate";
import type { PaletteTicket } from "@/lib/search";
import { STATUS_INFO } from "@/lib/statuses";
import "./globals.css";

// dev-starter tasarım sisteminin yazı tipi. latin-ext: ğ, ş, ı, İ, ö, ü, ç için gerekli.
const sans = Manrope({
  variable: "--font-sans-brand",
  subsets: ["latin", "latin-ext"],
});
const mono = IBM_Plex_Mono({
  variable: "--font-mono-brand",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500"],
});

const DESCRIPTION = "Jira taleplerinde bekleme süresi, atama önerisi, sprint panosu ve müşteri hatırlatmaları. Sahte (sentetik) veriyle çalışır.";

// Paylaşım önizlemesi (og:image, twitter:image) `opengraph-image.tsx` ve `twitter-image.tsx` dosyalarından eklenir.
// Yayına alınınca NEXT_PUBLIC_SITE_URL ayarlanmalı; yoksa önizleme görselinin adresi yerel adrese bakar.
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "Talep Akış Analizi", template: "%s · Talep Akış" },
  description: DESCRIPTION,
  applicationName: "Talep Akış",
  openGraph: {
    type: "website", locale: "tr_TR", siteName: "Talep Akış Analizi",
    title: "Talepler nerede bekliyor?", description: DESCRIPTION,
  },
  twitter: { card: "summary_large_image", title: "Talepler nerede bekliyor?", description: DESCRIPTION },
};

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#0c0c0d" }],
};

/** İlk çizimden önce tema/palet öznitelikleri uygulanır: yanıp sönme olmaz. */
const THEME_SCRIPT = `try{var d=document.documentElement,q=new URLSearchParams(location.search),t=q.get('theme')||localStorage.getItem('theme'),p=q.get('palette')||localStorage.getItem('palette');if(t==='dark'||t==='light')d.setAttribute('data-theme',t);if(p)d.setAttribute('data-palette',p)}catch(e){}`;

/** ⌘K arama paleti için talep özetleri (numara, özet, modül, müşteri, öncelik, durum). */
const PALETTE_ITEMS: PaletteTicket[] = dataset.tickets.map((t) => ({
  key: t.key, summary: t.summary, module: t.module, customer: t.customer, priority: t.priority,
  status: STATUS_INFO[currentStatus(t)].tr,
}));

/** Zil listesi ve menü rozetleri: veriden türetilir (hesap `lib/notifications.ts`'te). */
function noticeData() {
  const { tickets, nowMs } = dataset;
  const reminders = allReminders(tickets, nowMs).map((r) => ({ key: r.ticket.key, summary: r.ticket.summary, stage: r.stage, daysLeft: Math.max(0, Math.ceil(r.daysLeft)) }));
  const rows = analystOverview(tickets, analysts.map((a) => a.name), ANALYST_DEFAULT_CAPACITY, little.lambdaPerAnalyst, nowMs, analystFactors);
  const plan = planSprint(sprintCandidates(tickets), developers, developerHistory, developerLoads());
  const input = {
    reminders, nowMs,
    analysts: rows.map((r) => ({ name: r.name, load: r.load, capacity: ANALYST_DEFAULT_CAPACITY, waitDays: r.waitDays })),
    plan: { unplacedCount: plan.unplaced.length, unplacedEffort: plan.unplacedEffort, diff: plan.diff },
  };
  return { notices: buildNotices(input), badges: menuBadges(input) };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  const { notices, badges } = noticeData();
  return (
    <html lang="tr" data-theme="light" data-palette="signature" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-screen">
        <MotionProvider>
        <TooltipProvider>
        <NavProgress />
        <div className="app-glow" aria-hidden />
        <div className="relative z-10 mx-auto flex min-h-screen max-w-[1480px]">
          <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col gap-6 overflow-y-auto border-r border-line px-4 py-6 [scrollbar-width:thin] lg:flex">
            <div className="space-y-8">
              <div className="px-1">
                <Brand />
              </div>
              <SidebarNav badges={badges} />
            </div>
            <div className="mt-auto space-y-3">
              <Ayarlar />
              <div className="panel-sunken px-3.5 py-3 text-[12.5px] leading-snug text-muted">
                <span className="mb-1 block font-medium text-body">Sahte Veri</span>
                Kayıtlar örnek veridir; aracın nasıl çalıştığını gösterir, gerçek bir bulgu değildir. Veri tarihi: {fmtDate(NOW_MS)} 2026.
              </div>
            </div>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-20 border-b border-line bg-page/80 px-4 backdrop-blur-md sm:px-8 lg:px-12">
              <div className="flex h-16 items-center justify-between gap-4">
                <div className="lg:hidden">
                  <Brand />
                </div>
                <div className="hidden items-center gap-2 text-[13px] text-muted lg:flex">
                  <span className="size-1.5 rounded-full bg-primary" aria-hidden />
                  MDM · Jira Talep Analizi · Sentetik Veri
                </div>
                <div className="flex items-center gap-2">
                  <CommandPalette items={PALETTE_ITEMS} />
                  <Notices notices={notices} />
                  <AyarlarDugmesi />
                </div>
              </div>
              <MobileNav badges={badges} />
            </header>
            <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pb-24 pt-10 sm:px-8 lg:px-12">{children}</main>
          </div>
        </div>
        <Toaster />
        </TooltipProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
