# Analiz Dokümanı: Jira'da İş Dağıtımı ve Bekleme Analizi

| | |
|---|---|
| **Proje** | MDM · Jira Talep Analizi (staj çalışması) |
| **Konu** | Jira'da açılan işlerin uygun kişilere, uygun yüklerle ve daha önce benzerini yapmış kişilere dağıtılması; işlerin hangi durumda ne kadar beklediğinin görünür kılınması |
| **Durum** | Çalışan prototip. Veriler **sahte (sentetik)**, Jira'ya bağlı değil |
| **Anlık görünüm** | 17 Kasım 2026 (sahte verinin sabit "şimdi"si) |
| **Kod** | [README](../README.md) · `src/` · testler: `src/lib/lib.test.ts` |

> **Okuma notu.** Bu dokümandaki sayılar sahte verinin anlık görüntüsüdür; aracın **nasıl çalıştığını** gösterir, gerçek bir bulgu değildir. "Varsayım" ile işaretli her madde mentorla doğrulanmalıdır.

---

## 1. Özet

Jira'da bir iş açıldığında kimin alacağı bugün **havuzdan seçimle** belirleniyor: işi ilk fark eden ya da o an boşta olan alıyor. Bu seçim işe en uygun kişiyi, kişinin yükünü ve o konuyu daha önce kimin yaptığını hesaba katmıyor. Sonuç: yük dengesiz dağılıyor, benzer işi daha önce yapmış kişi atlanıyor, işler durumlarda uzun bekliyor ve bunun nerede olduğu görünmüyor.

Önerilen çözüm: **havuzdan seçmek yerine atamayı sistem yapsın.** Her iş için, benzer geçmiş işlere, kişinin açık yüküne ve kapasitesine bakılarak bir kişi seçilir, nedeni yazılır; herkes doluysa en erken boşalan seçilir, kimsenin kapasitesine sığmayan iş kimseye atanmaz ve sonraki sprinte bırakılır. Bunun yanında işlerin durumlarda ne kadar beklediği, yükün kişilere nasıl dağıldığı ve benzer işlerin ne kadar sürdüğü tek yerde görünür.

## 2. Amaç ve kapsam

**Amaç.** Jira'daki işleri uygun insanlara uygun yüklerle dağıtmak, daha önce yapılmış işleri o işi daha önce yapmış ve müsait kişiye vermek, konuya (modül, öncelik) göre sıralamak ve işlerin hangi durumda ne kadar beklediğini göstermek.

