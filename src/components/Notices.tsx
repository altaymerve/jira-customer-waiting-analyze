"use client";

import { Clock, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { Notice, NoticeTone } from "@/lib/notifications";
import { NotificationCenter, type NotificationItem } from "./ds/notification-center";

const ICON: Record<NoticeTone, LucideIcon> = { critical: Clock, warning: TriangleAlert, info: Info };
const KEY = "talep-akis-okunan-bildirimler";
/** Sunucu görüntüsü: her çağrıda AYNI dizi dönmeli, yoksa React sonsuz döngüye girer. */
const NONE: string[] = [];

/** Okundu bilgisi bu tarayıcıda tutulur (gerçek uygulamada sunucuya yazılır); depolama yoksa oturum boyunca bellekte kalır. */
let memory: string[] = [];
const listeners = new Set<() => void>();
let cache: { raw: string | null; ids: string[] } = { raw: null, ids: [] };

function readIds(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw !== cache.raw) cache = { raw, ids: raw ? (JSON.parse(raw) as string[]) : [] };
    return cache.ids;
  } catch {
    return memory;
  }
}
function writeIds(ids: string[]) {
  memory = ids;
  try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* depolama kapalı: bellekte kalır */ }
  listeners.forEach((l) => l());
}
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => { listeners.delete(cb); window.removeEventListener("storage", cb); };
};

/**
 * Sağ üstteki zil: uyarılar ve bildirimler. Liste sunucuda hesaplanır (`lib/notifications.ts`), burada yalnızca gösterilir.
 * Sunucu çiziminde herkes "okunmamış" sayılır; tarayıcı açılınca kayıtlı okundu bilgisi uygulanır.
 */
export function Notices({ notices }: { notices: Notice[] }) {
  const router = useRouter();
  const read = useSyncExternalStore(subscribe, readIds, () => NONE);

  const items: NotificationItem[] = useMemo(
    () => notices.map((n) => ({ id: n.id, title: n.title, body: n.body, at: n.at, read: read.includes(n.id), icon: ICON[n.tone] })),
    [notices, read],
  );
  const markRead = useCallback((ids: string[]) => writeIds([...new Set([...readIds(), ...ids])]), []);
  const open = useCallback(
    (item: NotificationItem) => {
      markRead([item.id]);
      const href = notices.find((n) => n.id === item.id)?.href;
      if (href) router.push(href);
    },
    [markRead, notices, router],
  );

  return <NotificationCenter items={items} onMarkRead={markRead} onOpen={open} />;
}
