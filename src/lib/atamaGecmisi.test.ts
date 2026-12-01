import { describe, expect, it } from "vitest";
import {
  EN_COK_KAYIT, SURUM, atamaSayisi, ayristir, bosDurum, bosMu, geriAlinabilir, kayitGeriAl, secimYap, secimleriTemizle, serilestir,
  sifirla, sonuncuyuGeriAl, uygula, type AtamaDurumu, type Istek,
} from "./atamaGecmisi";

let n = 0;
const ekle = (d: AtamaDurumu, tur: "havuz" | "sprint", etiket: string, istekler: Istek[]) => {
  n += 1;
  return uygula(d, tur, etiket, istekler, `k${n}`, 1000 + n);
};
const ata = (d: AtamaDurumu, anahtar: string, kisi?: string) => ekle(d, "havuz", `${anahtar} → ${kisi}`, [{ alan: "havuz", anahtar, deger: kisi }]);
const tasi = (d: AtamaDurumu, anahtar: string, deger?: { lane?: string; column?: string }) => ekle(d, "sprint", `${anahtar} taşındı`, [{ alan: "sprint", anahtar, deger }]);

describe("atama kayıt defteri", () => {
  it("boş durumda geri alınacak bir şey yok", () => {
    const d = bosDurum();
    expect(geriAlinabilir(d)).toBe(false);
    expect(bosMu(d)).toBe(true);
    const r = sonuncuyuGeriAl(d);
    expect(r.kayit).toBeNull();
    expect(r.durum).toBe(d);
  });

  it("atama yapılınca durum güncellenir, önceki hal kayda yazılır", () => {
    const { durum, kayit } = ata(bosDurum(), "MDM-1", "Cem D.");
    expect(durum.havuz).toEqual({ "MDM-1": "Cem D." });
    expect(kayit).toMatchObject({ tur: "havuz", etiket: "MDM-1 → Cem D.", degisiklikler: [{ alan: "havuz", anahtar: "MDM-1", once: undefined, sonra: "Cem D." }] });
    expect(geriAlinabilir(durum)).toBe(true);
    expect(atamaSayisi(durum)).toBe(1);
  });

  it("hiçbir şey değişmiyorsa kayıt yazılmaz (aynı kişiye tekrar atama)", () => {
    const a = ata(bosDurum(), "MDM-1", "Cem D.").durum;
    const r = ata(a, "MDM-1", "Cem D.");
    expect(r.kayit).toBeNull();
    expect(r.durum).toBe(a);
    expect(r.durum.kayit).toHaveLength(1);
  });

  it("toplu işlem tek satır olur ve tek seferde geri alınır", () => {
    const r = ekle(bosDurum(), "havuz", "3 iş otomatik atandı", [
      { alan: "havuz", anahtar: "A", deger: "x" }, { alan: "havuz", anahtar: "B", deger: "y" }, { alan: "havuz", anahtar: "C", deger: "z" },
    ]);
    expect(r.durum.kayit).toHaveLength(1);
    expect(r.durum.kayit[0].degisiklikler).toHaveLength(3);
    const g = sonuncuyuGeriAl(r.durum);
    expect(g.durum.havuz).toEqual({});
    expect(g.durum.kayit).toHaveLength(0);
  });

  it("toplu işlemde yalnızca gerçekten değişenler yazılır", () => {
    const a = ata(bosDurum(), "A", "x").durum;
    const r = ekle(a, "havuz", "toplu", [{ alan: "havuz", anahtar: "A", deger: "x" }, { alan: "havuz", anahtar: "B", deger: "y" }]);
    expect(r.kayit!.degisiklikler.map((c) => c.anahtar)).toEqual(["B"]);
  });

  it("son atamayı geri alma sondan başa, sırayla çalışır", () => {
    let d = ata(bosDurum(), "A", "x").durum;
    d = ata(d, "B", "y").durum;
    d = tasi(d, "S1", { lane: "Burak T.", column: "gelistirme" }).durum;
    expect(d.kayit).toHaveLength(3);

    let g = sonuncuyuGeriAl(d);
    expect(g.kayit!.tur).toBe("sprint");
    expect(g.durum.sprint).toEqual({});
    expect(g.durum.havuz).toEqual({ A: "x", B: "y" });

    g = sonuncuyuGeriAl(g.durum);
    expect(g.durum.havuz).toEqual({ A: "x" });
    g = sonuncuyuGeriAl(g.durum);
    expect(g.durum.havuz).toEqual({});
    expect(geriAlinabilir(g.durum)).toBe(false);
  });

  it("bir atamayı başka kişiyle değiştirip geri alınca önceki kişi döner", () => {
    let d = ata(bosDurum(), "A", "x").durum;
    d = ata(d, "A", "y").durum;
    expect(d.havuz.A).toBe("y");
    d = sonuncuyuGeriAl(d).durum;
    expect(d.havuz.A).toBe("x");
  });

  it("sprint taşıması: özgün yere dönmek kaydı siler, geri alınca taşınmış hale döner", () => {
    let d = tasi(bosDurum(), "S1", { lane: "Fatih M." }).durum;
    d = tasi(d, "S1", undefined).durum; // özgün yerine
    expect(d.sprint).toEqual({});
    d = sonuncuyuGeriAl(d).durum;
    expect(d.sprint).toEqual({ S1: { lane: "Fatih M." } });
  });

  it("sprint yamaları alan alan karşılaştırılır", () => {
    const d = tasi(bosDurum(), "S1", { lane: "A", column: "x" }).durum;
    expect(tasi(d, "S1", { lane: "A", column: "x" }).kayit).toBeNull();
    expect(tasi(d, "S1", { lane: "A", column: "y" }).kayit).not.toBeNull();
  });

  it("kayitGeriAl: son olmayan satır geri alınır, sonradan ezilen değere dokunulmaz", () => {
    let d = ata(bosDurum(), "A", "x").durum;
    const ilk = d.kayit[0].id;
    d = ata(d, "B", "y").durum;
    // A'ya dokunulmadı: ilk satır güvenle geri alınır, B kalır
    let r = kayitGeriAl(d, ilk);
    expect(r.durum.havuz).toEqual({ B: "y" });
    expect(r.atlanan).toBe(0);
    expect(r.durum.kayit).toHaveLength(1);

    // A sonradan başka kişiye değişti: ilk satırın geri alınması onu ezmez
    d = ata(ata(bosDurum(), "A", "x").durum, "A", "z").durum;
    const eski = d.kayit[0].id;
    r = kayitGeriAl(d, eski);
    expect(r.durum.havuz.A).toBe("z");
    expect(r.atlanan).toBe(1);
    expect(r.durum.kayit.map((k) => k.id)).not.toContain(eski);
  });

  it("bilinmeyen kimlikte durum değişmez", () => {
    const d = ata(bosDurum(), "A", "x").durum;
    const r = kayitGeriAl(d, "yok");
    expect(r.durum).toBe(d);
    expect(r.kayit).toBeNull();
  });

  it("taslak seçimler kayıt defterine girmez, geri alınmaz, ama sıfırlamada temizlenir", () => {
    let d = secimYap(bosDurum(), "A", "x");
    expect(d.secimler).toEqual({ A: "x" });
    expect(d.kayit).toHaveLength(0);
    expect(geriAlinabilir(d)).toBe(false);
    expect(bosMu(d)).toBe(false);
    d = secimYap(d, "A", undefined);
    expect(d.secimler).toEqual({});
    d = secimleriTemizle(secimYap(secimYap(d, "A", "x"), "B", "y"));
    expect(d.secimler).toEqual({});
  });

  it("sıfırlama her şeyi başlangıca döndürür", () => {
    let d = ata(bosDurum(), "A", "x").durum;
    d = tasi(d, "S1", { lane: "L" }).durum;
    d = secimYap(d, "B", "y");
    expect(bosMu(d)).toBe(false);
    const s = sifirla();
    expect(bosMu(s)).toBe(true);
    expect(s).toEqual(bosDurum());
    expect(geriAlinabilir(s)).toBe(false);
  });

  it("kayıt defteri en çok 100 satır tutar, en eskiler silinir", () => {
    let d = bosDurum();
    for (let i = 0; i < EN_COK_KAYIT + 15; i++) d = ata(d, `T${i}`, "x").durum;
    expect(d.kayit).toHaveLength(EN_COK_KAYIT);
    expect(d.kayit[0].etiket).toContain("T15");
    expect(Object.keys(d.havuz)).toHaveLength(EN_COK_KAYIT + 15); // atamalar silinmez, yalnızca geri alma geçmişi kısalır
  });
});