**Kapsam içi**
- Yeni gelen talebin analiste, geliştirmeye hazır işin geliştiriciye **otomatik atanması** (karar, gerekçe, elle düzeltme).
- Analist ve geliştirici **yükünün** ölçülmesi, kapasiteye göre sınırlanması, **kişiler arası dağıtılması**.
- Sprint planı: **kanban panosu ve iş listesi**, Backlog'un panodan yönetilmesi.
- **Benzer işlerde süreler** (ilk dönüş, analiz, geliştirme, test, Done'a kadar) ve kişi başına **hız puanı**.
- **Bekleme analizi**: üç bekleme türü, durum başına süreler, müşteri hatırlatmaları.

**Kapsam dışı (bilinçli).** Gerçek Jira'ya bağlantı ve yazma, kullanıcı girişi/yetkilendirme, kalıcı veritabanı, kişilerin izin ve vardiya bilgisi, iş bağımlılıkları. Atama ve kart taşıma Jira'ya yazılmaz; yalnızca tarayıcıda ortak bir depoda tutulur (bkz. 13) ve "Tüm Atamaları Sıfırla" ile başlangıçtaki örnek veriye dönülür.

## 3. Mevcut durum: havuzdan seçim

| | Bugün (havuzdan seçim) |
|---|---|
| Atama biçimi | İşler havuzda bekler; kişiler kendileri seçer |
| Kim alır? | İlk fark eden / o an boşta olan |
| Yük | Dengesiz; kimse kimin ne kadar yüklü olduğunu tek bakışta göremez |
| Uygunluk | Konuyu daha önce kimin yaptığı dikkate alınmaz |
| Kapasite | Tanımlı değil; aşıldığı sonradan fark edilir |
| Bekleme | Hangi durumda ne kadar beklendiği ölçülmüyor |
| Müşteri beklemesi | 14 gün kuralı var ama hatırlatma elle takip ediliyor |

Sahte veride bu dengesizlik şöyle görünür: açık analiz işlerinde **Deniz 7, Elif 4, Ayşe 2, Cem 1** iş taşıyor (fark **6 iş**); iki geliştiricinin açık işi **24 adam/gün** iken kapasitesi **34** (izin ve eğitim günleri düşülünce **27,2**), geliştirmeyi bekleyen işler ise **36,5 adam/gün**.

## 4. Hedef durum: otomatik atama

| | Hedef |
|---|---|
| Atama biçimi | **Sistem atar**; kişi havuzdan seçmez. Elle değiştirme mümkündür |
| Seçim ölçütü | Benzer geçmiş işler (uyum) + açık yük/kapasite (müsaitlik); ağırlık **%40 / %60** |
| Herkes doluysa | En uyumluya yığılmaz; **en erken boşalan** seçilir, tahmini uygun tarih gösterilir |
| Kapasiteye sığmayan iş | **Kimseye atanmaz**; "Sığmayan (sonraki sprint)" şeridinde en uygun kişi önerilir |
| Gerekçe | Her atamada neden (en benzer işler, yük, alternatifler) yazılır |
| Yük dengesi | Aşırı yüklüden hafife **taşıma önerisi** |
| Süre bilgisi | Benzer işlerin süreleri ve kişi başına hız puanı |

Akış: **talep açılır → analist havuzuna düşer → otomatik atama analist seçer → analiz → geliştirmeye hazır → geliştirici havuzuna düşer → sprint planı/otomatik atama geliştirici seçer → geliştirme → test → müşteri testi → canlı → Done.**

## 5. Roller (BR-01)

Ekip iki role ayrılır. **Unvanlar sahte veride yer tutucudur**, gerçek kadroyla değiştirilmelidir.

| Kişi | Rol | Unvan (yer tutucu) | Uzmanlık modülleri | Kapasite |
|---|---|---|---|---|
| Ayşe K. | Analist | Kıdemli İş Analisti | Dashboard, Portal Yönetimi | açık iş sayısıyla |
| Cem D. | Analist | İş Analisti | Haberleşme Ünitesi Yönetimi | açık iş sayısıyla |
| Deniz A. | Analist | Kıdemli İş Analisti | Entegrasyonlar, Portal Yönetimi | açık iş sayısıyla |
| Elif S. | Analist | İş Analisti | Dashboard, Haberleşme Ünitesi Yönetimi | açık iş sayısıyla |
| Burak T. | Geliştirici | Kıdemli Yazılım Geliştirici | Entegrasyonlar, Dashboard | 20 adam/gün (varsayım) |
| Fatih M. | Geliştirici | Yazılım Geliştirici | Portal Yönetimi, Haberleşme Ünitesi Yönetimi | 14 adam/gün (varsayım) |

- **Analist:** gelen talebi analiz eder, müşteriden bilgi ve efor onayı alır, kapsam ve eforu çıkarır; testi ve müşteri kabulünü takip eder.
- **Geliştirici:** analizi biten işi geliştirir, kod incelemesine ve teste hazırlar, test geri bildirimine göre düzeltir.

## 6. İş kuralları

| No | Kural | Uygulama |
|---|---|---|
| **BR-01** | Ekip iki role ayrılır: 4 analist, 2 geliştirici | `generate.ts` |
| **BR-02** | Analist yükü, aşağıdaki durumlardaki **açık iş sayısıdır**; müşteri yanıtı bekleyen iş de dahildir (analist yanıt gelmeden işi kapatamaz) | `statuses.ts`, `capacity.ts` |
| **BR-03** | Geliştirici yükü, geliştirme durumlarındaki işlerin **kalan eforudur** (adam/gün) | `statuses.ts`, `data.ts` |
| **BR-04** | Kimsenin kapasitesine sığmayan iş **kimseye atanmaz**; ayrı listede önerilen kişiyle durur. Özette planlanan iş, boş kapasite ve fark gösterilir | `sprint.ts` |
| **BR-05** | Yük dengesi deneyimden önemli: varsayılan puan **%40 uyum + %60 müsaitlik**; sayfadan 0–100 arasında ayarlanır | `assign.ts` |
| **BR-07** | Yeni talep **yalnızca analistlere**, geliştirmeye hazır iş **yalnızca geliştiricilere** önerilir | sayfa veri kaynakları |
| **BR-08** | **Otomatik atama:** havuzdaki iş sistem tarafından atanır (aşağıda 9) | `autoassign.ts` |
| **BR-09** | **Yük dağıtma:** aşırı yüklüden hafife, uyumu en yüksek işin taşınması önerilir | `rebalance.ts` |
| **BR-11** | **Teknik beceri:** uyumun %30'u, talebin teknik konularında kişinin becerisinden gelir (kalan %70 geçmiş işlerden) | `assign.ts` |
| **BR-12** | **Müsaitlik takvimi:** izin, toplantı ve eğitim günleri kişinin kapasitesini düşürür, uygun tarihi öteler | `calendar.ts` |
| **BR-10** | **Benzer işlerde süre ve hız puanı** gösterilir | `durations.ts`, `similarStats.ts` |
| **BR-13** | **İş skoru (varsayım):** 0–100 zorluk ve büyüklük skoru: %40 iş süresi, %25 benzer işlerin tipik toplam süresi, %20 teknik konu sayısı, %15 testten geliştirmeye dönüş oranı. Kolay / Orta / Zor; boş kapasiteye sığmayan Zor iş "Bölünmeye Aday" diye işaretlenir. Atamayı değiştirmez | `jobScore.ts` |

> BR-06 bu dokümana verilmedi. BR-08 – BR-13 bu çalışmada tanımlanmış önerilerdir; mentorla doğrulanmalıdır.

### 6.1 Durum eşleştirmesi

Verilen Jira adlarıyla uygulamadaki durumlar birebir aynı değildir. Aşağıdaki en yakın karşılıklar **varsayımdır**:

| Verilen ad | Uygulamadaki durum | Eşleşme |
|---|---|---|
| Waiting for customer | `Waiting for Customer` | Birebir |
| Waiting for support | `Waiting for Support` | Birebir |
| Analiz | `In Analyze` | Birebir |
| In Test | `In Test` | Birebir |
| In Progress | `In Development` | Eşdeğer |
| Waiting for developers | `Ready For Development` (+ `Backlog`) | Birebir değil; **geliştirici havuzu** |
| Ready for Prod Test | `Waiting For Prod` | Karşılığı yok, en yakını |
| Production Test | `Customer Test` | Karşılığı yok, en yakını |
| Code Review | `Ready For Test` | Karşılığı yok, en yakını |
| *(verilmedi)* | `Waiting For Power` | Satışta; yüke sayılmaz |
| *(verilmedi)* | `Customer Signature` | Müşteri beklemesi olduğu için analist yüküne eklendi |

**Analist yüküne giren durumlar:** Waiting for Support (havuz hariç), Waiting for Customer, In Analyze, In Test, Customer Test, Waiting For Prod, Customer Signature.
**Geliştirici yüküne giren durumlar:** In Development (kalan oran 0,3) ve Ready For Test (kalan oran 0,1).
**Yüke sayılmayan:** Ready For Development ve Backlog. Bunlar planlanacak işlerdir, sayılırsa kapasiteden **iki kez** düşülür.

## 7. Atama algoritması

### 7.1 Benzerlik (uyum)

Her tamamlanmış geçmiş iş, yeni talebe şu ağırlıklarla benzetilir (0–1):

| Bileşen | Ağırlık |
|---|---|
| Modül aynı mı | %35 |
| Teknik etiket örtüşmesi (Jaccard) | %25 |
| Metin benzerliği (Jaccard, Türkçe karakterden bağımsız, kaba kök) | %15 |
| Efor yakınlığı | %15 |
| Aynı müşteri mi | %10 |

Teknik etiketler (EPİAŞ, TEDAŞ, ERP, API, performans, yetkilendirme vb.) talep metninden anahtar kelimelerle çıkarılır; yanlış bulunan etiket arayüzden kapatılabilir. **Öncelik** benzerliğe girmez.

**Geçmiş işlerden uyum** = kişinin tamamladığı işlerden en benzer **3'ünün** ortalaması; 3'ten az işi varsa `× (0,7 + 0,3 × iş/3)` ile hafifçe düşürülür.

**Teknik beceri (BR-11).** Her kişinin teknik becerileri etiketle tanımlanır (ör. API, rapor, sayaç) ve bir seviyesi vardır: temel 1, iyi 2, uzman 3. Talepten çıkan her etiket, kişide varsa `seviye / 3` puan getirir, yoksa 0; puanların ortalaması **beceri uyumudur**. Talepte etiket ya da kişide beceri tanımı yoksa beceri hesaba katılmaz.

```
uyum = 0,70 × geçmiş işlerden uyum + 0,30 × beceri uyumu
```

Beceriler sahte veride **yer tutucudur**; gerçek ekipte kişilerle konuşularak ya da Jira'daki bileşen ve etiket geçmişinden çıkarılmalıdır.

### 7.2 Müsaitlik, puan ve kapasite

```
kapasite  = temel kapasite × takvim çarpanı                # BR-12
müsaitlik = max(0, 1 − açık yük / kapasite)
puan      = 100 × (0,40 × uyum + 0,60 × müsaitlik)        # BR-05, ayarlanabilir
```

**Takvim çarpanı (BR-12).** Önümüzdeki **10 iş günü** (hafta sonu hariç) baz alınır; kişi bu günlerin kaçında izinli, toplantıda ya da eğitimde ise çarpan `1 − o gün sayısı / 10` olur. Örneğin 2 gün izinli geliştiricinin 20 adam/gün kapasitesi 16'ya iner. Analistte rahat kapasite aynı oranda azalır. "Uygun tarih" izne ya da hafta sonuna denk gelirse sonraki müsait güne ertelenir. Kapasite mevcut yükün altına düşerse kişi o sprintte yeni iş almaz. Takvim verisi sahtedir ve yer tutucudur.

- **Geliştirici kapasitesi:** sprint başına adam/gün, varsayım (Burak 20, Fatih 14); takvime göre düşer (Burak 16, Fatih 11,2).
- **Analist kapasitesi:** açık iş sayısı. **Little Yasası** ile sahte veriden hesaplanır: `kapasite = λ × W`; λ = günde analist başına kapanan iş (≈ 0,31), W = tamamlanan işlerin analist durumlarında geçirdiği tipik gün (≈ 5,8). Varsayılan **1,8 açık iş/analist**. Kapasite ortalama eş zamanlı iştir; ortalamaya eşitlemek, zamanın bir kısmında aşılmış demektir. Atama sayfasındaki çubukla ayarlanır.

### 7.3 Herkes doluyken: tahmini uygun tarih

Yeni iş için yer: `yük + 1 ≤ kapasite`. Değilse fazlalık, analistin kapanış hızıyla (λ) erir:

```
gün = ⌈(açık iş + 1 − kapasite) / λ⌉        # 0 = şimdi uygun
```

Sayfa "Herkes dolu" diye başlayan tek, nötr bir bilgi satırıyla **en erken boşalacak** ve **uyumu en yüksek** kişiyi tarihleriyle gösterir. Ekip Yükü ve Otomatik Atama sayfalarında uyarı kutusu yoktur; genel kapasite uyarıları zildeki bildirimlerdedir. Hız sabit varsayıldığı için tarihler bir **tahmindir**.

## 8. Otomatik atama (havuzdan atama)

**Neden.** Havuzdan elle seçimde seçen kişi, işe uygunluğa değil o anki durumuna bakar. Otomatik atamada seçimi **aynı kural** yapar ve nedenini yazar.

**İki havuz**

| Havuz | İçeriği | Kim atanır | Kural |
|---|---|---|---|
| **Analist havuzu** | Yeni gelen, kimsenin üstlenmediği talepler (`Waiting for Support`, analist boş) | Analist | Sıra: önce öncelik, sonra eski olan |
| **Geliştirici havuzu** | Analizi biten, geliştirmeyi bekleyen işler (`Ready For Development`, `Backlog`) | Geliştirici | Sprint planı: kapasiteye göre açgözlü yerleştirme |

**Analist seçim kuralı (BR-08)**
1. Şimdi yeni iş alabilen analistler (yük + 1 ≤ kapasite) arasından **en yüksek puanlı** seçilir.
2. Kimse alamıyorsa **en erken boşalan** seçilir (eşitlikte yüksek puan). Böylece en uyumlu kişiye sürekli yığılma olmaz.
3. Her atamadan sonra kişinin yükü 1 artar; sıradaki iş bunu görür.
4. Her kararla birlikte **gerekçe** (en benzer işler ve yüzdeleri, yük, alternatifler) gösterilir.

**Geliştirici seçim kuralı (BR-04, BR-07).** İşler önce önceliğe, sonra açılış tarihine göre sıralanır. Her iş için en yüksek puanlı, **kapasitesi yeten** geliştirici seçilir. Kimse sığmıyorsa iş **kimseye atanmaz**; yük eklenmez; en yüksek puanlı kişi *öneri* olarak yazılır.

**Gerçek Jira'da.** Uygulama Jira'ya yazmaz. Aynı kural **Jira Automation** ile çalıştırılır:
1. Tetikleyici: talep açıldığında veya `Ready For Development` durumuna geçtiğinde.
2. Koşul: atanan kişi boş.
3. Bu uygulamanın seçimi bir web isteğiyle (`Send web request`) alınır.
4. Eylem: dönen kişi `Assign issue` ile atanır, neden yorum olarak eklenir.
5. Herkes doluysa iş atanmaz; `Sonraki Sprint` etiketi eklenir ve ekip lideri bilgilendirilir.

```
project = MDM AND assignee IS EMPTY AND status IN ("Waiting for Support")   # analist havuzu
```

**Havuz sayfası (Otomatik Atama).** Havuzdaki işler, seçilen kişi ve gerekçeyle listelenir; "Tümünü Otomatik Ata" kararları uygular. Kartta yalnızca numara, ad, öncelik, iş süresi ve önerilen kişi görünür; işe tıklayınca açılan **İş Detayı** panelinde kalan bilgiler, gerekçe ve elle kişi seçimi bulunur. Kapasiteye sığmayan işler ayrı **Sığmayan İşler** bölümünde yalnızca numara ve adla listelenir.

## 9. Sprint planı ve pano

- Geliştirme akışındaki işler **kanban panosunda**: Backlog · Geliştirmeye Hazır · Geliştiriliyor · Teste Hazır · Testte · Müşteri Testi / Canlı. Satırlar **geliştirici şeritleridir**; sığmayan işler ayrı şerittedir.
- **Jira work list** görünümü: sıralanabilir iş listesi (anahtar, özet, durum, öncelik, efor, geliştirici, analist, durumda bekleme, modül). Öncelik, modül ve kişiye göre süzülür.
- **Backlog panodan yönetilir:** kartta "Yönet" ile durum (Backlog / Geliştirmeye Hazır) ve geliştirici değiştirilir; şeridin **kapasite çubuğu anında** güncellenir, kapasiteyi aşan kutucuklar kırmızı olur. Değişiklikler Jira'ya yazılmaz; tarayıcıdaki ortak atama deposunda durur ve geri alınabilir (bkz. 13).
- Özet: `Planlanan iş · Boş kapasite · Fark` ve "yerleştirmeden sonra kalan boş kapasite (en büyük kişisel boşluk)". İş kapasiteden fazlaysa açıkça belirtilir; toplam kapasite yetse bile **bölünemeyen** iş tek bir kişinin boşluğuna sığmayabilir.

## 10. Yük dağıtma (BR-09)

Ekip Yükü sayfası, aşırı yüklü analistten hafife **taşıma önerisi** üretir:

1. En yüklü (A) ve en az yüklü (B) analist bulunur; fark **2 işten azsa** durulur.
2. A'nın işleri arasından, **B ile en uyumlu** olan seçilir (B'nin geçmişine göre).
3. İş B'ye taşınır; bir iş en çok bir kez taşınır; en fazla 10 taşıma.

