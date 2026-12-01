/**
 * Sunum PDF'ini üretir: docs/sunum/sunum.html -> docs/sunum/Talep-Akis-Sunum.pdf (başsız Chrome ile yazdırma).
 * Görüntüler `img/` altında (scripts/sunum-goruntuleri.mjs ile alınır). Kullanım: node docs/sunum/olustur.mjs
 * Metinler skill `sade-turkce` kurallarına uyar: başlıklar Title Case, adam/gün, tipik süre, filtre.
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const chrome = process.env.CHROME ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

let n = 0;
const slides = [];
const add = (html, cls = "") => { n += 1; slides.push(`<section class="slide ${cls}" id="s${n}">${html}<footer><span>Talep Akış · MDM Analiz Paneli</span><span>${n}</span></footer></section>`); };
const li = (xs) => `<ul>${xs.map((x) => `<li>${x}</li>`).join("")}</ul>`;
const chips = (xs) => `<div class="chips">${xs.map((x) => `<span>${x}</span>`).join("")}</div>`;

/** Bir ekran sayfası: sol sütun anlatım, sağ sütun ekran görüntüsü, altta konuşma notu. */
function screen({ no, tag, title, ask, sees, decides, changed, img, cap, say }) {
  add(`
    <div class="head"><span class="tag">${no} · ${tag}</span><h1>${title}</h1></div>
    <div class="cols">
      <div class="left">
        <p class="ask"><b>Ana Soru</b>${ask}</p>
        <h3>Analist Ne Görür?</h3>${li(sees)}
        <h3>Verdiği Karar</h3>${li(decides)}
        <h3>Bu Turda Değişen</h3>${chips(changed)}
      </div>
      <figure class="right"><img src="img/${img}.png" alt="${tag}"><figcaption>${cap}</figcaption></figure>
    </div>
    <p class="say"><b>Söylenecek</b>${say}</p>`, "screen");
}

// 1 · Kapak
add(`
  <div class="cover">
    <img class="logo" src="../../src/app/icon.svg" alt="">
    <h1>Talep Akış</h1>
    <h2>MDM Jira Talepleri için Bekleme Analizi ve Otomatik Atama</h2>
    <p class="big">Talepler nerede bekliyor, her iş kime ve neden atanmalı?</p>
    <p class="small">Sahte (sentetik) veriyle çalışan bir analiz ve karar destek aracı · Veri tarihi 17 Kasım 2026</p>
  </div>`, "cover-slide");

// 2 · Sorun
add(`
  <div class="head"><span class="tag">Sorun</span><h1>Bugün Ne Yanlış?</h1></div>
  <p class="lead">Jira'da bir iş açıldığında kimin alacağı <b>havuzdan seçimle</b> belirleniyor: işi ilk fark eden ya da o an boşta olan alıyor.</p>
  <div class="grid4">
    <div class="card"><h3>İşler Kime Gidiyor?</h3><p>Seçim; işe uygunluğu, kişinin yükünü ve konuyu daha önce kimin yaptığını hesaba katmıyor.</p></div>
    <div class="card"><h3>Yük Dengesiz</h3><p>Açık analiz işleri: <b>Deniz 7, Elif 4, Ayşe 2, Cem 1</b> (fark 6 iş). Geliştirmeyi bekleyen işler 36,5 adam/gün; geliştiricilerin kapasitesi 27,2.</p></div>
    <div class="card"><h3>Bekleme Görünmüyor</h3><p>İlk dönüş süresi Haziran'da <b>10 sa</b> iken Ekim'de <b>55 sa</b> (5,5 kat). Toplam bekleme süresinin %59'u müşteri tarafında geçiyor.</p></div>
    <div class="card"><h3>Müşteri Takibi Elle</h3><p>14 gün kuralı var ama hatırlatmalar elle izleniyor. 12 talep müşteri yanıtı bekliyor, 3'ü kapanışa 4 gün ve altı kaldı.</p></div>
  </div>
  <div class="quote">Nihai soru: <b>İşler kime, ne zaman ve neden atanmalı; nerede, ne kadar bekliyorlar?</b></div>
  <p class="say"><b>Söylenecek</b>Önce sorunu sayılarla göster: hiçbir şey "hissedilmiyor", ölçülüyor. Bekleme arttı, yük dengesiz, kimse bunu tek bakışta göremiyor.</p>`);

// 3 · Çözüm özeti
add(`
  <div class="head"><span class="tag">Çözüm</span><h1>Üç Adımda Çözüm: Gör, Karar Ver, Yönet</h1></div>
  <div class="grid3">
    <div class="card big"><h2>1 · Gör</h2><p class="muted">Bekleme analizi</p>${li(["<b>Genel Bakış</b>: bekleme nerede, kimin elinde", "<b>Statüler</b>: durumlar ve bekleme türleri", "<b>Talep Detayı</b>: tek işin zaman çizelgesi", "<b>Müşteri Hatırlatmaları</b>: 7, 10, 14. gün"])}</div>
    <div class="card big"><h2>2 · Karar Ver</h2><p class="muted">Otomatik atama ve uyum</p>${li(["<b>Atama Önerisi</b>: bu iş hangi analiste?", "<b>Otomatik Atama</b>: havuzdaki işleri sistem atar", "<b>Ekip Yükü</b>: kim dolu, yük nasıl dağıtılır?", "Her karar için <b>Neden Bu Kişi?</b>"])}</div>
    <div class="card big"><h2>3 · Yönet</h2><p class="muted">Uygulama ve takip</p>${li(["<b>Sprint Planı</b>: pano, sürükle-bırak, yan panel", "<b>Ekip</b>: beceriler, müsaitlik, hız puanı", "<b>Bildirimler</b>: zil, menü rozetleri, toast", "Kapasiteyi aşan taşımada onay"])}</div>
  </div>
  <div class="strip">Her atama üç şeye bakar: <b>Geçmiş İşler</b> + <b>Teknik Beceri</b> + <b>Müsaitlik Takvimi</b> ve nedeni her zaman yazılıdır.</div>
  <p class="say"><b>Söylenecek</b>Çözümü üç parçaya böl: önce görünür kıl, sonra sistem karar versin ve gerekçesini yazsın, sonra ekip bunu pano üzerinden yönetsin.</p>`);

