import type { StatusName } from "./types";

export type Kind = "wait" | "work" | "queue" | "done";
/** Beklemenin kimin kontrolünde olduğu. Çalışma/sıra durumları "Ekip". */
export type Group = "Destek" | "Müşteri" | "Satış" | "Ekip";

export interface StatusInfo {
  name: StatusName;
  tr: string;
  kind: Kind;
  group: Group;
  desc: string;
}

export const STATUS_INFO: Record<StatusName, StatusInfo> = {
  "Waiting for Support": { name: "Waiting for Support", tr: "Destek bekleniyor", kind: "wait", group: "Destek", desc: "Talep açıldı, destek ekibinin ele almasını bekliyor." },
  "In Analyze": { name: "In Analyze", tr: "Analizde", kind: "work", group: "Ekip", desc: "Analist ihtiyacı netleştiriyor; işin kapsamını ve ne kadar süreceğini çıkarıyor." },
  "Waiting for Customer": { name: "Waiting for Customer", tr: "Müşteri yanıtı bekleniyor", kind: "wait", group: "Müşteri", desc: "Müşteriden bilgi ya da yanıt bekleniyor. 14 gün dönülmezse kayıt kapanır." },
  "Waiting For Power": { name: "Waiting For Power", tr: "Satış onayı bekleniyor", kind: "wait", group: "Satış", desc: "Ücret teklifi satışta; onay ve ödeme bekleniyor." },
  "Customer Signature": { name: "Customer Signature", tr: "Müşteri onayı (imza)", kind: "wait", group: "Müşteri", desc: "İşin süresi ve ücreti müşteriye iletildi, onay (imza) bekleniyor." },
  Backlog: { name: "Backlog", tr: "Backlog", kind: "queue", group: "Ekip", desc: "İş alındı ama ne zaman yapılacağı belirsiz." },
  "Ready For Development": { name: "Ready For Development", tr: "Geliştirmeye hazır", kind: "queue", group: "Ekip", desc: "Analiz bitti; geliştirmeye başlanabilir." },
  "In Development": { name: "In Development", tr: "Geliştiriliyor", kind: "work", group: "Ekip", desc: "Şu an geliştiriliyor." },
  "Ready For Test": { name: "Ready For Test", tr: "Teste hazır", kind: "queue", group: "Ekip", desc: "Geliştirme bitti, test bekliyor." },
  "In Test": { name: "In Test", tr: "Testte", kind: "work", group: "Ekip", desc: "Ekip içi test yapılıyor." },
  "Customer Test": { name: "Customer Test", tr: "Müşteri testi", kind: "wait", group: "Müşteri", desc: "Müşteri kabul testi yapıyor." },
  "Waiting For Prod": { name: "Waiting For Prod", tr: "Canlı onayı bekleniyor", kind: "wait", group: "Müşteri", desc: "Testten geçti, canlıya geçiş onayı bekleniyor." },
  Done: { name: "Done", tr: "Tamamlandı", kind: "done", group: "Ekip", desc: "Tamamlandı." },
  Cancelled: { name: "Cancelled", tr: "İptal", kind: "done", group: "Ekip", desc: "İptal oldu (ör. müşteri 14 gün dönmedi)." },
};

export const ALL_STATUSES = Object.keys(STATUS_INFO) as StatusName[];

export const isTerminal = (s: StatusName) => STATUS_INFO[s].kind === "done";

/** Müşteri kontrolündeki durumlar: 14 gün kuralı ve hatırlatmalar bunlara uygulanır. */
export const CUSTOMER_STATUSES: StatusName[] = [
  "Waiting for Customer",
  "Customer Signature",
  "Customer Test",
  "Waiting For Prod",
];

export const GROUPS: Group[] = ["Destek", "Müşteri", "Satış", "Ekip"];

/**
 * BR-02: analistin yükü (açık iş SAYISI) bu durumlardaki işlerden oluşur. Müşteri yanıtı bekleyen iş de dahildir,
 * çünkü analist yanıt gelmeden işi kapatamaz.
 *
 * Kullanıcının verdiği ad → sahte verideki durum:
 *   Waiting for customer → Waiting for Customer   (birebir)
 *   Waiting for support  → Waiting for Support    (birebir)
 *   Analiz               → In Analyze             (birebir)
 *   In Test              → In Test                (birebir)
 *   Ready for Prod Test  → Waiting For Prod       (karşılığı yok; en yakını, onaylandı)
 *   Production Test      → Customer Test          (karşılığı yok; en yakını, onaylandı)
 * Ek: Customer Signature (müşteri efor onayı) da müşteri beklemesi olduğu için sayılır.
 * Sayılmaz: Waiting For Power (satışta), Backlog, geliştirme durumları, Done, Cancelled.
 */
export const ANALYST_STATUSES: StatusName[] = [
  "Waiting for Support",
  "Waiting for Customer",
  "In Analyze",
  "In Test",
  "Waiting For Prod",
  "Customer Test",
  "Customer Signature",
];

/**
 * BR-03: geliştiricinin yükü (adam/gün) bu durumlardaki işlerden oluşur. Değer, efor × kalan iş oranıdır.
 *   In Progress → In Development   (eşdeğer)        kalan oran 0,3
 *   Code Review → Ready For Test   (karşılığı yok; en yakını, onaylandı)  kalan oran 0,1
 * "Waiting for developers" = Ready For Development / Backlog, yani Sprint Planı'nın aday havuzu. Yüke SAYILMAZ:
 * sayılırsa planlanacak işler kapasiteden iki kez düşülmüş olur.
 */
export const DEVELOPER_REMAINING: Partial<Record<StatusName, number>> = {
  "In Development": 0.3,
  "Ready For Test": 0.1,
};

/** Jira'daki iki ayrı akış (kullanıcının notlarından). */
export const DEV_BOARD: { name: string; desc: string }[] = [
  { name: "Backlog", desc: "İşin alındığı ama ne zaman yapılacağı belirsiz." },
  { name: "Ready For Development", desc: "Bu sprint geliştirilecek; geliştirmek için beklenen bir şey yok." },
  { name: "In Development", desc: "Şu an geliştiriliyor." },
  { name: "Ready For Test", desc: "Geliştirme bitti, test bekliyor." },
  { name: "In Test", desc: "Test ediliyor." },
  { name: "Done", desc: "Tamamlandı." },
  { name: "Cancelled", desc: "İptal oldu." },
];

export const CUSTOMER_DESK: { name: string; desc: string }[] = [
  { name: "Backlog", desc: "Yapılacak ama süresi belirsiz." },
  { name: "In Analyze", desc: "İşin yapılabilmesi için planlama süreci." },
  { name: "Ready For Development", desc: "Analiz bitti, iş yapılmaya hazır." },
  { name: "In Development", desc: "Geliştirme yapılıyor." },
  { name: "Customer Signature", desc: "Müşteriden süre ve ücret onayı." },
  { name: "Customer Test", desc: "Müşteri testi." },
  { name: "Waiting For Prod", desc: "Testten geçti, canlıya geçme onayı." },
  { name: "Done", desc: "Tamamlandı." },
];