Sahte veride 3 taşıma (Deniz → Cem ×2, Deniz → Ayşe) farkı **6'dan 1'e** indirir. Öneriler **uygulanmaz**, karar ekip liderindedir. Geliştirici tarafında dağıtım, sprint planının kapasiteye göre yerleştirmesidir; yük adam/gün olduğu ve devam eden işler taşınmadığı için ayrıca taşıma önerilmez.

## 11. Benzer işlerde süreler ve hız puanı (BR-10)

Tamamlanmış (Done) her işten **aşama süreleri** çıkarılır (takvim saati):

| Ölçü | Tanım |
|---|---|
| İlk dönüş | `Waiting for Support`'ta geçen süre |
| Analiz | `In Analyze`'daki toplam süre |
| Geliştirme | `In Development`'taki toplam süre (geri dönüşler dahil) |
| Test | `Ready For Test` + `In Test` |
| Toplam | Açılıştan Done'a kadar |

- **Benzer işler.** Atama sayfasında yeni talebe en çok benzeyen **5 tamamlanmış işin** her aşamadaki **tipik süresi** gösterilir; hangi işlere dayandığı da yazılır.
- **Hız puanı (0–100).** Kişinin kendi benzer işlerindeki analiz süresi (Ekip sayfasında geliştirici için geliştirme süresi), bu tipik süreyle kıyaslanır: `r = referans / kişi`, `puan = 100 × r / (1 + r)`. **50 = aynı hız**, yüksek = daha hızlı. Atama puanına **girmez**, ayrı bir göstergedir (girerse BR-05 ağırlıkları değişirdi).
- **Sınır.** Sahte veride süreler rastgele üretilir; kişiler arası hız farkı gerçek beceriyi göstermez. Gerçek veride anlamlı olması için yeterli geçmiş (kişi başı ≥ 3 benzer iş) gerekir.