// 4 · Veri ve kurallar
add(`
  <div class="head"><span class="tag">Temel</span><h1>Veri, Roller ve İş Kuralları</h1></div>
  <div class="cols2">
    <div>
      <h3>Veri (Sahte, Sabit Tohumlu)</h3>
      ${li(["<b>264 talep</b>, Haziran–Kasım 2026", "<b>6 kişi</b>: 4 analist, 2 geliştirici", "<b>4 modül</b>: Dashboard, Entegrasyonlar, Portal Yönetimi, Haberleşme Ünitesi Yönetimi", "<b>5 müşteri</b> (EDAŞ-A … EDAŞ-E)", "Aynı veri her çalıştırmada aynı sonucu verir; 14 uç durum bilerek yerleştirildi", "Gerçek bir bulgu değildir; aracın nasıl çalıştığını gösterir"])}
      <h3>Akış</h3>
      <p class="flow">Talep açılır → analist havuzu → <b>otomatik atama</b> → analiz → geliştirmeye hazır → geliştirici havuzu → <b>sprint planı</b> → geliştirme → test → müşteri testi → canlı → Done</p>
    </div>
    <div>
      <h3>İş Kuralları</h3>
      <table class="rules">
        <tr><td>BR-01</td><td>İki rol: analist ve geliştirici</td></tr>
        <tr><td>BR-02</td><td>Analist yükü = açık iş sayısı</td></tr>
        <tr><td>BR-03</td><td>Geliştirici yükü = kalan efor (adam/gün)</td></tr>
        <tr><td>BR-04</td><td>Kapasiteye sığmayan iş kimseye atanmaz</td></tr>
        <tr><td>BR-05</td><td>Puan = %40 uyum + %60 müsaitlik (ayarlanabilir)</td></tr>
        <tr><td>BR-07</td><td>Yeni talep analiste, hazır iş geliştiriciye</td></tr>
        <tr><td>BR-08</td><td>Otomatik atama: yeri olan en iyi, yoksa en erken boşalan</td></tr>
        <tr><td>BR-09</td><td>Yük dağıtma: aşırı yüklüden hafife taşıma önerisi</td></tr>
        <tr><td>BR-10</td><td>Benzer işlerin süreleri ve hız puanı</td></tr>
        <tr><td>BR-11</td><td>Teknik beceri: uyumun %30'u</td></tr>
        <tr><td>BR-12</td><td>Müsaitlik takvimi: izin, toplantı, eğitim</td></tr>
      </table>
    </div>
  </div>
  <p class="say"><b>Söylenecek</b>Kurallar mentorla doğrulanmak üzere önerilmiş tanımlardır (BR-06 verilmedi). Veri sahte, ama kurallar ve ekranlar gerçek bir ekip için tasarlandı.</p>`);

// Ekranlar
screen({
  no: "1", tag: "Genel Bakış", title: "Talepler Nerede Bekliyor?",
  ask: "Bekleme kötüleşiyor mu, nerede ve kimin kontrolünde?",
  sees: [
    "İlk dönüş süresi (tipik) Haziran'da 10 sa, Ekim'de <b>55 sa</b>: 5,5 kat arttı",
    "Çözüm süresi Temmuz'da 8,2, Ekim'de <b>12,5 gün</b>",
    "Bekleme süresinin <b>%59'u müşteri</b>, %28'i destek (NAR Sistem), %13'ü satış ve müşteri",
    "44 açık talep; 12'si müşteri yanıtı bekliyor; 3'ü kapanışa 4 gün ve altı",
  ],
  decides: ["Darboğaz destek kuyruğu (Ağustos 18 sa → Eylül 46 sa) ve müşteri beklemesi", "Hangi modül ve öncelikte işler en çok bekliyor"],
  changed: ["Çizgi grafikler (son ay kesikli)", "Sade terimler: tipik süre", "Bu Sayfadaki Terimler kutusu", "Bildirim zili"],
  img: "genel-bakis-1", cap: "Genel Bakış: süreler, bekleme türleri ve açık talepler tek sayfada.",
  say: "Bu sayfa sorunun kanıtı. Grafikte kesikli çizgi içinde bulunduğumuz ay; henüz bitmediği için tamamlanmış sayılmıyor.",
});

screen({
  no: "1b", tag: "Genel Bakış", title: "Otomatik Atama ve Uyum: Vitrin",
  ask: "Sistem bir işi neye bakarak kime atar?",
  sees: [
    "Üç dayanak: <b>210 geçmiş iş</b>, <b>6 kişi · 33 beceri</b>, <b>5 kişi · 10 gün</b> takvim etkisi",
    "<b>Canlı örnek</b>: MDM-1226 → Burak Tekin; geçmiş %87, beceri %33, müsaitlik %25",
    "Örneğin takvim şeridi: 23–24 Kasım izin, kutular kırmızı (İ)",
    "Tek tıkla Otomatik Atama ya da Atama Önerisi'ne geçiş",
  ],
  decides: ["Sistemin seçimine güvenilir mi? Gerekçe her zaman yanında yazılı"],
  changed: ["Yeni bölüm (projenin öne çıkan tarafı)", "Canlı örnek gerçek atamadan seçilir"],
  img: "genel-bakis-2", cap: "Genel Bakış'ın ikinci bölümü: üç dayanak ve canlı örnek.",
  say: "Çözümün özeti bu bölüm: uyum geçmiş işlerden ve teknik beceriden, müsaitlik yük ve takvimden gelir. Sunumda bunu açıp 'bakın, neden yazıyor' demek yeterli.",
});

