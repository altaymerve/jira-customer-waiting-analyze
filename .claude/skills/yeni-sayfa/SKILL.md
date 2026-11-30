---
name: yeni-sayfa
description: Projeye yeni bir sayfa (route) ya da büyük bir özellik eklerken kullan. Sayfa iskeleti, menüye ve ⌘K aramasına bağlama, sözlük, test, belge ve doğrulama adımlarını sırayla verir; unutulan bir yer kalmasın.
---

# Yeni sayfa / özellik

Önce kullanıcıya **tek paragraf plan** sun (ne gösterecek, hangi veri, hangi kural). Onaydan sonra:

## 1. Mantık (varsa) `src/lib/` içinde, önce test

- Hesap saf fonksiyon olsun (`(veri, ayarlar) → sonuç`), tarih için `NOW_MS` (`generate.ts`) kullan, `Date.now()` değil.
- Önce `lib.test.ts`e davranışı yazan test, sonra kod. Sınır durumlar: boş liste, herkes dolu, eşitlik, ondalık hatası (`1e-9`).
- Kural yeniyse `docs/analiz.md`ye kural numarasıyla ekle (BR-xx).

## 2. Sayfa `src/app/<ad>/page.tsx`

```tsx
import { Accent, PageHead, Panel, Glossary } from "@/components/ui";
export const metadata = { title: "Sayfa Adı" }; // layout şablonu " · Talep Akış" ekler

export default function Page() {
  // veriyi burada hazırla (sunucu bileşeni); etkileşim gerekiyorsa istemci bileşenine ver
  return (<>
    <PageHead eyebrow="Bölüm" title={<>Sayfa <Accent>Başlığı</Accent></>} lede="Tek cümle." />
    <Glossary className="-mt-3 mb-4" items={["kapasite", "isGunu"]} />
    {/* StatTile şeridi → Panel'ler */}
  </>);
}
```

- Başlık Title Case, açıklama tek cümle; ayrıntı `<details>` içinde (skill `sade-turkce`).
- İstemci gerektiren parça (`"use client"`) ayrı dosyada `src/components/`; sayfa sunucuda kalsın.
- Dinamik route (`[key]`) ise `generateStaticParams` ve `export const instant = false` (`/talep/[key]` gibi).
- Bileşenler ve görünüm: skill `arayuz-dili`.

## 3. Bağlantılar (unutulanlar)

- [ ] Menü: `src/components/Shell.tsx` içindeki `LINKS` (etiket + `Icon` adı; yeni simge gerekirse `Icon.tsx`). ⌘K arama sayfaları bu listeden kendiliğinden alır, ayrıca eklemek gerekmez.
- [ ] Sözlük: sayfada geçen yeni terimler `src/lib/glossary.ts`e (düz Türkçe, 1-2 cümle).
- [ ] Başka sayfalardan giriş bağlantısı (ör. ilgili banner'da "Ayrıntı için Sprint Planı").
- [ ] `README.md` (özellik ve sayfa listesi) ve gerekirse `docs/analiz.md`.

## 4. Doğrulama

1. `npm run typecheck && npm run lint && npm test`
2. Sayfa 200 dönüyor mu, dev günlüğünde yeni hata var mı (`⨯`, `Error`).
3. Ekran: `node scripts/screenshot.mjs <ad> 1440 3000` ve `... 390 2600 acik mobil` (skill `gorsel-inceleme`).
4. Etkileşimli ise `scripts/dnd-test.mjs` desenini örnek alıp küçük bir tarayıcı testi yaz.

## 5. Bitirirken

Neyin **gözle doğrulandığını**, neyin doğrulanmadığını açıkça yaz. Commit/push yalnızca istenirse.