## 12. Bekleme analizi

Üç bekleme türü ve sahipleri: **Destek** (Waiting for Support), **Müşteri** (Waiting for Customer, Customer Signature, Customer Test, Waiting For Prod), **Satış** (Waiting For Power). Süreler durum geçiş kayıtlarından **takvim saatiyle** hesaplanır.

- **Genel Bakış:** ilk dönüş ve çözüm süresi, zamanın nerede kaybedildiği (Pareto), öncelik sırasının işleyip işlemediği, modül başına bekleme, **işlerin kişilere dağılımı**.
- **Müşteri Hatırlatmaları:** müşteri 14 gün dönmezse kayıt kapanır; hatırlatma günleri 7, 10 ve 14. İş aşamaya göre süzülür, dört ölçüte göre sıralanır; e-posta taslağı kopyalanabilir (gönderilmez).
- **Statüler:** iki Jira akışı, durumların sahibi, uç durumlar.

## 13. Uygulama: sayfalar

| Sayfa | Soru | Ana içerik |
|---|---|---|
| Genel Bakış | İşler nerede bekliyor, nasıl dağılıyor? | Süreler, Pareto, öncelik sırası, kişilere dağılım |
| Atama Önerisi | Bu yeni iş hangi analiste? | Puan ve dökümü, neden bu kişi (benzer işler, beceri, takvim), süreler, hız puanı, uygun tarih |
| Otomatik Atama | Havuzdaki işler kime atanmalı? | İki havuz, otomatik seçim, "Neden Bu Kişi?" yan paneli, Jira Automation |
| Müşteri Hatırlatmaları | Hangi müşteri ne zaman uyarılmalı? | Süzme, sıralama, taslak |
| Sprint Planı | Geliştirme akışı ve sprint ne durumda? | Pano, liste, Backlog yönetimi, kapasite |
| Ekip | Kim ne iş yapıyor? | Unvan, görev, uzmanlık, teknik beceriler, müsaitlik, yük, hız puanı, süreçte sahiplik |
| Ekip Yükü | Kim ne kadar dolu, yük nasıl dağıtılır? | Müsaitlik takvimi, analist/geliştirici yükü, uygun tarih, taşıma önerisi |
| Statüler | Durumlar ve bekleme türleri | Sözlük, akışlar, uç durumlar |
| Talep Detayı | Tek iş hangi durumda ne kadar kaldı? | Zaman çizelgesi |