screen({
  no: "2", tag: "Atama Önerisi", title: "Bu İş Kime Atanmalı?",
  ask: "Yeni gelen bu talep hangi analiste verilmeli, herkes doluysa ne zaman boşalır?",
  sees: [
    "Talep özeti, modül, öncelik, müşteri ve tahmini süre girilir; metinden <b>teknik etiketler</b> (EPİAŞ, API, performans…) bulunur, yanlışı kapatılır",
    "<b>Puan ağırlığı</b> kaydırılır (varsayılan %40 uyum, %60 müsaitlik)",
    "Rahat kapasite 1,8 iş (Little Yasası) ayarlanır",
    "<b>Herkes Dolu</b> uyarısı: uyumlu kişi ile en erken boşalan kişi tarihleriyle yan yana",
  ],
  decides: ["Acilse en erken boşalana, değilse en uyumluya vermek", "İşin tahmini süresi: benzer 5 işin tipik değeri"],
  changed: ["Seçim kutuları ve düğmeler yenilendi", "Uygun tarih izne göre kayıyor", "Sağ-sol denge düzeltildi"],
  img: "atama-1", cap: "Atama Önerisi: form solda, öneri ve uyarı sağda.",
  say: "Burada 'ya biri izinliyse' sorusuna cevap var: izinli günler kapasiteyi düşürür, uygun tarih sonraki müsait güne kayar.",
});

screen({
  no: "2b", tag: "Atama Önerisi", title: "Puan Dökümü ve Neden Bu Kişi?",
  ask: "Bu puan nereden geliyor, hangi işlere ve becerilere dayanıyor?",
  sees: [
    "Aday sırası; her adayın <b>puan = uyum katkısı + müsaitlik katkısı</b> dökümü",
    "Kutucuklu ölçer: her kutucuk 1 iş, rahat kapasiteyi aşanlar <b>kırmızı</b>",
    "<b>Benzer işler ne kadar sürdü?</b> İlk dönüş 37 sa, analiz 15 sa, geliştirme 2,9 gün, test 32 sa",
    "Aday ayrıntısında: benzer işler (MDM no, % benzerlik, nedenleri), beceri eşleşmesi, takvim",
  ],
  decides: ["Hız puanına bakarak kişinin benzer işleri ne kadar hızlı bitirdiğini görmek (50 = ekiple aynı)"],
  changed: ["Neden Bu Kişi? içeriği (yeni)", "Uyum = geçmiş işler + beceri", "Gerekçe tek cümle"],
  img: "atama-2", cap: "Aday ayrıntısı: gerekçenin kanıtları.",
  say: "Karar şeffaf: hangi geçmiş işe benzediği MDM numarasıyla, hangi becerinin eşleştiği seviyesiyle yazıyor. 'Kara kutu' değil.",
});

screen({
  no: "3", tag: "Otomatik Atama", title: "İşler Havuzdan Kendiliğinden Dağılsın",
  ask: "Havuzdaki işleri seçmek yerine sistem atasa kime, hangi gerekçeyle atar?",
  sees: [
    "<b>15 iş</b> havuzda: 2 analist, 13 geliştirici havuzunda; 4'ü şimdi otomatik atanabilir",
    "Kapasiteye sığmayanlar <b>Kapasiteye Sığmadı</b> etiketiyle kimseye atanmaz (33 adam/gün sonraki sprinte)",
    "Satırda kişi, puan ve <b>Tümünü Otomatik Ata</b>; kişi elle değiştirilebilir",
    "Altta gerçek Jira'da çalışma yolu: Jira Automation + web isteği",
  ],
  decides: ["Otomatik kararı onaylamak ya da satırda kişiyi değiştirmek", "Kapasite aşımı uyarısına göre sprint kapsamı"],
  changed: ["İki sütunlu havuz", "Yeni düğmeler", "JQL kutusu kesilmiyor"],
  img: "havuz-1", cap: "Otomatik Atama: analist ve geliştirici havuzu.",
  say: "Eski yöntemde işi 'ilk fark eden' alıyordu. Burada sıra önce öncelik, sonra eskilik; seçimi aynı kural yapıyor.",
});

screen({
  no: "3b", tag: "Otomatik Atama", title: "Neden Bu Kişi? Yan Paneli",
  ask: "Sistem bu kişiyi neden seçti, hangi işe istinaden?",
  sees: [
    "Tek cümle sonuç + <b>üç pay</b>: geçmiş işler, teknik beceri, müsaitlik",
    "<b>Benzer İşler</b>: MDM-1110 %90 benzer (aynı modül, ortak konu: arayüz, grafik…)",
    "<b>Teknik Beceriler</b>: talebin konuları, kişide seviyesiyle ya da 'Yok'",
    "<b>Müsaitlik</b>: 10 günlük takvim şeridi (İ izin, T toplantı, E eğitim)",
    "Karar ve diğer adaylar",
  ],
  decides: ["Öneriye güvenip güvenmemek; beceri eşleşmiyorsa elle değiştirmek"],
  changed: ["Satır içi açılır kutu yerine sağdan panel", "Yapılandırılmış gerekçe (yeni)"],
  img: "havuz-neden", cap: "Neden Bu Kişi?: kanıtlı gerekçe.",
  say: "Bu panel 'neden bana değil de ona' sorusunun cevabı. Örnekte beceri %0 görünüyor; sistem bunu saklamıyor, açıkça yazıyor.",
});

screen({
  no: "4", tag: "Müşteri Hatırlatmaları", title: "Müşteriden Dönüş Bekleyen İşler",
  ask: "Hangi müşteri ne zaman uyarılmalı, hangi kayıt kapanmak üzere?",
  sees: [
    "<b>12 talep</b>: Süre Var 7, 1. Hatırlatma (7. gün) 2, 2. Hatırlatma (10. gün) 3, Son Gün 0",
    "Her satırda <b>halka</b> (kalan gün), öncelik, müşteri ve 7·10·14. gün adımları",
    "Aşamaya göre <b>filtre</b> ve dört ölçüte göre sıralama",
    "Satıra tıklayınca <b>e-posta taslağı</b>; Taslağı Kopyala (gönderim yok)",
  ],
  decides: ["Bugün kime hatırlatma gönderileceği", "Kapanışa kalan günü az olanı öne almak"],
  changed: ["Seçim kutusu, filtre çipleri", "Menüde rozet (5)", "Taslak kopyalama bildirimi"],
  img: "hatirlatmalar", cap: "Takip Listesi: kalan güne göre sıralı.",
  say: "Müşteri 14 gün dönmezse kayıt kapanıyor. Araç e-posta göndermez; canlıda aynı kural Jira Automation ile çalıştırılır (JQL örneği sayfada).",
});

