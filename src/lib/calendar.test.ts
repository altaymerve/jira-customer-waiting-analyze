import { describe, expect, it } from "vitest";
import {
  adjustCapacity, agenda, availabilitySentence, capacityFactor, isWorkday, nextFreeDay, offDays, offOn, shiftWait, workdaysFrom,
} from "./calendar";
import type { TimeOff } from "./types";

// 17 Kasım 2026 Salı
const NOW = Date.parse("2026-11-17T06:00:00Z");
const off = (from: string, to: string, kind: TimeOff["kind"] = "izin", label = "Yıllık izin"): TimeOff => ({ from, to, kind, label });

describe("takvim", () => {
  it("hafta sonu iş günü değildir", () => {
    expect(isWorkday(Date.parse("2026-11-21T10:00:00Z"))).toBe(false); // Cumartesi
    expect(isWorkday(Date.parse("2026-11-22T10:00:00Z"))).toBe(false); // Pazar
    expect(isWorkday(Date.parse("2026-11-23T10:00:00Z"))).toBe(true);
  });

  it("pencere bugünden başlayan 10 iş günüdür ve hafta sonunu atlar", () => {
    const days = workdaysFrom(NOW).map((ms) => new Date(ms).toISOString().slice(0, 10));
    expect(days).toHaveLength(10);
    expect(days[0]).toBe("2026-11-17");
    expect(days).not.toContain("2026-11-21");
    expect(days[4]).toBe("2026-11-23"); // 17, 18, 19, 20 sonra Pazartesi
    expect(days.at(-1)).toBe("2026-11-30");
  });

  it("hafta sonu başlayan günde pencere Pazartesi'den başlar", () => {
    expect(new Date(workdaysFrom(Date.parse("2026-11-21T10:00:00Z"))[0]).toISOString().slice(0, 10)).toBe("2026-11-23");
  });

  it("takvimi olmayan kişi her gün müsait", () => {
    expect(offDays({}, NOW)).toBe(0);
    expect(capacityFactor({}, NOW)).toBe(1);
    expect(adjustCapacity(20, {}, NOW)).toBe(20);
    expect(agenda({}, NOW).every((d) => d.state === "musait")).toBe(true);
  });

  it("izinli gün sayılır, uçlar dahildir, kapasite oranında düşer", () => {
    const p = { calendar: [off("2026-11-23", "2026-11-24")] };
    expect(offOn(p, Date.parse("2026-11-23T08:00:00Z"))?.label).toBe("Yıllık izin");
    expect(offOn(p, Date.parse("2026-11-25T08:00:00Z"))).toBeUndefined();
    expect(offDays(p, NOW)).toBe(2);
    expect(capacityFactor(p, NOW)).toBeCloseTo(0.8, 10);
    expect(adjustCapacity(20, p, NOW)).toBe(16);
    expect(adjustCapacity(14, { calendar: [off("2026-11-18", "2026-11-19", "eğitim", "Eğitim")] }, NOW)).toBe(11.2);
  });

  it("hafta sonuna denk gelen izin pencereyi azaltmaz", () => {
    const p = { calendar: [off("2026-11-21", "2026-11-22")] };
    expect(offDays(p, NOW)).toBe(0);
  });

  it("durum türleri ayrılır ve neden taşınır", () => {
    const a = agenda({ calendar: [off("2026-11-18", "2026-11-18", "toplantı", "Müşteri toplantısı"), off("2026-11-19", "2026-11-19", "eğitim", "Eğitim")] }, NOW, 4);
    expect(a.map((d) => d.state)).toEqual(["musait", "toplanti", "egitim", "musait"]);
    expect(a[1].note).toBe("Müşteri toplantısı");
    expect(a[0].label).toContain("17");
    expect(a[0]).toMatchObject({ day: "17", weekday: "Sal" });
  });

  it("ilk müsait gün: bugün izinliyse sonraki gün", () => {
    const p = { calendar: [off("2026-11-17", "2026-11-18")] };
    expect(nextFreeDay(p, NOW)?.iso).toBe("2026-11-19");
    expect(nextFreeDay({ calendar: [off("2026-11-17", "2026-12-31")] }, NOW)).toBeNull();
  });

  it("uygun tarih izne ve hafta sonuna denk gelirse kayar", () => {
    const p = { calendar: [off("2026-11-23", "2026-11-24")] };
    // 17'den 4 gün sonra = 21 Cumartesi -> Pazartesi 23 izinli, Salı 24 izinli -> 25 Çarşamba
    const s = shiftWait(p, NOW, 4);
    expect(new Date(s.atMs).toISOString().slice(0, 10)).toBe("2026-11-25");
    expect(s.extraDays).toBe(4);
    // kaymaya gerek yoksa değişmez
    expect(shiftWait({}, NOW, 1)).toMatchObject({ extraDays: 0 });
    expect(shiftWait({}, NOW, Infinity).extraDays).toBe(0);
  });

  it("cümle: hepsi müsait ya da aralıklar", () => {
    expect(availabilitySentence({}, NOW)).toBe("10 iş gününün hepsi müsait.");
    const p = { calendar: [off("2026-11-23", "2026-11-24"), off("2026-11-27", "2026-11-27", "eğitim", "Eğitim")] };
    const s = availabilitySentence(p, NOW);
    expect(s).toContain("10 iş gününün 7'i müsait");
    expect(s).toContain("23–24 Kas Yıllık izin");
    expect(s).toContain("27 Kas Eğitim");
  });
});