`Ctrl K` / `⌘K` ile talep numarası ya da kelimeyle talep aranır.

**Atamalar ve geri alma (ortak depo).** Otomatik Atama'daki atamalar (talep → kişi) ve Sprint Planı'ndaki kart taşımaları (talep → geliştirici ve durum) tek bir depoda tutulur (`atamaGecmisi.ts` saf mantık, `AtamaDeposu.tsx` React ve tarayıcı bağlantısı). Yapılan her işlem, önceki hâliyle birlikte bir **kayıt defteri** satırı olur; "Tümünü Otomatik Ata" gibi toplu işlem tek satırdır. **Son Atamayı Geri Al** son satırı çevirir; satır, sonradan başka bir işlemle değiştirilmiş değerlere dokunmaz. **Tüm Atamaları Sıfırla** atamaları, taşımaları, taslak seçimleri ve geçmişi siler. Saklama: tarayıcının `localStorage`'ı, sürüm numaralı anahtar; bozuk ya da eski biçim boş durum sayılır. Defter en çok 100 satırdır.

## 14. Veri ve varsayımlar

**Veri.** `src/lib/generate.ts` sabit tohumla (`20261117`) 264 talep (Haziran–Kasım 2026), 6 kişi, 4 modül, 5 müşteri üretir; her çalıştırmada aynı veri çıkar. 14 uç durum bilerek yerleştirilmiştir. Analist yalnızca henüz kimsenin üstlenmediği (`Waiting for Support`) talepte boştur (şu an **2 talep**); geliştirici yalnızca geliştirmeye ulaşan işlerde atanır.