screen({
  no: "5", tag: "Sprint Planı", title: "Sprint Panosu",
  ask: "Geliştirme akışı ve sprint ne durumda, kapasiteye kim yetişiyor?",
  sees: [
    "5 Jira sütunu: BACKLOG · IN PROGRESS · CODE REVIEW · IN TEST · CUSTOMER; satırlar <b>geliştirici şeritleri</b>",
    "Sayılar: planlanan 36,5 adam/gün, boş kapasite 4, fark <b>+32,6</b>, sığmayan <b>11 iş</b>",
    "Şerit başlığında kapasite çubuğu (Burak Tekin 15,5 / 16): aşan kutucuk kırmızı",
    "Öncelik, modül ve geliştirici filtresi",
  ],
  decides: ["İşlerin hangi geliştiriciye ve sütuna ait olduğu", "Kapasite aşımı nedeniyle neyin sonraki sprinte kalacağı"],
  changed: ["5 sütun (TO DO kalktı)", "<b>Sürükle-bırak</b>", "Tam ad (Burak Tekin)", "Kesilmeyen kartlar"],
  img: "sprint-pano", cap: "Sprint Panosu: şerit × sütun ızgarası.",
  say: "Kartı tutup başka sütuna ya da geliştiriciye bırakın; hedef hücre vurgulanır. Değişiklikler yalnızca sayfada durur, Jira'ya yazılmaz.",
});

screen({
  no: "5b", tag: "Sprint Planı", title: "Yan Panel, Toast ve Onay",
  ask: "Bir işin ayrıntısı ve taşımanın sonucu nedir?",
  sees: [
    "Karta ya da liste satırına tıklayınca <b>sağdan panel</b>: uyarılar, durum ve geliştirici değiştirme, bilgiler",
    "Uyarılar: kapasite aşımı, uzun bekleme, sığmadı, müşteri onayı, bu sayfada taşındı",
    "Taşıyınca <b>toast</b> ve <b>Geri Al</b>",
    "Kapasiteyi aşan taşımada <b>onay penceresi</b>; Sıfırla da onay ister",
  ],
  decides: ["Taşımayı yapmak ya da vazgeçmek", "Yanlış taşımayı Geri Al ile düzeltmek"],
  changed: ["Yan panel (yeni)", "Toast ve Geri Al (yeni)", "Onay pencereleri (yeni)"],
  img: "sprint-panel", cap: "MDM-1226: yan panelde ayrıntı.",
  say: "Telefon ve klavye için aynı işi kartın 'Yönet' menüsü yapar; sürükleme yalnızca fare içindir.",
});

screen({
  no: "5c", tag: "Sprint Planı", title: "İş Listesi (Jira Work List)",
  ask: "Panoyu değil listeyi tercih eden biri için sıralı, taranabilir görünüm.",
  sees: [
    "Satır kartları: anahtar, özet, durum, öncelik, süre, geliştirici, durumda geçen süre",
    "<b>Sırala</b> seçimi ve artan/azalan düğmesi",
    "Satıra tıklayınca aynı yan panel açılır",
    "Hiçbir genişlikte kesilen veri ve yatay kaydırma yok",
  ],
  decides: ["En çok bekleyen ya da en büyük işi bulup üstlenmek"],
  changed: ["Tablo yerine satır kartları", "Satır tıklayınca ayrıntı"],
  img: "sprint-liste", cap: "Liste görünümü.",
  say: "Pano ve liste aynı veriyi gösterir; hangisi daha rahatsa onu kullanın.",
});

screen({
  no: "6", tag: "Ekip", title: "Ekipte Kim Ne Yapıyor?",
  ask: "Kim müsait, kim dolu, kimin hangi konuda becerisi var?",
  sees: [
    "6 kişi: en müsait <b>Cem</b>; en dolu <b>Deniz</b> (kapasitenin 3,9 katı)",
    "Doluluk etiketi (Müsait · Dolu · Aşırı Yüklü), <b>hız puanı</b>, bitirdiği iş",
    "<b>Teknik beceriler</b> seviye noktalarıyla (●●● uzman)",
    "<b>Müsaitlik</b> şeridi: önümüzdeki 10 iş günü",
  ],
  decides: ["Yeni iş için uygun kişiyi hızla seçmek", "Beceri açığını görmek"],
  changed: ["Beceri ve müsaitlik bölümleri (yeni)", "Filtre ve sıralama", "Seçim kutuları"],
  img: "kadro-2", cap: "Ekip kartları: yük, beceri ve takvim bir arada.",
  say: "Beceri ve takvim verisi uydurma yer tutucudur; gerçekte Jira etiketlerinden ve ekip takviminden gelmelidir.",
});

screen({
  no: "7", tag: "Ekip Yükü", title: "Müsaitlik Takvimi",
  ask: "Önümüzdeki iki haftada kim hangi gün müsait?",
  sees: [
    "Tüm ekip tek tabloda: satırlar kişiler, sütunlar <b>10 iş günü</b>",
    "<b>İ</b> izin, <b>T</b> toplantı, <b>E</b> eğitim; renk tek başına değil harfle de söylenir",
    "Takvim kapasiteyi düşürür: Burak 20 → 16, Fatih 14 → 11,2 adam/gün",
    "Üstte uyarılar: 'Hiçbir Analist Yeni İş Alamıyor', 'Geliştirici Kapasitesi Yetmiyor'",
  ],
  decides: ["İzinli haftaya iş vermemek, sprint kapsamını buna göre daraltmak"],
  changed: ["Takvim tablosu (yeni)", "Kapasite takvime bağlandı", "Kırmızı kutucuklar"],
  img: "ekip-takvim", cap: "Ekip takvimi: izin ve eğitim günleri.",
  say: "Takvim sadece görünmüyor, hesaba giriyor: izinli günler kapasiteyi orantılı düşürüyor ve uygun tarihi öteliyor.",
});

