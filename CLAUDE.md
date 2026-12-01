@AGENTS.md

# Talep Akış: MDM Jira analiz paneli

Sahte (sentetik) Jira verisiyle çalışan Türkçe bir analiz ve atama aracı: bekleme süreleri, analist atama önerisi, otomatik atama havuzu, yük dağıtma, sprint panosu (sürükle-bırak), müşteri hatırlatmaları. Next.js 16 (App Router, Cache Components) + React 19 + Tailwind 4 + Vitest. İş kuralları ve gerekçeler: `docs/analiz.md`, kullanım ve sınırlar: `README.md`.

## Komutlar

| Ne | Komut |
|---|---|
| Geliştirme sunucusu | `npm run dev` (zaten açıksa tekrar başlatma) |
| Test / tür / lint | `npm test` · `npm run typecheck` · `npm run lint` (üçü de temiz olmadan iş bitmiş sayılmaz) |
| Ekran görüntüsü | `node scripts/screenshot.mjs sprint 1440 3000 koyu` (bkz. skill: `gorsel-inceleme`) |
| Etkileşim testleri | `node scripts/dnd-test.mjs` (sürükle-bırak), `node scripts/panel-test.mjs` (yan panel, toast, pencereler), `node scripts/ayarlar-test.mjs` (Ayarlar, renk/tema kalıcılığı), `node scripts/atama-geri-al-test.mjs` (ortak atama deposu, geri alma, sıfırlama) |
| Tıklayınca açılanı görmek | `node scripts/shot-click.mjs havuz "Neden Bu Kişi?"` |
| Tarayıcı konsol hataları | `node scripts/console-errors.mjs ana sprint ekip` (Next'in "Issue" göstergesinin nedeni) |

## Yapı

- `src/lib/`: saf mantık ve veri (`assign`, `calendar`, `explain`, `capacity`, `autoassign`, `rebalance`, `sprint`, `notifications`, `boardWarnings`, `durations`, `teamView`, ...). **Mantık burada ve testli** (`lib.test.ts`); sayfalar yalnızca gösterir.
- `src/app/<sayfa>/page.tsx`: sunucu bileşeni; veriyi hazırlar, istemci bileşenine verir. `metadata = { title: "Sayfa Adı" }` şablonla "Sayfa Adı · Talep Akış" olur.
- `src/components/ui.tsx`: projenin ortak arayüz parçaları (PageHead, Panel, StatTile, MiniStat, StatusTag, Badge, BannerAlert, EmptyState, FilterChip, TickMeter, BarList, Glossary...). **Yeni parçadan önce burada var mı bak.**
- `src/components/ds/`: dev-starter (MIT) bileşenleri: `Select`/`SelectField`, `Meter`, `Progress`, `AvatarGroup`, `KanbanBoard`, `AreaChart`/`LineChart`, `Button`. Sprint panosu sürükle-bırakı kendi kart tasarımımızla `SprintBoard.tsx`te; `KanbanBoard` şeritsiz tek pano içindir. Bildirim: `THIRD_PARTY_NOTICES.md`.
- `src/app/globals.css`: tüm token'lar (iki katman: sistem + palet) ve animasyonlar.
- **Projenin öne çıkan tarafı: otomatik atama ve uyum.** Uyum = %70 geçmiş benzer işler + %30 teknik beceri (`assign.ts`, `skillFit`); müsaitlik = yük / kapasite, kapasite takvime göre düşer (`calendar.ts`, 10 iş günü penceresi); her atamanın gerekçesi `explain.ts` (`whyPerson`) ile üretilir ve `Why.tsx`te (`WhyPersonView`, `AvailabilityStrip`, `TeamCalendar`) gösterilir. Atama, uyum, müsaitlik ya da kapasiteye dokunan her değişiklik: önce `lib`de testle, gerekçe metnini de güncelle, `docs/analiz.md` BR-11 ve BR-12'yi yaz. Beceri ve takvim verisi sahtedir (`generate.ts` `PEOPLE`).
- Logo üç yerde aynı geometridir: `src/components/Icon.tsx` (`BrandMark`), `src/app/icon.svg`, `src/lib/brand-art.tsx`. Birini değiştirirsen üçünü de değiştir, `favicon.ico`yu `icon.svg`den yeniden üret.

## Kurallar (ihlal etme)

1. **Başlık, alt başlık, düğme ve boş durum başlığı Title Case** ("Filtreleri Temizle", "Bu Filtreye Uyan İş Yok"); açıklama ve uyarı gövdesi cümle düzeninde. Ayrıntı: skill `sade-turkce`.
2. **Türkçe, herkesin kullandığı sözcüklerle.** Kullanıcı arayüzünde, belgede ve hata iletisinde yaygın olmayan terim kullanma. Bu projede sabit karşılıklar: **adam/gün** (iş günü değil), **tipik süre** (ortanca/medyan değil), **filtre** (süzgeç değil), **kutucuk** (çentik değil), **Veri tarihi** (anlık görünüm değil). Ayrıntı: skill `sade-turkce`.
3. **Mantık UI'a gömülmez.** Hesap `src/lib`de, testle; yeni kural için önce test yaz.
4. **Görsel dil:** gri kuyu (`rounded-xl bg-surface p-2`) içinde beyaz yükseltilmiş kart (`rounded-lg bg-overlay shadow-raised`); kartın tek kenarına renkli şerit yok; **renk tek başına anlam taşımaz** (renk + yazı/şekil). Hex renk yazma, token kullan. Ayrıntı: skill `arayuz-dili`.
5. **Hiçbir genişlikte kesilen veri olmasın.** Uzun metin: sar (`line-clamp` + `title` ipucu) ya da alt satıra indir; yatay kaydırma yok. Telefonda (`pointer-coarse:`) denetimler en az 44 piksel.
6. **Seçim kutusu için `SelectField`** (`ds/select`), yerel `<select>` değil. Boş değer ("Tümü") `""` ile verilir; sarmalayıcı içeride işaretler.
7. **Sayfa eklerken** skill `yeni-sayfa` adımlarını izle (menü, ⌘K arama, sözlük, başlık, test, README).
8. **Hareket:** sayfa girişi (`template.tsx`), geçiş çubuğu (`NavProgress`), kart bırakma animasyonu hazır; yeni animasyon `prefers-reduced-motion` altında kapanmalı (globals.css'te genel kural var, süre için `--ease-brand` kullan).
9. **Sahte veri uyarısı** (kenar çubuğu ve `Veri tarihi`) kalmalı: sonuçlar gerçek bulgu değildir.
10. **Atama ve taşıma eylemleri ortak depodan geçer.** Otomatik Atama atamaları ve Sprint Planı kart taşımaları `AtamaDeposu` (`atamaEylemleri.uygula`) ile yazılır, kendi `useState`'inde tutulmaz; böylece sayfalar arası kalır, tarayıcıda saklanır ve Ayarlar'daki "Son Atamayı Geri Al" / "Tüm Atamaları Sıfırla" onları kapsar. Yeni bir atama eylemi eklersen onu da `uygula` ile yaz (toplu işlem = tek çağrı), toast'ın Geri Al'ını `kayitGeriAl(id)` ile bağla ve `scripts/atama-geri-al-test.mjs`e senaryo ekle. Mantık `lib/atamaGecmisi.ts`te saf ve testli kalır.

## Çalışma biçimi

- Büyük değişiklikte önce plan sun, onay al. Küçük düzeltmeyi doğrudan yap.
- **Commit, birleştirme (merge) ve push yalnızca kullanıcı isteyince.** İstenince: dal temizse testleri çalıştır, `main`'e al, `main`de tekrar kontrol et, sonra pushla; birleşmiş dalı sil.
- Görsel iş bittiğinde ekranı gerçekten aç (skill `gorsel-inceleme`); neyin gözle doğrulanmadığını açıkça söyle.
- Windows + Git Bash: yol başındaki `/` bozulur (`/ekip` → `C:/.../ekip`); betiklere sayfa adını `/` olmadan ver. Çok satırlı kodu heredoc yerine dosyaya yazarak çalıştır. Dosyalarda CRLF olabilir; toplu düzenleyen betik önce `\r\n`yi normalleştirmeli ve sonunda geri koymalı.
- Next.js 16'nın dokümanı `node_modules/next/dist/docs/` altındadır; bildiğini varsayma, yeni API'den önce oradan oku.