**Varsayımlar (doğrulanmalı)**
1. Müşteri **14 gün** dönmezse kayıt kapanır; kural dört müşteri durumuna da uygulanır.
2. Hatırlatma günleri 7, 10 ve 14.
3. Kapsamlı işte sıra `Waiting For Power → Customer Signature → analiste dönüş`.
4. Sprint başına geliştirici kapasitesi (Burak 20, Fatih 14 adam/gün) ve devam eden işlerin kalan efor oranları (0,3 ve 0,1).
5. Kişilerin teknik becerileri ve izin/eğitim/toplantı günleri **uydurmadır**; gerçek ekiple değiştirilmeli (BR-11, BR-12).
6. Analist kapasitesi Little Yasası ile hesaplanır; zamanın bir kısmında aşılabilir.
7. Durum eşleştirmesi (6.1) ve **unvanlar** yer tutucudur.
8. "Ek geliştirme mi?" kararı için yazılı bir eşik yoktur; veride bu tutarsızlık bilerek vardır.
9. Kapanış hızı (λ) sabit kabul edilir; uygun tarihler bir tahmindir.

## 15. Sınırlar ve riskler

- Veri sahtedir; gerçek Jira'ya bağlı değildir. Atama ve pano değişiklikleri Jira'ya yazılmaz; yalnızca bu tarayıcıda saklanır (başka cihazda ya da tarayıcıda görünmez).
- Atama puanı küçük bir geçmiş kümesine, basit bir benzerlik ölçüsüne ve **uydurma** beceri ile takvim verisine dayanır; vardiya, yarım gün izin ve iş bağımlılıkları yoktur.
- Sprint planı **açgözlü** bir yerleştirmedir; en iyi çözümü garanti etmez.
- Analist kapasitesi ortalama eş zamanlı iştir; tüm analistler kapasite üstündeyse müsaitlik hepsi için 0 olur ve puan yalnızca uyuma bağlı kalır (uygun tarih bunu telafi eder).
- Hız puanı küçük örnekte oynaktır; sahte veride anlamsızdır.
- Otomatik atama yanlış seçerse elle düzeltme gerekir; **gerekçe** bunu hızlandırmak içindir. Gerçek kullanımda atamanın geri alınması ve ekip liderinin onayı tasarlanmalıdır.

