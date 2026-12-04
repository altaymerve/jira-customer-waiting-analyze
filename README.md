# Talep Akış Analizi

Jira taleplerinde **bekleme süresi ve darboğaz analizi**. MDM projesi staj çalışması.

> **Önemli:** Bu repodaki tüm veriler sahte (sentetik) veridir ve sabit bir tohumla (seed) üretilir.
> Gerçek şirket verisi, müşteri adı ya da ekran görüntüsü içermez. Sahte veriyle bulunan sonuçlar
> gerçek bir bulgu değildir; aracın **nasıl çalıştığını** gösterir.

## Problem

Jira’da açılan bir talep, kapanana kadar üç farklı tarafı bekler. Bu üç beklemenin sahibi farklıdır ve
hangisinin ne kadar sürdüğü bugün tek bakışta görünmez:

| Bekleme türü | Jira durumu | Kimin kontrolünde |
|---|---|---|
| Destek bekleniyor | Waiting for Support | Destek ekibi |
| Müşteri bekleniyor | Waiting for Customer, Customer Signature, Customer Test, Waiting For Prod | Müşteri |
| Satış bekleniyor | Waiting For Power | Satış ve müşteri |

Dashboard’da ilk dönüş süresi ve çözüm süresi yükseliyor, ama **zamanın nerede kaybedildiği** belli değil.
Bu araç, durum geçiş kayıtlarından her durumda geçen süreyi hesaplar ve darboğazı görünür kılar.

## Ne Yapar

| Sayfa | Cevapladığı soru |
|---|---|
| **Genel Bakış** | İlk dönüş ve çözüm süresi nasıl değişiyor? Zaman hangi beklemede kaybediliyor (Pareto)? Öncelik sırası işliyor mu? Hangi modül en çok bekliyor? |
| **Atama Önerisi** | Yeni bir talep, daha önce tamamlanan işlerle kıyaslanınca hangi **analiste** atanmalı? Herkes doluysa ne zaman boşalır? Benzer işler ne kadar sürdü, kişi ne kadar hızlı? |
| **Otomatik Atama** | Havuzdaki işler (yeni gelen talepler, geliştirmeyi bekleyen işler) havuzdan seçilmek yerine sistem tarafından kime, hangi gerekçeyle atanıyor? |
| **Müşteri Hatırlatmaları** | Müşteri yanıtı bekleyen hangi talep, hangi gün hatırlatma almalı (7., 10., 14. gün)? Aşamaya göre süzülür, dört ölçüte göre sıralanır. |
| **Sprint Planı** | Geliştirme akışı kanban panosunda ve iş listesinde: Backlog, hazır, geliştiriliyor, test. İşler kapasiteye göre kime yerleştirilebilir? Backlog panodan yönetilir. |
| **Ekip** | Ekipte kim ne iş yapıyor? Kartta unvan, doluluk ve yük; **Ayrıntılar** açılınca görev, uzmanlık, teknik beceriler, müsaitlik ve hız puanı. Altta süreçte hangi durumu kim üstleniyor |
| **Ekip Yükü** | Kim hangi gün müsait (takvim)? Hangi analist ne kadar dolu, ne zaman boşalır? Yük nasıl dağıtılır? Geliştiricilerin sprint kapasitesi ne durumda? |
| **Statüler** | İki Jira akışı, üç bekleme türü ve bir talebin tam yolculuğu |
| **Talep Detayı** | Tek bir talep hangi durumda ne kadar kaldı? |

**Öne çıkan: otomatik atama ve uyum.** Sistem bir işi üç şeye bakarak atar ve nedenini her zaman yazar:
1. **Geçmiş işler:** kişinin tamamladığı işlerden talebe en çok benzeyen üçü (modül, konu, ifade, büyüklük, müşteri).
2. **Teknik beceri:** talepten çıkan konular (API, rapor, sayaç...) ile kişinin uzmanlık seviyesi eşleşir; uyumun %30'u buradan gelir.
3. **Müsaitlik takvimi:** açık iş sayısına ek olarak önümüzdeki 10 iş gününde izin, toplantı ve eğitim günleri kapasiteyi düşürür; uygun tarih buna göre kayar.

