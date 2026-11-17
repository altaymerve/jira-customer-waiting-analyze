export const PRIORITIES = ["Highest", "High", "Medium", "Low", "Lowest"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const MODULES = [
  "Dashboard",
  "Haberleşme Ünitesi Yönetimi",
  "Portal Yönetimi",
  "Entegrasyonlar",
] as const;
export type ModuleName = (typeof MODULES)[number];

export const CUSTOMERS = ["EDAŞ-A", "EDAŞ-B", "EDAŞ-C", "EDAŞ-D", "EDAŞ-E"] as const;
export type Customer = (typeof CUSTOMERS)[number];

export type StatusName =
  | "Waiting for Support"
  | "In Analyze"
  | "Waiting for Customer"
  | "Customer Signature"
  | "Waiting For Power"
  | "Backlog"
  | "Ready For Development"
  | "In Development"
  | "Ready For Test"
  | "In Test"
  | "Customer Test"
  | "Waiting For Prod"
  | "Done"
  | "Cancelled";

export interface Transition {
  from: StatusName | null;
  to: StatusName;
  /** epoch ms */
  at: number;
}

export interface Ticket {
  key: string;
  summary: string;
  module: ModuleName;
  customer: Customer;
  priority: Priority;
  /** adam/gün */
  effortDays: number;
  /** "kapsamlı iş" mi? (ücret teklifi gerektirir) */
  scoped: boolean;
  tags: string[];
  /** epoch ms */
  created: number;
  assignee: string | null;
  transitions: Transition[];
}

export interface Person {
  id: string;
  name: string;
  modules: ModuleName[];
  /** sprint başına adam/gün kapasite */
  capacityDays: number;
}

export interface EdgeCase {
  key: string;
  note: string;
}

export interface Dataset {
  nowMs: number;
  tickets: Ticket[];
  people: Person[];
  edgeCases: EdgeCase[];
}