screen({
  no: "7b", tag: "Ekip Yükü", title: "Analist Yükü ve Yükü Dağıt",
  ask: "Kim ne kadar dolu, yük nasıl dengelenir?",
  sees: [
    "Analist başına <b>kutucuklu ölçer</b> (her kutucuk 1 iş; kırmızı = rahat kapasite üstü)",
    "Her analist için <b>uygun tarih</b> (örnek: Cem D. 19 Kas, Deniz A. 7 Ara)",
    "<b>Yükü Dağıt</b>: şimdi Deniz 7 · Elif 4 · Ayşe 2 · Cem 1 (fark 6) → öneriler uygulanırsa 4 · 4 · 3 · 3 (fark 1)",
    "Önerilen taşımalar yeni sahibiyle uyum yüzdesiyle gösterilir",
  ],
  decides: ["Taşımayı ekip lideri onaylar; araç uygulamaz, önerir"],
  changed: ["Kutucuk renkleri düzeltildi", "Uyum beceriyi de içeriyor"],
  img: "ekip-analistler", cap: "Analistler ve Yükü Dağıt önerileri.",
  say: "Yük dağıtma kuralı basit: en yüklüden en az yükleye, yeni sahibiyle en uyumlu işi taşı; fark 2 işin altına inince dur.",
});

screen({
  no: "8", tag: "Statüler", title: "Statüler ve Bekleme Türleri",
  ask: "Bir iş hangi durumlardan geçer, her durumun sahibi kim, nerede ne kadar kalır?",
  sees: [
    "<b>Bir Talebin Yolculuğu</b>: 9 adım; her kartta Jira durumu, sahibi ve genelde kalma süresi",
    "<b>Üç bekleme türü</b>: Destek ● · Müşteri ▲ · Satış ◆ (renk + şekil)",
    "İki akış (Geliştirme Ekibi, Customer Desk) ve birleşik statü sözlüğü",
    "Öneriler ve veri setindeki uç durumlar",
  ],
  decides: ["Hangi durumda kimin sorumlu olduğu; hangi bekleme türünün azaltılacağı"],
  changed: ["Kart dili (kuyu + yükseltilmiş kart)", "Jira adları kesilmeden sarılıyor", "Hizalama"],
  img: "statuler", cap: "Statüler: yolculuk, sahip ve bekleme.",
  say: "Bu sayfa ortak dil kurar: 'bekliyor' derken kimin, hangi durumda beklediğini herkes aynı şekilde anlar.",
});

screen({
  no: "9", tag: "Talep Detayı", title: "Tek Bir Talep: Durum Zaman Çizelgesi",
  ask: "Bu iş hangi durumda ne kadar kaldı?",
  sees: [
    "Dört özet: <b>ilk dönüş</b>, çözüm süresi, toplam bekleme, tahmini iş süresi",
    "Her durumda geçen takvim süresi çubuklarla; en uzunu tam genişlik",
    "Bekleme sahibi renk ve şekille işaretli; <b>Şu An Burada</b> etiketi",
    "Talep numarasıyla ⌘K / Ctrl K arama ile ulaşılır",
  ],
  decides: ["Tek bir işin neden uzadığını bulmak"],
  changed: ["Kart diliyle yenilendi", "Uzun yolculukta sayfa dayanıklı"],
  img: "talep", cap: "MDM-1226: durumlar ve süreler.",
  say: "Atama kartlarındaki her MDM numarası buraya bağlanır; gerekçedeki işe tıklayınca zaman çizelgesini görürsünüz.",
});

screen({
  no: "10", tag: "Bildirimler", title: "Zil, Menü Rozetleri ve Toast",
  ask: "Beni ne zaman, neyle ilgili uyarıyor?",
  sees: [
    "Sağ üstte <b>zil</b> ve okunmamış sayısı (8): kapanış günü gelenler, 2. hatırlatma, kapasite yetmezliği, sığmayan işler",
    "Satıra tıklayınca ilgili sayfaya gider; okundu bilgisi tarayıcıda tutulur",
    "Menüde <b>sayı rozetleri</b>: Hatırlatmalar 5, Sprint Planı 11",
    "İşlem sonuçları <b>toast</b> ile (Geri Al'lı)",
  ],
  decides: ["Günün ilk bakışta önceliği: önce kapanış günü gelenler"],
  changed: ["Bildirim merkezi (yeni)", "Menü rozetleri (yeni)", "Toast (yeni)"],
  img: "bildirimler", cap: "Bildirim merkezi açık.",
  say: "Uyarılar veriden hesaplanır (sahte veri), ayrı bir sistem gerekmez; hesap tek yerde ve testli.",
});