**Neden Bu Kişi?** bölümü (Otomatik Atama'da işe tıklayınca açılan İş Detayı panelinde) bunların kanıtını gösterir: hangi MDM işlerine neden benzediği, hangi becerilerin eşleştiği ve takvimdeki durumu. Genel Bakış'ta canlı bir örnek, Ekip Yükü'nde tüm ekibin müsaitlik takvimi, Ekip'te kişi başına beceriler vardır. Beceri ve takvim verisi sahtedir (yer tutucu).

**Ekran dili:** Ekranda jargon yerine sade Türkçe kullanılır (şu an üzerinde, rahatça taşıyabileceği, adam/gün, doluluk, tipik). Her sayfada açılır “Bu Sayfadaki Terimler” kutusu vardır; tanımlar `src/lib/glossary.ts` içindedir, teknik karşılıkları `docs/analiz.md` §18'dedir.

**Ayrıntılı analiz:** [docs/analiz.md](docs/analiz.md): mevcut durum (havuzdan seçim), hedef durum (otomatik atama), iş kuralları, algoritmalar, varsayımlar ve açık sorular.

### Kurallar ve varsayımlar

- Süreler **takvim saatiyle** ölçülür (iş saati değil).
- Müşteri **14 gün** dönmezse kayıt kapanır. Hatırlatma günleri: 7, 10 ve 14 (son gün).
- **İlk dönüş** = talebin `Waiting for Support` durumunda geçirdiği süre. Talep hâlâ destekteyse geçen süre alt sınır olarak sayılır.
- “Ek geliştirme mi?” kararı için yazılı bir eşik yoktur; veri setinde bu tutarsızlık bilerek vardır.
- 14 gün kuralının dört müşteri durumuna da uygulanması bir **varsayımdır**.
- Kapsamlı işlerde sıranın `Waiting For Power → Customer Signature → analiste dönüş` olması bir **varsayımdır**.
- Sprint başına kişi kapasitesi (adam/gün) ve devam eden işlerin kalan efor oranı birer **varsayımdır**.

Bu varsayımların hangilerinin doğru olduğu mentorla doğrulanmalıdır.

### Roller ve yük (BR-01, BR-02, BR-03, BR-07)

Ekip iki role ayrılır. **Analist:** Ayşe K., Cem D., Deniz A., Elif S. **Geliştirici:** Burak T., Fatih M.
Atama Önerisi yalnızca analistlere, Sprint Planı yalnızca geliştiricilere öneri yapar. Her talebin bir analisti vardır;
geliştirici yalnızca geliştirmeye ulaşan taleplerde atanır.

| | Analist | Geliştirici |
|---|---|---|
| Yükün birimi | Açık iş **sayısı** | Adam/gün (efor × kalan oran) |
| Yüke giren durumlar | Waiting for Support, Waiting for Customer, In Analyze, In Test, Customer Test, Waiting For Prod, Customer Signature | In Development (kalan 0,3), Ready For Test (kalan 0,1) |
| Kapasite | Analist başına açık iş; Little Yasası ile hesaplanır, sayfadan ayarlanır | Sprint başına adam/gün: Burak 20, Fatih 14 (varsayım; takvime göre 16 ve 11,2) |

Durum adları Jira'daki adlarla birebir değildir. Eşleştirme: *Ready for Prod Test* → `Waiting For Prod`,
*Production Test* → `Customer Test`, *Code Review* → `Ready For Test`, *In Progress* → `In Development`. Bunlar en yakın
karşılıklardır, gerçek akışla doğrulanmalıdır. *Waiting for developers* (`Ready For Development`, `Backlog`) geliştirici
yüküne **sayılmaz**: Sprint Planı'nın aday havuzudur, sayılırsa planlanacak işler kapasiteden iki kez düşülür.
Müşteri yanıtı bekleyen iş analist yüküne dahildir, çünkü analist yanıt gelmeden işi kapatamaz.

**Analist kapasitesi (Little Yasası):** `kapasite = λ × W`. λ, günde analist başına kapanan iş (tamamlanan talep / gün / 4);
W, tamamlanan işlerin analist durumlarında geçirdiği tipik takvim günüdür. Sahte veride λ ≈ 0,31 ve W ≈ 5,8 gün, yani
varsayılan **1,8 açık iş/analist**. Kapasite ortalama eş zamanlı iştir; ortalamaya eşitlemek, zamanın bir kısmında aşılmış
demektir. Atama Önerisi sayfasındaki çubukla değiştirilebilir, yenilenince varsayılana döner.

**Herkes doluysa:** her analist için tahmini uygun tarih hesaplanır: `gün = ⌈(açık iş + 1 − kapasite) / λ⌉`.
Sayfa "Herkes dolu" diye başlayan tek bir bilgi satırıyla ilk boşalacak ve uyumu en yüksek kişiyi tarihleriyle gösterir. Hız sabit
varsayıldığı için tarihler bir tahmindir. Puan formülü bundan etkilenmez.

### Atama puanı nasıl hesaplanır

Her aday için, kişinin tamamladığı işlerden talebe en çok benzeyen **3 işin** ortalaması alınır (uyum);
az deneyimde hafifçe düşürülür. Üzerine mevcut iş yükü/kapasite oranı (müsaitlik) eklenir.

```
puan = 100 × (0,40 × uyum + 0,60 × müsaitlik)
```

Varsayılan ağırlık **%40 uyum / %60 müsaitlik**: iş yükü dengesi deneyimden daha önemlidir (iş kuralı BR-05).
Atama Önerisi sayfasındaki **Puan Ağırlığı** kaydırma çubuğuyla uyum ağırlığı %0–%100 arasında (5'er adımla)
değiştirilebilir; müsaitlik ağırlığı kalan yüzdedir. Öneri, sıralama ve puan dökümü anında güncellenir. Seçim
saklanmaz, sayfa yenilenince varsayılana döner. **Sprint Planı her zaman varsayılan ağırlıkları kullanır.**
Uç değerlerde dikkat: %0'da deneyim, %100'de iş yükü puana hiç katılmaz.

Bir geçmiş işin talebe benzerliği:

| Bileşen | Ağırlık |
|---|---|
| Modül aynı mı | %35 |
| Teknik etiket örtüşmesi (Jaccard) | %25 |
| Metin benzerliği (Jaccard) | %15 |
| Efor yakınlığı | %15 |
| Aynı müşteri mi | %10 |

Teknik etiketler (EPİAŞ, TEDAŞ, ERP, API, performans, yetkilendirme vb.) talep metninden anahtar
kelimelerle çıkarılır; yanlış bulunanlar arayüzden devre dışı bırakılabilir. Bu bir **ön analizdir**,
karar sprint toplantısındadır.

### İş skoru: zorluk ve büyüklük (BR-13, varsayım)

Her işe 0–100 arası bir skor verilir. **Ağırlıklar, seviye sınırları ve "bölünmeye aday" kuralı bir varsayımdır**; mentorla doğrulanmalıdır.

| Bileşen | Ağırlık |
|---|---|
| İş süresi (adam/gün) | %40 |
| Benzer işlerin tipik toplam süresi (açılıştan Done'a) | %25 |
| İşteki teknik konu sayısı | %20 |
| Benzer işlerde testten geliştirmeye geri dönüş oranı | %15 |

- **Benzer işler:** işin kendisi dışındaki tamamlanmış işlerden en çok benzeyen beşi.
- **0–1'e çekme:** her bileşen tüm taleplerin dağılımına göre ölçülür: kendisinden küçük değerlerin, en büyükten küçük değerlere oranı. En küçük değer 0, en büyük 1 olur.
- **Eksik veri:** veri setinde hiç geri dönüş yoksa ya da benzer iş bulunamazsa o bileşen çıkarılır, ağırlığı diğerlerine orantılı dağıtılır. Sahte veride geri dönüş vardır, dört bileşen de kullanılır.
- **Seviyeler:** 0–39 Kolay, 40–69 Orta, 70–100 Zor.
- **Bölünmeye aday:** açık, geliştiricisi henüz belli olmayan **Zor** iş, hiçbir geliştiricinin boş kapasitesine (kapasite − devam eden yük, adam/gün) sığmıyorsa işaretlenir. Bölme yapılmaz.
- Rozet Otomatik Atama'da her işin yanında, döküm Talep Detayı sayfasındadır. Skor atama puanını ve sprint planını **değiştirmez**.

## Sahte Veri

[src/lib/generate.ts](src/lib/generate.ts) sabit tohumla (`seed = 20261117`) çalışır: her çalıştırmada
aynı veri çıkar.

- 264 talep (Haziran – Kasım 2026): 240 rastgele üretilen, sprint havuzu için 10 ve 14 uç durum.
  6 kişi (4 analist, 2 geliştirici), 4 modül, 5 sahte müşteri (EDAŞ-A … EDAŞ-E).
- İlk dönüş süresi Haziran’da ~10 saatten Ekim’de ~50 saate çıkacak şekilde kurgulanmıştır.
- **14 uç durum** bilerek yerleştirilmiştir: müşterinin tam 14. günde dönmesi, 14 gün + 1 saat, 7./10. gün
  sınırları, Highest öncelikli bir talebin 120 saat destekte beklemesi, iki kez yeniden açılan iş,
  satışta 25 gün bekleyen iş, 0 saatlik analiz, Backlog’dayken iptal vb. Tam liste uygulamada
  **Statüler** sayfasındadır.

## Çalıştırma

Gereksinim: Node.js 20 veya üstü.

```bash
npm install
npm run dev        # http://localhost:3000
```

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Geliştirme sunucusu |
| `npm run build` | Üretim derlemesi (tüm talep sayfalarını önceden üretir) |
| `npm test` | Birim testleri |
| `npm run typecheck` | TypeScript kontrolü |
| `npm run lint` | ESLint |

Temayı adres çubuğundan da seçebilirsin: `?theme=dark` ya da `?theme=light`, `?palette=iris`
(`signature`, `verdant`, `iris`, `ember`, `cobalt`, `violet`, `rose`, `ruby`, `tangerine`, `jade`). Sağ üstteki palet
düğmesi aynı 10 paleti açar.

## Testler

`npm test` 85 test çalıştırır ([src/lib/lib.test.ts](src/lib/lib.test.ts)):

- **Süre hesabı:** kağıtta elle hesaplanabilen üç küçük talep (ilk dönüş, çözüm süresi, açık talepte
  “şimdi”ye kadar sayma, 14 gün + 1 saatlik iptal), Pareto kümülatif oranı, tipik.
- **Hatırlatma sınırları:** 6,9 / 7,0 / 10,0 / 13,9 / 14,0. gün ve müşteri dışı durumlar.
- **Atama puanı:** Türkçe karakter farkına dayanıklı etiket bulma, benzerlik uçları, yükün puanı düşürmesi.
- **Sprint planı:** sığmayan işin kimseye atanmaması, yüklerin kapasiteyi aşmaması, kalan boş kapasite = boş kapasite − yerleşen efor.
- **Sahte veri:** sabit seed (iki çalıştırma aynı), geçişlerin zaman sıralı olması, uç durumların gerçekten
  veride bulunması.

## Yapı

```
src/
  app/                 Sayfalar (Next.js App Router)
    page.tsx             Genel bakış
    atama/ hatirlatmalar/ sprint/ statuler/ talep/[key]/
  components/          Arayüz bileşenleri (grafikler, kabuk, atama formu)
  lib/
    generate.ts          Sahte veri üretici (sabit seed)
    analytics.ts         Süre, tipik, Pareto, kırılımlar
    assign.ts            Benzerlik ve atama puanı, uygun tarih
    capacity.ts          Analist yükü, Little Yasası kapasitesi, ekip yükü özeti
    autoassign.ts        Havuzdaki işleri otomatik atama (analist)
    rebalance.ts         Yük dağıtma önerisi
    durations.ts         Tamamlanan işlerin aşama süreleri
    similarStats.ts      Benzer işlerde tipik süreler, hız puanı
    search.ts            Talep araması (Ctrl K)
    remindersView.ts     Hatırlatma listesi: aşamalar, sıralama, süzme
    sprint.ts            Sprint yerleştirmesi, sığmayan işler, kapasite özeti
    reminders.ts         7/10/14. gün mantığı ve e-posta taslağı
    statuses.ts          Statü sözlüğü ve bekleme sahipleri
    lib.test.ts          Testler
```

Teknoloji: Next.js 16, React 19, TypeScript, Tailwind CSS 4, Vitest. Arayüz bileşenleri dev-starter'dan (Base UI, motion, lucide-react).

## Tasarım

Görsel dil, kişisel bir tasarım sistemi reposundan (dev-starter) esinlenilmiştir: iki katmanlı token
yapısı (sistem + palet), açık ve koyu tema, gölge yerine ton farkıyla derinlik, gradyanın yalnızca kısa
başlık vurgusunda / ana butonda / marka işaretinde kullanılması, tek hareket eğrisi ve Türkçe
tipografi kuralları (Title Case başlıklar). Yazı tipi: Manrope ve IBM Plex Mono.

Erişilebilirlik ve tutarlılık için dev-starter kurallarından alınanlar:
- **Renk tek başına anlam taşımaz:** bekleme sahibi renkle birlikte biçimle de gösterilir (Destek ●, Müşteri ▲, Satış ◆, Ekip ■).
- Ortak **uyarı satırı** (`BannerAlert`, kritik ton `role="alert"`), **boş durum** (`EmptyState`) ve **iskelet** (`Skeleton`) bileşenleri.
- E-posta taslağında **Taslağı Kopyala** düğmesi; sonuç ekran okuyucuya da bildirilir.
- Dokunmatik ekranda (`pointer: coarse`) tüm denetimler en az 44 piksel.
- **Kompakt yoğunluk:** başlıklar tek cümle, paneller ve sayı kutuları daha alçak; ayrıntı açılır kutularda ("Bu Sayılar Nasıl Hesaplanıyor?", "Bu Sayfadaki Terimler").
- **Pano dili ("board"):** gri kuyu içinde beyaz, yükseltilmiş kartlar; kartın tek kenarına renkli şerit konmaz (ton, yazılı rozetle verilir). Sprint panosu ve Statüler yolculuğu aynı dili kullanır: büyük harfli Jira durum adı (`IN PROGRESS`) ve altında Türkçe karşılığı.
- **Sürükle-bırak:** Sprint panosunda kart tutulup başka bir sütuna (durum) ya da geliştiriciye bırakılır; hedef hücre vurgulanır, kart yerine "oturur". Telefon ve klavye için her kartta **Yönet** menüsü aynı işi yapar. Taşımalar ortak atama deposunda durur (aşağıya bakın): sayfalar arası geçişte ve yenilemede kalır, toast'taki **Geri Al** ya da Ayarlar'dan geri alınır. Jira'ya yazılmaz.
- **Ayarlar:** üst çubuğun sağında, zilin yanındaki profil düğmesi (MA; yalnızca görüntü, giriş sistemi yok). Tıklayınca sağdan açılan panelde profil, renk (10 palet), tema (Gündüz/Gece) ve Atamalar bulunur; geniş ekranda ve telefonda aynıdır. Renk ve tema tarayıcıda saklanır. Kenar çubuğunun altında yalnızca Sahte Veri notu kalır.
- **Ortak atama deposu ve geri alma:** Otomatik Atama'daki atamalar ve Sprint Planı'ndaki kart taşımaları tek bir depoda (`AtamaDeposu`) tutulur ve tarayıcıda saklanır; sayfa değiştirince ya da yenileyince kaybolmaz. Yapılan her işlem bir **kayıt defterine** satır olarak yazılır ("Tümünü Otomatik Ata" tek satır). Ayarlar > Atamalar: **Son Atamayı Geri Al** en son işlemi çevirir (geri alınacak bir şey yoksa pasif), **Tüm Atamaları Sıfırla** "Emin misin?" onayıyla her şeyi başlangıçtaki örnek veriye döndürür. Hiçbir şey Jira'ya yazılmaz; defter en çok 100 satır tutar.
- **Seçim kutuları** dev-starter `Select` bileşenidir (klavye, arama harfi, ekran okuyucu uyumlu); yerel `<select>` kullanılmaz.
- **Yükleme ve geçiş:** sayfa geçişlerinde üstte ilerleme çubuğu, sayfa açılışında yumuşak giriş; "hareketi azalt" ayarında kapanır.
- **Logo, simge ve paylaşım:** kademeli üç çubuk (kuyruktan akan talep). Tarayıcı sekmesi simgesi, iPhone ana ekran simgesi ve bağlantı paylaşılınca çıkan görsel (1200 x 630) kodla üretilir. Yayına alırken `NEXT_PUBLIC_SITE_URL` ayarlanmalı.
- **Sprint panosu hiçbir genişlikte kesilmez:** geniş ekranda 5 sütun (BACKLOG, IN PROGRESS, CODE REVIEW, IN TEST, CUSTOMER) ve sayfa kayarken sabit kalan durum başlıkları; dar ekranda durumlar alt alta gruplanır ve her grubun başında kendi başlığı durur. İş listesi tablo değil satır kartlarıdır.
- Tasarım dili [dev-starter](https://github.com/ahmetakyapi/dev-starter) deposundan uyarlanmıştır (MIT); bildirim: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- **Kutucuklu ölçer** (`TickMeter`): Sprint kapasite çubuğunda ve Atama'da analist yükünde her kutucuk 1 birimdir
  (1 adam/gün ya da 1 açık iş); kapasiteyi aşan kutucuklar kırmızıdır.
- **Talep araması (Ctrl K / ⌘K):** talep numarası (`1226`, `mdm-1226`) ya da özetten bir kelimeyle talep bulur, sayfalara gider.
  Türkçe karakter ve harf boyutu farkı yoktur; yön tuşları ve Enter ile klavyeden kullanılır.
- 10 renk paleti (dev-starter); her paletin açık ve koyu tanımı testle denetlenir.

## Sınırlar

- Veri sahtedir; gerçek Jira’ya bağlı değildir.
- Hatırlatma sayfası e-posta **göndermez**, yalnızca taslak üretir. Canlıda gönderim için Jira Automation
  kuralı önerilmiştir (JQL örneği uygulamada).
- Atama puanı küçük bir geçmiş kümesine dayanır ve basit bir benzerlik ölçüsü kullanır. Kişilerin teknik becerileri ve
  izin/eğitim/toplantı günleri **uydurmadır** (yer tutucu); vardiya, yarım gün izin ve iş bağımlılıkları dikkate alınmaz.
- Sprint planı açgözlü (greedy) bir yerleştirmedir; en iyi çözümü garanti etmez. İşler önce önceliğe, sonra
  açılış tarihine göre sıralanır (büyük efor önce sıralaması denendi, sonucu değiştirmedi).
- Kimsenin kalan kapasitesine sığmayan iş **kimseye atanmaz** (BR-04): kişi sütunlarından ayrı
  “Sığmayan İşler (sonraki sprint)” bölümünde, önerilen kişiyle listelenir ve kişinin yüküne eklenmez.
  Bir iş bölünemediği için, toplam boş kapasite yeterli görünse bile boşluk kişilere dağılmışsa iş sığmayabilir;
  özet bunu “kalan boş kapasite” ve “en büyük kişisel boşluk” satırıyla gösterir.
- Mobil görünüm 500 piksel ve üstünde denendi.

## Yapay Zekâyı Nasıl Kullandım

> **TODO (sen yaz):** Bu bölüm senin kendi sözlerinle yazılmalı; mentorların “yönetenin sen olduğunu”
> görmek istiyor. Aşağıdaki sorular yol göstermek için, yazarken sil.
>
> - Hangi araçları kullandın (Claude Code vb.) ve nasıl çalıştın?
> - Claude’a verdiğin en önemli 3–4 talimat neydi? Neden o şekilde yazdın?
> - Claude’un hatalı ya da eksik yaptığı bir şeyi nasıl fark ettin ve düzelttirdin?
>   (Örneğin testler bir zaman damgası tutarsızlığını yakaladı; derleme bellek taşmasıyla düştü.)
> - Sonuçları nasıl doğruladın? (Elle hesapladığın 3 ticket, testler, ekranlara bakmak.)
> - Hangi kararları kendin verdin, hangilerini Claude’a bıraktın?
> - Bir sonraki sefere neyi farklı yaparsın?

## Yapay zeka yardımcıları

`CLAUDE.md` (proje kuralları) ve `.claude/skills/` altındaki dört skill, yeni özelliklerin mevcut ekranlarla tutarlı olmasını sağlar: `yeni-sayfa`, `arayuz-dili`, `sade-turkce`, `gorsel-inceleme`. Ekran görüntüsü ve sürükle-bırak denetimi için `scripts/` klasörüne bakın.
