/**
 * Atamaların ortak durumu ve kayıt defteri: saf fonksiyonlar (ekranlar `components/AtamaDeposu.tsx` üzerinden kullanır).
 *
 * "Atama" iki yerde yapılır: Otomatik Atama'da uygulanan atamalar (talep → kişi) ve Sprint Planı'nda kartın şerit/sütun
 * değiştirmesi (talep → { geliştirici, durum }). İkisi de aynı depoda durur; yapılan her işlem kayıt defterine bir satır
 * olarak yazılır (ne değişti, önceki hali). "Son atamayı geri al" son satırı geri çevirir, "Tüm atamaları sıfırla" her şeyi
 * başlangıçtaki örnek veriye döndürür. Hiçbir şey Jira'ya yazılmaz.
 */

/** Sprint Planı'nda bir kartın özgün yerinden farkı. Alan yoksa özgün değer geçerli. */
export interface SprintYama {
  lane?: string;
  column?: string;
}

export type Degisiklik =
  | { alan: "havuz"; anahtar: string; once?: string; sonra?: string }
  | { alan: "sprint"; anahtar: string; once?: SprintYama; sonra?: SprintYama };

/** Bir değişiklik isteği: `deger` yoksa kayıt silinir (özgün hale dönülür). */
export type Istek =
  | { alan: "havuz"; anahtar: string; deger?: string }
  | { alan: "sprint"; anahtar: string; deger?: SprintYama };

export interface Kayit {
  id: string;
  /** epoch ms */
  zaman: number;
  tur: "havuz" | "sprint";
  /** Okunur özet: "MDM-1262 → Cem D." */
  etiket: string;
  degisiklikler: Degisiklik[];
}

export interface AtamaDurumu {
  /** Otomatik Atama'da uygulanan atamalar: talep → kişi */
  havuz: Record<string, string>;
  /** Elle seçilmiş ama uygulanmamış kişiler (taslak; kayıt defterine girmez) */
  secimler: Record<string, string>;
  /** Sprint Planı'nda taşınan kartlar: talep → yama */
  sprint: Record<string, SprintYama>;
  /** Kayıt defteri, eskiden yeniye */
  kayit: Kayit[];
}

/** Kayıt defterinde tutulan en çok satır; fazlası en eskiden silinir. */
export const EN_COK_KAYIT = 100;
export const SURUM = 1;

export const bosDurum = (): AtamaDurumu => ({ havuz: {}, secimler: {}, sprint: {}, kayit: [] });

export const bosMu = (d: AtamaDurumu) =>
  d.kayit.length === 0 && Object.keys(d.havuz).length === 0 && Object.keys(d.secimler).length === 0 && Object.keys(d.sprint).length === 0;

/** Geri alınabilecek bir işlem var mı? (Ayarlar'daki düğmenin aktif/pasif durumu) */
export const geriAlinabilir = (d: AtamaDurumu) => d.kayit.length > 0;

/** Uygulanmış atama ve taşıma sayısı. */
export const atamaSayisi = (d: AtamaDurumu) => Object.keys(d.havuz).length + Object.keys(d.sprint).length;

const yamaEsit = (a?: SprintYama, b?: SprintYama) => a?.lane === b?.lane && a?.column === b?.column;
const degerEsit = (alan: "havuz" | "sprint", a: unknown, b: unknown) =>
  alan === "havuz" ? a === b : yamaEsit(a as SprintYama | undefined, b as SprintYama | undefined);

function yaz(d: AtamaDurumu, alan: "havuz" | "sprint", anahtar: string, deger: string | SprintYama | undefined): AtamaDurumu {
  const harita = { ...(d[alan] as Record<string, unknown>) };
  if (deger === undefined) delete harita[anahtar];
  else harita[anahtar] = deger;
  return { ...d, [alan]: harita } as AtamaDurumu;
}

/**
 * İstekleri uygular ve tek bir kayıt satırı yazar (toplu işlem = tek satır). Hiçbir şey değişmiyorsa durum aynen döner, kayıt yazılmaz.
 * Kimlik ve zaman çağıran verir (fonksiyon saf kalır).
 */
export function uygula(
  durum: AtamaDurumu, tur: Kayit["tur"], etiket: string, istekler: Istek[], id: string, zaman: number,
): { durum: AtamaDurumu; kayit: Kayit | null } {
  let d = durum;
  const degisiklikler: Degisiklik[] = [];
  for (const i of istekler) {
    const once = (d[i.alan] as Record<string, unknown>)[i.anahtar] as string | SprintYama | undefined;
    if (degerEsit(i.alan, once, i.deger)) continue;
    d = yaz(d, i.alan, i.anahtar, i.deger);
    degisiklikler.push({ alan: i.alan, anahtar: i.anahtar, once, sonra: i.deger } as Degisiklik);
  }
  if (degisiklikler.length === 0) return { durum, kayit: null };
  const kayit: Kayit = { id, zaman, tur, etiket, degisiklikler };
  return { durum: { ...d, kayit: [...d.kayit, kayit].slice(-EN_COK_KAYIT) }, kayit };
}

