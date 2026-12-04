import { describe, expect, it } from "vitest";
import { buildNotices, menuBadges, type NoticeInput, type ReminderLite } from "./notifications";

const NOW = Date.UTC(2026, 10, 17, 9, 0, 0);
const rem = (key: string, stage: ReminderLite["stage"], daysLeft = 5): ReminderLite => ({ key, summary: `${key} özeti`, stage, daysLeft });
const base = (over: Partial<NoticeInput> = {}): NoticeInput => ({
  reminders: [],
  analysts: [{ name: "Ayşe K.", load: 1, capacity: 1.8, waitDays: 0 }],
  plan: { unplacedCount: 0, unplacedEffort: 0, diff: 0 },
  nowMs: NOW,
  ...over,
});

describe("bildirimler", () => {
  it("her şey yolundaysa liste boş", () => {
    expect(buildNotices(base())).toEqual([]);
    expect(menuBadges(base())).toEqual({});
  });

  it("önem sırası: kapanış, kapasite uyarıları, 2. hatırlatma, sığmayan, 1. hatırlatma", () => {
    const n = buildNotices(base({
      reminders: [rem("MDM-1", "d7"), rem("MDM-2", "d10"), rem("MDM-3", "kapanis", 0)],
      analysts: [{ name: "Ayşe K.", load: 4, capacity: 1.8, waitDays: 3 }, { name: "Cem D.", load: 3, capacity: 1.8, waitDays: 1 }],
      plan: { unplacedCount: 10, unplacedEffort: 27, diff: 26.5 },
    }));
    expect(n.map((x) => x.id)).toEqual(["kapanis-MDM-3", "analist-dolu", "gelistirici-kapasite", "d10-MDM-2", "sigmayan", "d7-MDM-1"]);
    expect(n[0].tone).toBe("critical");
    expect(n.at(-1)!.tone).toBe("info");
  });

  it("zamanlar sıra korunsun diye azalır ve geçerli ISO tarihtir", () => {
    const n = buildNotices(base({ reminders: [rem("MDM-1", "kapanis", 0), rem("MDM-2", "kapanis", 0)] }));
    expect(n.map((x) => Date.parse(x.at))).toEqual([NOW, NOW - 60_000]);
  });

  it("analist uyarısı yalnızca herkes doluyken çıkar ve en erken boşalanı söyler", () => {
    const some = base({ analysts: [{ name: "A", load: 4, capacity: 1.8, waitDays: 2 }, { name: "B", load: 1, capacity: 1.8, waitDays: 0 }] });
    expect(buildNotices(some).some((x) => x.id === "analist-dolu")).toBe(false);
    const all = base({ analysts: [{ name: "A", load: 4, capacity: 1.8, waitDays: 5 }, { name: "B", load: 3, capacity: 1.8, waitDays: 2 }] });
    const w = buildNotices(all).find((x) => x.id === "analist-dolu")!;
    expect(w.body).toContain("B");
    expect(w.body).toContain("2 gün");
    expect(w.body).toContain("Tarihler tahmindir");
  });

  it("kapasite uyarısı yalnızca iş kapasiteden fazlaysa çıkar", () => {
    expect(buildNotices(base({ plan: { unplacedCount: 0, unplacedEffort: 0, diff: 0 } }))).toHaveLength(0);
    expect(buildNotices(base({ plan: { unplacedCount: 0, unplacedEffort: 0, diff: -3 } }))).toHaveLength(0);
    const w = buildNotices(base({ plan: { unplacedCount: 0, unplacedEffort: 0, diff: 26.5 } }))[0];
    expect(w.body).toContain("26,5 adam/gün");
  });

  it("uzun özet kısaltılır, başlıklar Title Case, gövde nokta ile biter", () => {
    const long = "x".repeat(200);
    const n = buildNotices(base({ reminders: [{ key: "MDM-9", summary: long, stage: "d10", daysLeft: 4 }] }))[0];
    expect(n.body.length).toBeLessThan(120);
    expect(n.title).toBe("MDM-9 İçin 2. Hatırlatma Zamanı");
    expect(n.body.endsWith(".")).toBe(true);
  });

  it("menü rozetleri: zamanı gelen hatırlatma ve sığmayan iş; sıfır yazılmaz", () => {
    const b = menuBadges(base({
      reminders: [rem("a", "yeni"), rem("b", "d7"), rem("c", "kapanis", 0)],
      plan: { unplacedCount: 10, unplacedEffort: 27, diff: 1 },
    }));
    expect(b).toEqual({ "/hatirlatmalar": 2, "/sprint": 10 });
    expect(menuBadges(base({ reminders: [rem("a", "yeni")] }))).toEqual({});
  });
});