// Algoritma
add(`
  <div class="head"><span class="tag">Algoritma</span><h1>Puan Nasıl Hesaplanıyor?</h1></div>
  <div class="flowbox">
    <div class="node"><h3>Talep</h3><p>Özet, modül, öncelik, müşteri, süre. Metinden <b>teknik etiketler</b> çıkar.</p></div>
    <div class="arrow">→</div>
    <div class="node"><h3>Uyum</h3><p><b>%70</b> geçmiş işler + <b>%30</b> teknik beceri</p></div>
    <div class="arrow">+</div>
    <div class="node"><h3>Müsaitlik</h3><p>1 − yük ÷ kapasite<br>(kapasite <b>takvime göre</b> düşer)</p></div>
    <div class="arrow">→</div>
    <div class="node strong"><h3>Puan</h3><p>100 × (<b>0,40</b> uyum + <b>0,60</b> müsaitlik)</p></div>
  </div>
  <div class="cols2">
    <div>
      <h3>Uyumun İçi</h3>
      ${li(["<b>Geçmiş işler:</b> kişinin yaptığı işlerden talebe en çok benzeyen 3'ünün ortalaması", "Benzerlik: modül %35 · teknik etiket %25 · metin %15 · süre %15 · müşteri %10", "<b>Beceri:</b> talebin her konusu için seviye ÷ 3 (temel 1, iyi 2, uzman 3), ortalaması"])}
      <h3>Kapasite</h3>
      ${li(["<b>Analist:</b> Little Yasası, günde 0,31 iş × tipik 5,8 gün ≈ <b>1,8 açık iş</b>", "<b>Geliştirici:</b> sprint başına adam/gün (Burak 20, Fatih 14); izin ve eğitim düşülür"])}
    </div>
    <div>
      <h3>Seçim Kuralı</h3>
      ${li(["Yeri olanlar (yük + 1 ≤ kapasite) arasından <b>en yüksek puan</b>", "Kimse yoksa <b>en erken boşalan</b>: en uyumluya yığılmaz", "Kapasiteye sığmayan iş <b>kimseye atanmaz</b>, sonraki sprinte kalır", "Her atamaya <b>gerekçe</b> yazılır"])}
      <div class="example"><b>Örnek: MDM-1226 → Burak Tekin</b><br>Geçmiş işler %87 · Teknik beceri %33 · Müsaitlik %25<br><span class="muted">Burak 2 gün izinli: kapasite 20 → 16 adam/gün.</span></div>
    </div>
  </div>
  <p class="say"><b>Söylenecek</b>Ağırlıklar (%40/%60) iş yükü dengesinin deneyimden önemli olduğu varsayımına dayanır; sayfadan değiştirilebilir. Sprint planı her zaman varsayılanı kullanır.</p>`, "algo");

// Değişiklikler
add(`
  <div class="head"><span class="tag">Yolculuk</span><h1>Bu Projede Neler Değişti?</h1></div>
  <div class="timeline">
    <div class="tl"><b>1 · Temel</b><p>Bekleme analizi, sahte veri, testler (17 Kasım)</p></div>
    <div class="tl"><b>2 · Karar Kuralları</b><p>Puan dökümü, %40/%60 ağırlık, sığmayan iş, rol ayrımı, Little kapasitesi, uygun tarih</p></div>
    <div class="tl"><b>3 · Otomasyon Ekranları</b><p>Otomatik Atama havuzu, Yükü Dağıt, Ekip, Sprint panosu, benzer iş süreleri, analiz belgesi</p></div>
    <div class="tl"><b>4 · Tasarım ve Kullanım</b><p>dev-starter dili, kompakt kartlar, Title Case, sade Türkçe, 5 sütunlu pano, Select/Button/grafik/simge, logo, favicon, paylaşım görseli, animasyon</p></div>
    <div class="tl"><b>5 · Etkileşim</b><p>Sürükle-bırak, yan panel, toast + Geri Al, onay pencereleri, bildirim merkezi, menü rozetleri</p></div>
    <div class="tl"><b>6 · Uyum ve Takvim</b><p>Teknik beceri, müsaitlik takvimi, Neden Bu Kişi?, Genel Bakış vitrini</p></div>
  </div>
  <div class="strip">Kalite: <b>126 otomatik test</b> · tür ve kod denetimi · tarayıcıda etkileşim betikleri · kurallar <b>CLAUDE.md</b> ve 4 proje skill'inde</div>
  <p class="say"><b>Söylenecek</b>Önce kural ve veri, sonra ekranlar, sonra kullanılabilirlik, en son projenin ayırt edici tarafı olan uyum ve takvim eklendi. Her aşama testle ve ekranda doğrulandı.</p>`);

// Önce / Sonra
add(`
  <div class="head"><span class="tag">Sonuç</span><h1>Sorundan Çözüme</h1></div>
  <table class="ba">
    <tr><th>Konu</th><th>Bugün (Havuzdan Seçim)</th><th>Talep Akış ile</th></tr>
    <tr><td>Atama</td><td>İlk fark eden ya da boşta olan alır</td><td>Sistem atar; <b>gerekçesi yazılı</b></td></tr>
    <tr><td>Uygunluk</td><td>Konuyu kimin yaptığı dikkate alınmaz</td><td>Geçmiş işler %70 + <b>teknik beceri</b> %30</td></tr>
    <tr><td>Yük</td><td>Kimse tek bakışta göremez</td><td>Kutucuklu ölçer, Ekip Yükü, <b>Yükü Dağıt</b></td></tr>
    <tr><td>Kapasite</td><td>Tanımlı değil, sonradan fark edilir</td><td>Analist 1,8 iş, geliştirici adam/gün; <b>takvime göre</b></td></tr>
    <tr><td>Sığmayan iş</td><td>Aşım sonradan anlaşılır</td><td>Kimseye atanmaz, ayrı şerit, önerilen kişi</td></tr>
    <tr><td>Bekleme</td><td>Ölçülmüyor</td><td>Üç bekleme türü, durum süreleri, zaman çizelgesi</td></tr>
    <tr><td>Müşteri beklemesi</td><td>Elle takip</td><td>7·10·14. gün aşamaları, taslak, bildirim</td></tr>
    <tr><td>Karar şeffaflığı</td><td>Yok</td><td><b>Neden Bu Kişi?</b>: benzer işler, beceri, takvim</td></tr>
  </table>
  <div class="quote">Cevap: <b>işi uygun kişiye, uygun yükle, nedenini yazarak sistem atar; bekleme ve yük her an görünür.</b></div>
  <p class="say"><b>Söylenecek</b>Kapanışı bu tabloyla yapın: her satır, açılıştaki sorunlardan birine karşılık geliyor.</p>`);

