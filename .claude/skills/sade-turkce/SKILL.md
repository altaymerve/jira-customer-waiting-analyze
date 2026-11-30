---
name: sade-turkce
description: Bu projede ekranda, belgede ya da hata iletisinde görünecek her Türkçe metin yazılırken kullan. Yaygın olmayan sözcükleri (ortanca, süzgeç, çentik, iş günü...) projenin sabit, herkesin anlayacağı karşılıklarıyla değiştirir; başlık, sayı ve terim kurallarını verir.
---

# Sade Türkçe

Okuyucu bir **stajyer ya da ekip lideri**, istatistikçi değil. Metni ilk okuyuşta anlamalı; terim öğrenmesi gerekmemeli.

## Sabit karşılıklar

| Yazma | Yaz | Not |
|---|---|---|
| ortanca, medyan | **tipik süre** | "yarısı bundan kısa, yarısı uzun" diye bir kez açıkla (sözlükte var) |
| süzgeç, süzmek | **filtre, filtrelemek** | |
| çentik | **kutucuk** | ölçerdeki her birim |
| iş günü (emek birimi olarak) | **adam/gün** | "bir kişinin bir günlük işi"; 5 adam/günlük iş ≈ bir kişi için bir hafta. **Takvim günü** anlamında "iş günü" doğrudur: "10 iş gününün 8'i müsait" (hafta sonu hariç çalışma günü) |
| anlık görünüm | **Veri tarihi** | |
| sentetik | **sahte / örnek** | kenar çubuğundaki uyarıyla aynı söz |
| kuyu, yükseltilmiş, token | (yazıda geçmez) | yalnızca kod yorumunda olur |

Bunların dışında da şunu sor: *bu sözcüğü bir arkadaşıma mesajda yazar mıydım?* Yazmazsam gündelik karşılığını bul.

## Kurallar

- **Başlık, alt başlık, düğme ve boş durum başlığı Title Case** (her sözcüğün baş harfi büyük): "Talepler Nerede Bekliyor?", "Üç Bekleme Türü", "Tümünü Otomatik Ata", "Filtreleri Temizle", "Bu Filtreye Uyan İş Yok", açılır kutu başlığı "Neden Bu Kişi?". Küçük kalanlar: `ve`, `ile`, `veya`, soru eki (`mi/mı/mu/mü`), ayrı yazılan `de/da`, `ki`, `için`, `gibi` ("Öncelik Sırası İşliyor mu?", "Satış ve Müşteri"). Sayı ve birim olduğu gibi ("Kapanışa 4 Gün ve Altı"). **Cümle ve açıklama** (alt yazı, not, toast metni, uyarı gövdesi) normal cümle düzeninde, sonunda nokta. Toast ve açılır pencere **başlığı** Title Case, gövdesi cümle.
- **Tek cümle, tek fikir.** Açıklama bir cümleyi geçiyorsa ayrıntıyı açılır kutuya ("Bu sayılar nasıl hesaplanıyor?", `Glossary`) taşı.
- **Sayı + birim, boşlukla:** `3,5 gün`, `%59`, `12 sa`, `26,5 adam/gün`. Ondalık ayırıcı virgül (`num()` kullan, elle yazma).
- **Jira durum adları İngilizce kalır** ve büyük harfle yazılır (`IN PROGRESS`), altında Türkçe karşılığı: `Geliştiriliyor`. Çevirme.
- **Bilmesi gereken terim varsa sayfanın `Glossary` kutusuna ekle** (`src/lib/glossary.ts`); metinde terimi tanımlamaya çalışma.
- **Belirsizliği saklama:** tarih ve süreler tahmindir, bir varsayıma dayanır; bunu bir kısa cümleyle söyle ("Tarihler tahmindir: ...").
- **Olumsuz ve suçlayıcı dil yok:** "Burak yetişemiyor" değil "Burak'ın kapasitesi doldu".
- Hata iletisi: ne oldu + ne yapılabilir ("Talep bulunamadı. Numarayı kontrol edip tekrar dene.").

## Toplu düzeltme

Yanlış sözcük çok yerde geçtiyse `scripts/sade-turkce.mjs` içindeki kural listesine ekleyip betiği çalıştır (src, docs, README taranır; `ds/` hariç). Sonra `npm test`: testler metin içerebilir. **Ekli biçimlere dikkat:** "ortanca" → "tipik" kuralı "ortancası" sözcüğünü "tipiksı" yapar; uzun/ekli kalıbı kurallara önce yaz (ör. "ortancası" → "tipik değeri"), sonra betiği çalıştırdıktan sonra `grep` ile bozuk ekleri tara (`tipik(sı|ı|y)`).
