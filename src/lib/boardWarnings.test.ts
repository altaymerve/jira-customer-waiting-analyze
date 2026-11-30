import { describe, expect, it } from "vitest";
import { cardWarnings, checkMove, type LaneLoad, type WarnInput } from "./boardWarnings";

const lane = (over: Partial<LaneLoad> = {}): LaneLoad => ({ fullName: "Burak Tekin", capacity: 20, load: 12, added: 7.5, ...over });
const card = (over: Partial<WarnInput> = {}): WarnInput => ({
  key: "MDM-1", unplaced: false, suggestion: null, waitedHours: 10, awaitingCustomer: false, lane: lane(), ...over,
});

describe("kart uyarıları", () => {
  it("kapasite içindeyse ve sorun yoksa uyarı yok", () => {
    expect(cardWarnings(card())).toEqual([]);
  });

  it("kapasite aşımı kritik, en başta ve adam/gün yazar", () => {
    const w = cardWarnings(card({ lane: lane({ load: 19.5, added: 7 }), waitedHours: 200 }));
    expect(w[0]).toMatchObject({ id: "kapasite", tone: "critical" });
    expect(w[0].text).toContain("26,5 / 20 adam/gün");
    expect(w.map((x) => x.id)).toEqual(["kapasite", "bekleme"]);
  });

  it("tam kapasitede aşım sayılmaz", () => {
    expect(cardWarnings(card({ lane: lane({ load: 12.5, added: 7.5 }) }))).toEqual([]);
  });

  it("sığmayan iş önerilen kişiyi söyler, öneri yoksa söylemez", () => {
    const a = cardWarnings(card({ lane: undefined, unplaced: true, suggestion: "Fatih Mutlu" }))[0];
    expect(a.text).toContain("En uygun kişi: Fatih Mutlu.");
    const b = cardWarnings(card({ lane: undefined, unplaced: true }))[0];
    expect(b.text).not.toContain("En uygun");
  });

  it("bekleme uyarısı bir haftada başlar ve gün sayısını tam yazar", () => {
    expect(cardWarnings(card({ waitedHours: 167 }))).toEqual([]);
    expect(cardWarnings(card({ waitedHours: 168 }))[0].text).toBe("Bu durumda 7 gündür bekliyor.");
    expect(cardWarnings(card({ waitedHours: 540 }))[0].text).toContain("22 gündür");
  });

  it("müşteri onayı ve taşınma bilgi olarak, en sonda", () => {
    const w = cardWarnings(card({ awaitingCustomer: true, moved: { from: "BACKLOG", to: "IN PROGRESS" } }));
    expect(w.map((x) => x.id)).toEqual(["musteri", "tasindi"]);
    expect(w[1].text).toContain("BACKLOG → IN PROGRESS");
  });
});

describe("taşıma kontrolü", () => {
  it("aynı geliştiricide durum değiştirmek onay istemez", () => {
    expect(checkMove({ sameLane: true, effort: 30, target: lane() }).needsConfirm).toBe(false);
  });

  it("sığıyorsa onay istemez, sığmıyorsa ister ve sonucu söyler", () => {
    const ok = checkMove({ sameLane: false, effort: 0.5, target: lane() });
    expect(ok).toMatchObject({ needsConfirm: false, after: 20, capacity: 20 });
    const no = checkMove({ sameLane: false, effort: 4, target: lane() });
    expect(no).toMatchObject({ needsConfirm: true, after: 23.5, capacity: 20 });
  });

  it("zaten dolu kişiye iş eklemek onay ister", () => {
    expect(checkMove({ sameLane: false, effort: 0.5, target: lane({ load: 20, added: 0 }) }).needsConfirm).toBe(true);
  });

  it("sığmayan şerit hedefse (kapasite yok) onay istemez", () => {
    expect(checkMove({ sameLane: false, effort: 5, target: undefined }).needsConfirm).toBe(false);
  });
});