// Sınırlar
add(`
  <div class="head"><span class="tag">Dürüstlük</span><h1>Sınırlar ve Sıradaki Adımlar</h1></div>
  <div class="cols2">
    <div>
      <h3>Sınırlar</h3>
      ${li(["Veri <b>sahte</b>; sonuçlar gerçek bulgu değil", "Jira'ya <b>yazmaz</b>; değişiklikler yalnızca sayfada durur", "<b>Beceri ve takvim uydurma</b> yer tutucu; soyadlar ve unvanlar da", "Küçük geçmiş kümesi, basit benzerlik ölçüsü; hız puanı rastgele veriye dayanır", "Sprint planı açgözlü yerleştirme; en iyi çözümü garanti etmez", "Vardiya, yarım gün izin ve iş bağımlılıkları yok; analist kapasitesi tahmin"])}
    </div>
    <div>
      <h3>Sıradaki Adımlar</h3>
      ${li(["Mentorla kuralları doğrulamak: 14 gün, %40/%60, kapasite tanımı", "Gerçek Jira'dan <b>okuma</b>, sonra Jira Automation ile yazma (yolu belgelendi)", "Beceriyi Jira bileşen/etiket geçmişinden, takvimi ekip takviminden almak", "Pilot: tek ekiple dene, <b>ölçüt</b> belirle (ilk dönüş süresi, yük farkı)", "Gerçek veride hız puanı için kişi başı ≥ 3 benzer iş"])}
    </div>
  </div>
  <p class="say"><b>Söylenecek</b>Sınırları kendiniz söyleyin: bu bir kavram kanıtıdır. Kurallar ve ekranlar hazır; gerçek veriye bağlanması bir sonraki adım.</p>`);

// Demo akışı
add(`
  <div class="head"><span class="tag">Sunum</span><h1>5 Dakikalık Demo Akışı</h1></div>
  <ol class="demo">
    <li><b>Genel Bakış</b>: "Bekleme 5,5 kat arttı" → aşağıda <b>Otomatik Atama ve Uyum</b> bölümü.</li>
    <li><b>Atama Önerisi</b>: talep metnini değiştir, etiketler değişsin; <b>Herkes Dolu</b> uyarısını göster.</li>
    <li><b>Neden Bu Kişi?</b>: benzer işler, beceri, takvim şeridi.</li>
    <li><b>Otomatik Atama</b>: Tümünü Otomatik Ata; sığmayan işe dikkat çek.</li>
    <li><b>Ekip Yükü</b>: takvim tablosu, kırmızı kutucuklar, <b>Yükü Dağıt</b>.</li>
    <li><b>Sprint Planı</b>: kartı sürükle, toast + Geri Al; yan panel; kapasiteyi aşan taşımada onay.</li>
    <li><b>Müşteri Hatırlatmaları</b>: 7·10·14 günlük kural ve taslak.</li>
  </ol>
  <div class="strip">İpucu: sunumdan önce <b>npm run dev</b> açın; <b>Ctrl K</b> ile herhangi bir talebe (ör. 1226) anında gidebilirsiniz.</div>
  <p class="say"><b>Söylenecek</b>Demoda her tıklamada "neden" sorusunun cevabını gösterin: sistemin gücü karar vermesi değil, kararını açıklaması.</p>`);

// Sorular
add(`
  <div class="head"><span class="tag">Hazırlık</span><h1>Olası Sorular ve Cevaplar</h1></div>
  <div class="qa">
    <div><b>Veri gerçek mi?</b><p>Hayır, sahte ve sabit tohumlu. Aracın nasıl çalıştığını gösterir.</p></div>
    <div><b>Jira'ya yazıyor mu?</b><p>Hayır. Jira Automation + web isteğiyle bağlanması belgelendi.</p></div>
    <div><b>Neden %40 / %60?</b><p>İş yükü dengesi deneyimden önemli (BR-05). Sayfadan ayarlanır.</p></div>
    <div><b>Atama yanlışsa?</b><p>Satırda kişi elle değiştirilir; araç öneri sunar, karar ekip liderindedir.</p></div>
    <div><b>Kapasite nereden?</b><p>Analist: Little Yasası (0,31 × 5,8 ≈ 1,8 iş). Geliştirici: sprint başına adam/gün varsayımı.</p></div>
    <div><b>Beceri ve takvim nereden?</b><p>Uydurma yer tutucu. Gerçekte Jira etiketleri ve ekip takvimi.</p></div>
    <div><b>Sığmayan iş ne olur?</b><p>Kimseye atanmaz; sonraki sprinte kalır, en uygun kişi önerilir.</p></div>
    <div><b>Test edildi mi?</b><p>126 otomatik test, tür ve kod denetimi, tarayıcıda etkileşim betikleri.</p></div>
  </div>
  <p class="say"><b>Söylenecek</b>Bilmediğiniz bir sayıyı uydurmayın: analiz belgesi (docs/analiz.md) bütün kuralların gerekçesini taşır.</p>`);

