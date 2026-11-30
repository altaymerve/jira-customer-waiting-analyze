---
name: gorsel-inceleme
description: Bir ekranı değiştirdikten sonra ya da kullanıcı "görsel olarak incele", "kesilen veri var mı", "dengesi kaymış" dediğinde kullan. Sayfayı başsız Chrome ile açıp ekran görüntüsü alır, bir tasarımcı gibi kontrol listesiyle inceler ve sürükle-bırak gibi etkileşimleri tarayıcıda dener.
---

# Görsel inceleme

Kodun derlenmesi görünümün doğru olduğunu göstermez. **Ekranı aç, bak, düzelt, tekrar bak.**

## Ekran görüntüsü

`npm run dev` açık olmalı (açıksa yeniden başlatma). Sayfa adını **başında `/` olmadan** yaz (Git Bash yolu bozar); ana sayfa `ana`.

```
node scripts/screenshot.mjs sprint                      # 1440 x 3000, açık tema
node scripts/screenshot.mjs atama 1440 1400 koyu        # koyu tema
node scripts/screenshot.mjs ekip 390 2600 acik mobil    # telefon (iframe ile gerçek 390 px)
node scripts/screenshot.mjs talep/MDM-1226 1440 1600
```

Çıktı `shots/<ad>.png` (git'e girmez). Görüntüyü `Read` aracıyla aç. Uzun sayfada yüksekliği sayfa boyuna göre ver; görüntü küçülüyorsa üst ve alt kısımları ayrı çek.

## Kontrol listesi (her ekranda, bu sırayla)

1. **Kesilen veri:** `…` ile biten başlık, yarım kalan etiket, taşan kod kutusu. Çözüm: sar ya da `line-clamp` + `title`, yatay kaydırma yok.
2. **Sağ-sol dengesi:** iki sütunun alt kenarı yakın mı? Bir tarafta büyük boşluk varsa içeriği taşı.
3. **Hizalama:** aynı satırdaki kartların başlık/sayı/alt satırı aynı çizgide mi?
4. **Boş durum:** boş sütun/liste çıplak mı kalmış? (`EmptyState`, dar boş sütun)
5. **Hiyerarşi:** gözün ilk gittiği yer önemli sayı mı? Başlık, sayı, açıklama boyut farkı yeterli mi?
6. **Renk:** renk tek başına anlam taşıyor mu? Kapasite aşımı kırmızı mı? Kontrast yeterli mi?
7. **Tema:** koyu temada kuyu/kart ayrımı, metin okunurluğu, grafik renkleri.
8. **Telefon (390 px):** hiçbir şey taşmıyor, denetimler ≥ 44 px, sıralama mantıklı.
9. **Türkçe:** terimler sade mi (skill `sade-turkce`), `ş ğ ı İ` düzgün çiziliyor mu?

## Etkileşim denemesi

Hazır betikler: `scripts/shot-click.mjs <sayfa> "<düğme metni>"` tıklayıp ekran görüntüsü alır (yan panel, pencere); `scripts/console-errors.mjs <sayfalar...>` tarayıcı konsolundaki hata ve uyarıları listeler (Next'in köşedeki "Issue" göstergesi bir konsol hatasıdır, ekran görüntüsünde de görünür); `scripts/panel-test.mjs` ve `scripts/dnd-test.mjs` etkileşimleri denetler. **Yeni bir bileşen ya da sağlayıcı ekledikten sonra `console-errors`u çalıştır.** `<dialog>` tabanlı pencereler `dialog[open]` ile aranır, sentetik Escape olayı onları kapatmaz (kapat düğmesine tıkla).

`scripts/dnd-test.mjs`, başsız Chrome'u DevTools protokolüyle sürer (ek paket yok): olay gönderir, DOM'u okur. Yeni bir etkileşim için aynı iskeleti kopyala: `Page.navigate` → `Runtime.evaluate` ile olayı tetikle → sonucu `console.log`. Gerçek bir fareyle denenmediğini, olayların betikle üretildiğini raporda söyle.

## Raporlama (dürüst ol)

- Neyi **gözle** gördün (hangi sayfa, hangi genişlik, hangi tema), neyi yalnızca kodla/testle doğruladın, neye bakmadın; ayrı ayrı yaz.
- Bulduğun her sorunu "bulundu → düzeltildi" tablosuyla ver; düzeltmediğin varsa nedenini yaz.
- Başsız Chrome sürüklemeyi, imleç biçimini, animasyon akıcılığını ve gerçek dokunmatik davranışı göstermez; bunlar kullanıcının gözüne kalır.