describe("tarayıcıda saklama", () => {
  it("yazıp okuyunca aynı durum çıkar", () => {
    let d = ata(bosDurum(), "A", "x").durum;
    d = tasi(d, "S1", { lane: "L", column: "c" }).durum;
    d = secimYap(d, "B", "y");
    expect(ayristir(serilestir(d))).toEqual(d);
  });

  it("boş, bozuk, eski sürüm ve yanlış biçimde boş durum döner, çökmez", () => {
    for (const ham of [null, undefined, "", "{", "[]", "123", JSON.stringify({ v: SURUM + 1, havuz: { A: "x" } }), JSON.stringify({ havuz: { A: "x" } })]) {
      expect(ayristir(ham as string)).toEqual(bosDurum());
    }
  });

  it("geçersiz girdileri eler, geçerlileri korur", () => {
    const ham = JSON.stringify({
      v: SURUM,
      havuz: { A: "x", B: 5, C: null },
      secimler: { D: "y", E: {} },
      sprint: { S1: { lane: "L" }, S2: { lane: 3 }, S3: "x" },
      kayit: [
        { id: "1", zaman: 1, tur: "havuz", etiket: "ok", degisiklikler: [{ alan: "havuz", anahtar: "A", sonra: "x" }] },
        { id: 2, zaman: 1, tur: "havuz", etiket: "kimlik sayı", degisiklikler: [] },
        { id: "3", zaman: 1, tur: "diğer", etiket: "tür yanlış", degisiklikler: [] },
        { id: "4", zaman: 1, tur: "sprint", etiket: "bozuk değişiklik", degisiklikler: [{ alan: "sprint", anahtar: "S", sonra: 9 }] },
      ],
    });
    const d = ayristir(ham);
    expect(d.havuz).toEqual({ A: "x" });
    expect(d.secimler).toEqual({ D: "y" });
    expect(d.sprint).toEqual({ S1: { lane: "L" } });
    expect(d.kayit.map((k) => k.id)).toEqual(["1"]);
  });

  it("okunan kayıt defteri 100 satırla sınırlanır", () => {
    const kayit = Array.from({ length: 130 }, (_, i) => ({ id: `r${i}`, zaman: i, tur: "havuz", etiket: "e", degisiklikler: [] }));
    expect(ayristir(JSON.stringify({ v: SURUM, kayit })).kayit).toHaveLength(EN_COK_KAYIT);
  });
});