const css = `
@font-face{font-family:"ManropeHead";font-weight:800;src:url("../../assets/manrope-latin-800.woff") format("woff");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:"ManropeHead";font-weight:800;src:url("../../assets/manrope-latin-ext-800.woff") format("woff");unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1EFF,U+2020,U+20A0-20AB,U+20AD-20CF,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:"ManropeHead";font-weight:700;src:url("../../assets/manrope-latin-700.woff") format("woff");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:"ManropeHead";font-weight:700;src:url("../../assets/manrope-latin-ext-700.woff") format("woff");unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1EFF,U+2020,U+20A0-20AB,U+20AD-20CF,U+2113,U+2C60-2C7F,U+A720-A7FF}
@page{size:1280px 720px;margin:0}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#e9edf2}
body{font-family:"Segoe UI",system-ui,-apple-system,sans-serif;color:#525252;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.slide{position:relative;width:1280px;height:720px;overflow:hidden;background:#fff;padding:34px 48px 52px;page-break-after:always;break-after:page;margin:0 auto}
@media screen{.slide{margin:16px auto;box-shadow:0 4px 24px rgba(0,0,0,.12)}}
.slide::before{content:"";position:absolute;inset:0 0 auto 0;height:6px;background:linear-gradient(90deg,#0d74c4,#3aa9ff)}
h1{font-family:ManropeHead,"Segoe UI",sans-serif;font-weight:800;font-size:34px;letter-spacing:-.02em;line-height:1.1;color:#0a0a0a;margin:6px 0 0}
h2{font-family:ManropeHead,"Segoe UI",sans-serif;font-weight:800;font-size:22px;color:#0a0a0a;margin:0 0 4px}
h3{font-family:ManropeHead,"Segoe UI",sans-serif;font-weight:700;font-size:14.5px;color:#0a0a0a;margin:14px 0 6px}
.head{margin-bottom:12px}
.tag{display:inline-block;background:#e6f1fb;color:#0c69b1;font-size:12.5px;font-weight:600;border-radius:999px;padding:3px 11px}
.lead{font-size:16.5px;line-height:1.45;margin:8px 0 14px;max-width:1000px}
p{margin:0}
ul{margin:0;padding-left:18px}
li{margin:0 0 5px;font-size:14px;line-height:1.38}
b{color:#0a0a0a}
.muted{color:#6b6b6b}
footer{position:absolute;left:48px;right:48px;bottom:14px;display:flex;justify-content:space-between;font-size:11.5px;color:#8a8a8a}
.cols{display:grid;grid-template-columns:470px 1fr;gap:30px;align-items:start}
.cols2{display:grid;grid-template-columns:1fr 1fr;gap:36px}
.left h3:first-of-type{margin-top:8px}
.left li{font-size:15px;line-height:1.4}
.left h3{font-size:15.5px}
.algo li{font-size:16.5px;line-height:1.45;margin-bottom:8px}
.algo .node{font-size:15px}
.algo h3{font-size:17px;margin-top:18px}
.algo .example{font-size:16px}
.ask{background:#f3f7fb;border-radius:10px;padding:9px 12px;font-size:14px;line-height:1.35;color:#0a0a0a}
.ask b{display:block;font-size:11.5px;letter-spacing:.06em;text-transform:uppercase;color:#0c69b1;margin-bottom:2px}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chips span{background:#eef1f5;border-radius:8px;padding:3px 9px;font-size:12.5px;color:#333}
.right{margin:0}
.right img{width:100%;border-radius:12px;border:1px solid #d8dee6;box-shadow:0 6px 22px rgba(0,0,0,.14);display:block}
figcaption{margin-top:7px;font-size:12px;color:#6b6b6b;text-align:center}
.say{position:absolute;left:48px;right:48px;bottom:36px;background:#f6f7f9;border-left:4px solid #0d74c4;border-radius:6px;padding:7px 12px;font-size:12.5px;line-height:1.35;color:#444}
.say b{margin-right:8px;color:#0c69b1;font-size:11.5px;letter-spacing:.05em;text-transform:uppercase}
.grid4{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:14px}
.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-bottom:14px}
.card{background:#f6f7f9;border-radius:14px;padding:16px 16px 14px}
.card h3{margin-top:0}
.card p{font-size:14px;line-height:1.42}
.card.big{padding:20px}
.quote{background:#0d74c4;color:#fff;border-radius:12px;padding:14px 18px;font-size:17px;line-height:1.35;margin-top:6px}
.quote b{color:#fff}
.strip{background:#f3f7fb;border:1px solid #d6e6f5;border-radius:12px;padding:12px 16px;font-size:15px;line-height:1.4}
table{border-collapse:collapse;width:100%}
.rules td{font-size:13px;padding:5.5px 8px;border-bottom:1px solid #e6e9ee;line-height:1.3}
.rules td:first-child{font-weight:700;color:#0c69b1;width:62px;white-space:nowrap}
.ba th{background:#0d74c4;color:#fff;text-align:left;font-size:13.5px;padding:8px 12px}
.ba td{font-size:14px;padding:9px 12px;border-bottom:1px solid #e6e9ee;vertical-align:top}
.ba td:first-child{font-weight:700;color:#0a0a0a;width:170px}
.ba{margin-bottom:12px}
.flow{font-size:14px;line-height:1.5}
.flowbox{display:flex;align-items:stretch;gap:10px;margin:10px 0 8px}
.node{flex:1;background:#f6f7f9;border-radius:12px;padding:12px 14px;font-size:13.5px;line-height:1.4}
.node h3{margin:0 0 4px;font-size:15px}
.node.strong{background:#0d74c4;color:#fff}.node.strong h3,.node.strong b{color:#fff}
.arrow{align-self:center;font-size:24px;color:#0c69b1;font-weight:700}
.example{background:#f3f7fb;border:1px solid #d6e6f5;border-radius:10px;padding:10px 14px;font-size:14px;line-height:1.5;margin-top:10px}
.timeline{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:14px}
.tl{background:#f6f7f9;border-radius:12px;padding:12px 14px}
.tl b{display:block;margin-bottom:4px;font-size:14.5px}
.tl p{font-size:13px;line-height:1.4}
.demo{margin:6px 0 14px;padding-left:22px}
.demo li{font-size:15px;line-height:1.45;margin-bottom:9px}
.qa{display:grid;grid-template-columns:1fr 1fr;gap:10px 22px}
.qa div{background:#f6f7f9;border-radius:10px;padding:10px 14px}
.qa b{font-size:14.5px}.qa p{font-size:13.5px;line-height:1.4;margin-top:3px}
.cover-slide{background:linear-gradient(135deg,#f3f9ff 0%,#dcedff 100%)}
.cover{height:100%;display:flex;flex-direction:column;justify-content:center;padding-bottom:30px}
.cover .logo{width:88px;height:88px;margin-bottom:22px}
.cover h1{font-size:68px}
.cover h2{font-size:28px;color:#0c69b1;margin:10px 0 24px}
.cover .big{font-size:22px;color:#0a0a0a;max-width:760px;line-height:1.35}
.cover .small{margin-top:30px;font-size:14px;color:#6b6b6b}
.cover-slide footer{display:none}
`;

const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Talep Akış: Sunum</title><style>${css}</style></head><body>${slides.join("\n")}</body></html>`;
const htmlPath = resolve(here, "sunum.html");
const pdfPath = resolve(here, "Talep-Akis-Sunum.pdf");
writeFileSync(htmlPath, html);
execFileSync(chrome, ["--headless=new", "--disable-gpu", "--no-pdf-header-footer", `--print-to-pdf=${pdfPath}`, "--virtual-time-budget=8000", pathToFileURL(htmlPath).href], { stdio: "ignore" });
console.log(`${n} sayfa -> ${pdfPath}`);
