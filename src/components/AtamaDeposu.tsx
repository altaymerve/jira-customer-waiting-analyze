"use client";

import { useSyncExternalStore } from "react";
import {
  ayristir, bosDurum, kayitGeriAl, secimYap as secimYapSaf, secimleriTemizle as secimleriTemizleSaf, serilestir, sifirla as sifirlaSaf,
  sonuncuyuGeriAl as sonuncuyuGeriAlSaf, uygula as uygulaSaf, type AtamaDurumu, type Istek, type Kayit,
} from "@/lib/atamaGecmisi";

/**
 * Atamaların ortak deposu: Otomatik Atama, Sprint Planı ve Ayarlar aynı durumu okur ve yazar. Sayfalar arası geçişte kaybolmaz
 * (modül düzeyinde durur) ve tarayıcıda saklanır, yenileyince de kalır. Mantık `lib/atamaGecmisi.ts`'tedir (saf ve testli);
 * burası yalnızca React'e ve localStorage'a bağlar. Hiçbir şey Jira'ya yazılmaz.
 */

const ANAHTAR = "talep-akis-atamalar-v1";
/** Sunucu çiziminde herkes "atama yok" görür; sabit nesne (her çağrıda AYNI olmalı, yoksa React sonsuz döngüye girer). */
const BOS = bosDurum();

let durum: AtamaDurumu = BOS;
let yuklendi = false;
const dinleyiciler = new Set<() => void>();

function duyur() {
  dinleyiciler.forEach((l) => l());
}

/** Tarayıcıdan ilk okuma (yalnızca istemcide, bir kez). Depolama kapalıysa durum bellekte kalır. */
function yukle() {
  if (yuklendi || typeof window === "undefined") return;
  yuklendi = true;
  try {
    durum = ayristir(localStorage.getItem(ANAHTAR));
  } catch {
    durum = BOS;
  }
}

function yaz(yeni: AtamaDurumu) {
  durum = yeni;
  try {
    localStorage.setItem(ANAHTAR, serilestir(yeni));
  } catch {
    /* depolama kapalı ya da dolu: durum bu oturumda bellekte kalır */
  }
  duyur();
}

function abone(cb: () => void) {
  yukle();
  dinleyiciler.add(cb);
  // Başka bir sekmede yapılan değişiklik bu sekmeye de yansır
  const diger = (e: StorageEvent) => {
    if (e.key !== ANAHTAR) return;
    durum = ayristir(e.newValue);
    duyur();
  };
  window.addEventListener("storage", diger);
  return () => {
    dinleyiciler.delete(cb);
    window.removeEventListener("storage", diger);
  };
}

const anlik = () => {
  yukle();
  return durum;
};

let sayac = 0;
const yeniKimlik = () => `${Date.now().toString(36)}-${(sayac += 1).toString(36)}`;

/** Eylemler: her biri en güncel durumdan çalışır (art arda çağrılınca eski durumu ezmez). */
export const atamaEylemleri = {
  /** Bir ya da birkaç değişikliği TEK kayıt satırı olarak uygular. Kayıt kimliğini döner; hiçbir şey değişmediyse null. */
  uygula(tur: Kayit["tur"], etiket: string, istekler: Istek[]): string | null {
    const r = uygulaSaf(durum, tur, etiket, istekler, yeniKimlik(), Date.now());
    if (r.kayit) yaz(r.durum);
    return r.kayit?.id ?? null;
  },
  /** En son kaydı geri çevirir; geri alınan kaydı döner (yoksa null). */
  sonuncuyuGeriAl(): Kayit | null {
    const r = sonuncuyuGeriAlSaf(durum);
    if (r.kayit) yaz(r.durum);
    return r.kayit;
  },
  /** Belirli bir kaydı geri çevirir (toast'taki Geri Al). Sonradan ezilmiş değerlere dokunmaz. */
  kayitGeriAl(id: string): Kayit | null {
    const r = kayitGeriAl(durum, id);
    if (r.kayit) yaz(r.durum);
    return r.kayit;
  },
  /** Elle seçilen kişi (taslak, kayıt defterine girmez). */
  secimYap(anahtar: string, kisi?: string) {
    yaz(secimYapSaf(durum, anahtar, kisi));
  },
  secimleriTemizle() {
    yaz(secimleriTemizleSaf(durum));
  },
  /** Her şeyi başlangıçtaki örnek veriye döndürür. */
  sifirla() {
    yaz(sifirlaSaf());
  },
};

/** Atamaların güncel durumu; değişince bileşen yeniden çizilir. */
export function useAtamalar(): AtamaDurumu {
  return useSyncExternalStore(abone, anlik, () => BOS);
}
