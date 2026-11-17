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
  "In Analyze": { name: "In Analyze", tr: "Analizde", kind: "work", group: "Ekip", desc: "İş analisti ihtiyacı netleştiriyor, kapsam ve efor çıkarıyor." },
  "Waiting for Customer": { name: "Waiting for Customer", tr: "Müşteri yanıtı bekleniyor", kind: "wait", group: "Müşteri", desc: "Müşteriden bilgi ya da yanıt bekleniyor. 14 gün dönülmezse kayıt kapanır." },
  "Customer Signature": { name: "Customer Signature", tr: "Müşteri efor onayı", kind: "wait", group: "Müşteri", desc: "Efor/ücret tahmini müşteriye gitti, imza bekleniyor." },
  "Waiting For Power": { name: "Waiting For Power", tr: "Satış onayı bekleniyor", kind: "wait", group: "Satış", desc: "Ücret teklifi satışta; onay ve ödeme bekleniyor." },
  Backlog: { name: "Backlog", tr: "Backlog", kind: "queue", group: "Ekip", desc: "İş alındı ama ne zaman yapılacağı belirsiz." },
  "Ready For Development": { name: "Ready For Development", tr: "Geliştirmeye hazır", kind: "queue", group: "Ekip", desc: "Analiz bitti; geliştirmeyi bekleyen bir şey yok." },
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
  { name: "Customer Signature", desc: "Müşteriden efor onayı." },
  { name: "Customer Test", desc: "Müşteri testi." },
  { name: "Waiting For Prod", desc: "Testten geçti, canlıya geçme onayı." },
  { name: "Done", desc: "Tamamlandı." },
];
