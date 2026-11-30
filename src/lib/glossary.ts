/**
 * Ekrandaki terimlerin tek, sade Türkçe tanımı. Aynı terim her sayfada aynı sözle anlatılır.
 * Yeni bir terim eklerken: önce gündelik Türkçe karşılığını ara, yazılım jargonunu yalnızca parantez içinde an.
 */
export const GLOSSARY = {
  uzerinde: {
    term: "Şu an üzerinde",
    meaning:
      "Kişinin üstlendiği ve henüz bitirmediği işler. Analistlerde iş sayısı olarak (ör. 7 iş), geliştiricilerde işin kalan kısmı iş günü olarak (ör. 12 iş günü) sayılır.",
  },
  kapasite: {
    term: "Rahatça taşıyabileceği (kapasite)",
    meaning:
      "Kişinin sıkışmadan aynı anda taşıyabileceği iş miktarı. Analistte geçmiş hızdan hesaplanır (yaklaşık 1,8 iş); geliştiricide sprint başına iş günüdür.",
  },
  isGunu: {
    term: "İş günü",
    meaning:
      "Bir kişinin bir günde yapabileceği iş miktarı. 5 iş günlük bir iş, tek kişi için yaklaşık bir hafta demektir. Yazılım dünyasında buna “adam/gün” de denir.",
  },
  doluluk: {
    term: "Doluluk",
    meaning:
      "Üzerindeki işin, rahatça taşıyabileceğine oranı. %100 tam dolu demektir; %389, kapasitesinin yaklaşık 4 katı iş var demektir.",
  },
  ortanca: {
    term: "Ortanca",
    meaning:
      "Süreleri küçükten büyüğe dizince ortada kalan değer. Birkaç çok uzun işin sonucu şişirmesini engeller; “genelde ne kadar sürer?” sorusunun cevabıdır.",
  },
  uyum: {
    term: "Uyum",
    meaning:
      "Kişinin daha önce bitirdiği işlerden yeni işe en çok benzeyen üçünün ortalama benzerliği. “Bu konuyu daha önce yaptı mı?” sorusuna cevap verir.",
  },
  musaitlik: {
    term: "Müsaitlik",
    meaning: "Kişinin ne kadar boşta olduğu: üzerindeki iş azsa yüksek, kapasitesini aşmışsa sıfırdır.",
  },
  puan: {
    term: "Puan",
    meaning:
      "Uyum ve müsaitliğin birleşimi (varsayılan %40 uyum, %60 müsaitlik). Puan yükseldikçe işi o kişiye vermek daha uygundur.",
  },
  ilkDonus: {
    term: "İlk dönüş",
    meaning: "Talep açıldıktan sonra destek ekibinin işi ilk ele almasına kadar geçen süre. Müşterinin “sesim duyuldu mu?” sorusunun cevabıdır.",
  },
  cozum: {
    term: "Çözüm süresi",
    meaning: "Talebin açıldığı günden tamamlandığı güne kadar geçen toplam süre; beklemeler dâhildir.",
  },
  bekleme: {
    term: "Bekleme",
    meaning: "İşin destek ekibinin, müşterinin ya da satışın yanıtını beklediği süre. Bu sürede kimse işi ilerletmez.",
  },
  hiz: {
    term: "Hız puanı",
    meaning: "Kişinin benzer işleri ekibin ortancasına göre ne kadar hızlı bitirdiği. 50 = ekiple aynı hız, yüksek = daha hızlı.",
  },
  havuz: {
    term: "Havuz",
    meaning:
      "Henüz kimsenin üstlenmediği işlerin bekleme yeri. Bugün işler havuzdan kişilerce seçiliyor; burada seçimi sistem yapıyor.",
  },
  uygunTarih: {
    term: "Uygun tarih",
    meaning:
      "Herkes doluyken bir kişinin yeni iş alabileceği tahmini gün. Analistlerin geçmişteki bitirme hızına göre hesaplanır, kesin değildir.",
  },
  sprint: {
    term: "Sprint",
    meaning: "Ekibin belirli bir süre (genelde iki hafta) içinde yapmayı üstlendiği iş dilimi.",
  },
  backlog: {
    term: "Backlog",
    meaning: "Yapılacak ama ne zaman yapılacağı belli olmayan işlerin listesi.",
  },
} as const;

export type GlossaryKey = keyof typeof GLOSSARY;
