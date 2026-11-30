---
name: arayuz-dili
description: Bu projeye yeni bir ekran, kart, ölçer, grafik, seçim kutusu, düğme ya da bileşen eklerken veya var olanı değiştirirken kullan. Görsel dili (kuyu + yükseltilmiş kart), token'ları, hazır bileşenleri (ui.tsx, ds/) ve erişilebilirlik kurallarını verir; yeni şeylerin mevcut ekranlarla tutarlı görünmesini sağlar.
---

# Arayüz dili

Amaç: eklenen her şey, var olan ekranlardan biriyle yan yana konunca **aynı üründen** görünsün.

## Önce var olanı kullan

1. `src/components/ui.tsx`: `PageHead`, `Panel`, `StatTile`, `MiniStat`, `StatusTag`, `Badge`, `BannerAlert`, `EmptyState`, `FilterChip`, `TickMeter`, `BarList`, `Segmented`, `Ring`, `Avatar`, `Glossary`, `Skeleton`.
2. `src/components/ds/` (dev-starter): `SelectField` (her seçim kutusu), `Meter`/`SegmentedMeter`, `Progress`, `AvatarGroup`, `AreaChart`, `LineChart`, `KanbanBoard`, `Button` (kişi simgesi için `ui.tsx`teki `Avatar` kullanılır, `ds/avatar` yalnızca fotoğraflı durumlar için).
3. Simgeler `lucide-react`: `Icon` bileşeni (`Icon.tsx`) ad -> lucide eşlemesidir; yeni simge o listeye eklenir, sayfada doğrudan lucide de kullanılabilir.
4. Hiçbiri uymuyorsa yeni bileşen yaz, **`ui.tsx`ye ekle**; sayfaya özel bir kopya bırakma.

## Yüzey kuralı (en önemli)

```
gri kuyu          rounded-xl bg-surface p-2
  beyaz kart      rounded-lg bg-overlay shadow-raised p-2.5
```

- Derinlik gölgeyle değil **ton farkıyla**: kuyu → kart. İç içe kart yok.
- Kartın **tek kenarına renkli şerit koyma**. Ton gerekiyorsa yazılı rozet (`Badge`, `StatusTag`).
- Gradyan yalnızca: başlık vurgusu, ana buton, logo.

## Token'lar (hex yazma)

`bg-page | surface | raised | sunken | overlay`, `text-strong | body | muted`, `border-line | line-strong`, `primary | primary-ink | primary-wash`, durum: `success | warning | danger` (+ `-wash`), `shadow-raised | shadow-modal`, yazı: `text-micro` (11px), `text-small` (12px). Grafik serileri: `chart-1..6`, iz: `chart-track`. Yeni token gerekirse `globals.css`te iki temada ve `@theme inline` içinde tanımla. Palet değişince `primary` değişir; sabit mavi yazma.

## Renk tek başına anlam taşımaz

Bekleme sahibi: Destek ● , Müşteri ▲, Satış ◆, Ekip ■ (renk + şekil). Durum, öncelik, uyarı hep yazıyla birlikte. Kırmızı = kapasite aşımı ya da kritik; yalnızca renkle bildirme.

## Yerleşim

- Hiçbir genişlikte kesilen veri ve yatay kaydırma olmasın: `min-w-0`, sar ya da `line-clamp-N` + `title`.
- Duyarlı ızgara: `grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5`. Sağ-sol dengesi: iki sütunlu ekranda iki tarafın yüksekliği yakın bitsin (kısa tarafa içerik taşı).
- Aynı satırdaki kartlar hizalı: `grid-rows-subgrid` ya da eşit başlık yüksekliği.
- Dokunmatik: `pointer-coarse:min-h-11` (44 px). Fare için küçük: `pointer-fine:`.
- Boş durum **mutlaka** `EmptyState` ile; boş sütun/liste çıplak kalmasın.

## Etkileşim ve hareket

- Seçim: `SelectField` (kompakt satırda `compact`). Yerel `<select>` yok.
- Sürükle-bırak: `SprintBoard` deseni (kalkarken soluklaşma, hedefte `ring-primary`, bırakınca `.card-drop`). **Her sürüklemenin klavye/telefon karşılığı olmalı** (Yönet menüsü) ve canlı bölgede (`role="status"`) duyurulmalı.
- Süre/eğri: `--ease-brand`; giriş animasyonu `page-enter`, geçiş çubuğu `NavProgress`. Yeni animasyon `prefers-reduced-motion` altında kapanır (genel kural `globals.css` sonunda).
- Odak halkası ve klavye kullanımı bozulmasın; simge düğmelerine `aria-label`.

## Bitirmeden

`npm run typecheck && npm run lint && npm test`, sonra **ekranı aç** (skill `gorsel-inceleme`): açık + koyu tema, 1440 ve 390 px.