## 16. Doğrulama

`npm test` birim testleri çalıştırır (süre hesabı, hatırlatma sınırları, atama puanı ve dökümü, kapasite, Little Yasası, uygun tarih, sprint planı, otomatik atama, yük dağıtma, benzer iş süreleri, hız puanı, arama, paletler, sahte veri). Süre hesabı kâğıtta elle hesaplanan üç küçük talebe karşı sınanır. `npm run typecheck` ve `npm run lint` temiz olmalıdır.

## 17. Açık sorular

1. Gerçek unvanlar ve görev tanımları nedir?
2. Durum eşleştirmesi (6.1) gerçek Jira akışıyla uyuşuyor mu? Özellikle *Code Review*, *Ready for Prod Test*, *Production Test*.
3. Geliştirici kapasitesi (adam/gün) ve sprint uzunluğu nedir?
4. Hız puanı atama puanına girsin mi, ayrı gösterge mi kalsın?
5. Otomatik atama hangi anda çalışsın (iş açılınca, durum değişince, günlük toplu)? Ekip lideri onayı gerekir mi?
6. Büyük işler (≥ 8 adam/gün) alt görevlere bölünsün mü? (Bu çalışmada yalnızca kişiler arası dağıtım vardır.)
7. BR-06 nedir?

## 18. Terimler: ekrandaki sade karşılıklar