/**
 * Bir kayıt satırını geri çevirir. Her değişiklik için, değer hâlâ o satırın yazdığı değerse önceki hali geri konur; sonradan başka
 * bir işlemle değiştirilmişse dokunulmaz (sonraki işlem ezilmesin). Satır her durumda defterden çıkar. `atlanan` dokunulmayan sayısıdır.
 */
export function kayitGeriAl(durum: AtamaDurumu, id: string): { durum: AtamaDurumu; kayit: Kayit | null; atlanan: number } {
  const kayit = durum.kayit.find((k) => k.id === id);
  if (!kayit) return { durum, kayit: null, atlanan: 0 };
  let d: AtamaDurumu = { ...durum, kayit: durum.kayit.filter((k) => k.id !== id) };
  let atlanan = 0;
  // sondan başa: aynı anahtar bir satırda iki kez geçerse ilk önceki hal kazanır
  for (const c of [...kayit.degisiklikler].reverse()) {
    const simdi = (d[c.alan] as Record<string, unknown>)[c.anahtar];
    if (!degerEsit(c.alan, simdi, c.sonra)) { atlanan += 1; continue; }
    d = yaz(d, c.alan, c.anahtar, c.once);
  }
  return { durum: d, kayit, atlanan };
}

/** En son kaydı geri çevirir. Kayıt yoksa durum değişmez. */
export function sonuncuyuGeriAl(durum: AtamaDurumu) {
  const son = durum.kayit.at(-1);
  return son ? kayitGeriAl(durum, son.id) : { durum, kayit: null as Kayit | null, atlanan: 0 };
}

/** Elle seçilen kişi (taslak). `kisi` yoksa seçim kalkar. Kayıt defterine yazılmaz. */
export function secimYap(durum: AtamaDurumu, anahtar: string, kisi?: string): AtamaDurumu {
  const secimler = { ...durum.secimler };
  if (kisi === undefined || kisi === "") delete secimler[anahtar];
  else secimler[anahtar] = kisi;
  return { ...durum, secimler };
}

/** Taslak seçimleri temizler (kayıt defterine yazılmaz). */
export const secimleriTemizle = (durum: AtamaDurumu): AtamaDurumu => ({ ...durum, secimler: {} });

/** Her şey başlangıçtaki örnek veriye döner: atamalar, taşımalar, taslak seçimler ve kayıt defteri. */
export const sifirla = (): AtamaDurumu => bosDurum();

// ---- Tarayıcıda saklama: dayanıklı okuma ----

export function serilestir(d: AtamaDurumu): string {
  return JSON.stringify({ v: SURUM, ...d });
}

const duz = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const yamaMi = (x: unknown): x is SprintYama =>
  duz(x) && (x.lane === undefined || typeof x.lane === "string") && (x.column === undefined || typeof x.column === "string");

function degisiklikMi(x: unknown): x is Degisiklik {
  if (!duz(x) || typeof x.anahtar !== "string") return false;
  if (x.alan === "havuz") return (x.once === undefined || typeof x.once === "string") && (x.sonra === undefined || typeof x.sonra === "string");
  if (x.alan === "sprint") return (x.once === undefined || yamaMi(x.once)) && (x.sonra === undefined || yamaMi(x.sonra));
  return false;
}

function kayitMi(x: unknown): x is Kayit {
  return duz(x) && typeof x.id === "string" && typeof x.zaman === "number" && (x.tur === "havuz" || x.tur === "sprint")
    && typeof x.etiket === "string" && Array.isArray(x.degisiklikler) && x.degisiklikler.every(degisiklikMi);
}

/** Tarayıcıdan okunan metni durumu çevirir. Bozuk, eski sürüm ya da beklenmedik biçim: boş durum döner (sayfa çökmez). */
export function ayristir(ham: string | null | undefined): AtamaDurumu {
  if (!ham) return bosDurum();
  try {
    const x: unknown = JSON.parse(ham);
    if (!duz(x) || x.v !== SURUM) return bosDurum();
    const harita = <T,>(h: unknown, gecerli: (v: unknown) => v is T): Record<string, T> => {
      const out: Record<string, T> = {};
      if (duz(h)) for (const [k, v] of Object.entries(h)) if (gecerli(v)) out[k] = v;
      return out;
    };
    return {
      havuz: harita(x.havuz, (v): v is string => typeof v === "string"),
      secimler: harita(x.secimler, (v): v is string => typeof v === "string"),
      sprint: harita(x.sprint, yamaMi),
      kayit: Array.isArray(x.kayit) ? x.kayit.filter(kayitMi).slice(-EN_COK_KAYIT) : [],
    };
  } catch {
    return bosDurum();
  }
}