Ekranda jargon yerine gündelik Türkçe kullanılır; her sayfada açılır bir "Bu Sayfadaki Terimler" kutusu vardır. Tanımlar tek kaynaktan (`src/lib/glossary.ts`) gelir.

| Ekranda | Teknik karşılığı | Anlamı |
|---|---|---|
| Şu an üzerinde | Açık yük (WIP) | Kişinin üstlendiği ve henüz bitirmediği iş. Analistte iş sayısı, geliştiricide kalan adam/gün |
| Rahatça taşıyabileceği | Kapasite | Sıkışmadan aynı anda taşıyabileceği iş miktarı |
| Adam/gün | Adam/gün | Bir kişinin bir günde yapabileceği iş miktarı |
| Doluluk | Yoğunluk (kullanım oranı) | Üzerindeki işin, rahatça taşıyabileceğine oranı; %100 tam dolu |
| Tipik | Medyan | Süreler dizilince ortada kalan değer; "genelde ne kadar sürer?" |
| Genelde kalır | Tipik kalış süresi | Bir durumda bir ziyaretin tipik süresi |
| Uyum | Benzerlik skoru | Kişinin daha önce yaptığı en benzer 3 işin ortalama benzerliği |
| Müsaitlik | Kullanılabilirlik | Kişinin ne kadar boşta olduğu |
| Uygun tarih | Tahmini boşalma günü | Herkes doluyken kişinin yeni iş alabileceği tahmini gün |
| Havuz | Atanmamış iş kuyruğu | Henüz kimsenin üstlenmediği işler |
