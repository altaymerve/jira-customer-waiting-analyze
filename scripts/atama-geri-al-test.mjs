/**
 * Ortak atama deposu: Otomatik Atama atamaları + Sprint Planı taşımaları, Ayarlar'daki "Son Atamayı Geri Al" ve "Tüm Atamaları Sıfırla".
 * Başsız Chrome + DevTools protokolü (ek paket yok). Önce `npm run dev` açık olmalı. Kullanım: node scripts/atama-geri-al-test.mjs
 *
 * Ana senaryo (istenen): Otomatik Atama'da bir atama yap -> Sprint Planı'na geç (sayfa yenilemeden) -> Ayarlar'dan "Son Atamayı Geri Al"
 * -> Otomatik Atama'ya dön ve atamanın geri alındığını kontrol et. Sonra: yenileme, sıra (son işlem önce), sıfırlama onayı,
 * bozuk depolama, geçersiz kayıt, telefon.
 */
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const chrome = spawn(process.env.CHROME ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", [
  "--headless=new", "--disable-gpu", "--remote-debugging-port=9343", "--window-size=1440,900",
  "--user-data-dir=" + (process.env.TEMP ?? "/tmp") + "\\atama-profile-" + Date.now(), "about:blank",
], { stdio: "ignore" });
let tabs;
for (let i = 0; i < 30; i++) { try { tabs = await (await fetch("http://127.0.0.1:9343/json")).json(); if (tabs.length) break; } catch {} await sleep(300); }
const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true }); return r.result.exceptionDetails ? "HATA: " + (r.result.exceptionDetails.exception?.description ?? "").split("\n")[0] : r.result.result.value; };
const go = async (path, w = 1440, h = 900, mobile = false) => {
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile });
  await send("Page.navigate", { url: `http://localhost:3000${path}` });
  await sleep(4500);
};

let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "TAMAM  " : "HATALI ") + name + (extra ? "  (" + extra + ")" : "")); if (!ok) failed++; };

// ---- sayfa içi yardımcılar (her sayfa açılışından sonra yeniden tanımlanır) ----
const HELP = `
  window.__w = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__gorunur = (b) => b.offsetParent !== null;
  window.__btn = (txt, kok) => Array.from((kok || document).querySelectorAll('button')).filter((b) => window.__gorunur(b) && b.textContent.trim() === txt)[0];
  window.__panel = () => Array.from(document.querySelectorAll('dialog[open]')).find((d) => d.querySelector('section[aria-label=Atamalar]'));
  window.__ayarAc = async () => { if (!window.__panel()) { document.querySelector('header button[aria-label=Ayarlar]').click(); await window.__w(600); } };
  window.__geriAl = () => window.__panel() && window.__btn('Son Atamayı Geri Al', window.__panel());
  window.__sifirlaDugme = () => window.__panel() && window.__btn('Tüm Atamaları Sıfırla', window.__panel());
  window.__sonYazi = () => (document.querySelector('[data-testid=son-atama]') || {}).textContent || '';
  window.__atandi = () => { const m = document.body.innerText.match(/Havuzdaki (\\d+) işin\\s+(\\d+)/); return m ? Number(m[2]) : -1; };
  window.__nav = async (metin) => { Array.from(document.querySelectorAll('aside nav a')).find((a) => a.textContent.includes(metin)).click(); await window.__w(3500); };
  window.__li = (key) => Array.from(document.querySelectorAll('li[draggable]')).find((l) => l.textContent.includes(key));
  window.__where = (key) => { const li = window.__li(key); return li ? li.closest('ul').getAttribute('aria-label') : 'yok'; };
  window.__cell = (lane, col) => Array.from(document.querySelectorAll('ul[aria-label]')).find((u) => u.getAttribute('aria-label').startsWith(lane) && u.getAttribute('aria-label').endsWith(col)).parentElement;
  window.__drag = async (key, lane, col) => {
    const li = window.__li(key); const target = window.__cell(lane, col); const dt = new DataTransfer();
    li.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt })); await window.__w(80);
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt })); await window.__w(60);
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    li.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt })); await window.__w(600);
  };
  true;
`;
const hazir = async () => { await ev(HELP); };
const depo = async () => JSON.parse((await ev(`localStorage.getItem('talep-akis-atamalar-v1') || 'null'`)) ?? "null");

await send("Page.enable");

// ===== A. Başlangıç: hiçbir şey atanmamış, düğmeler pasif =====
await go("/havuz"); await hazir();
check("Otomatik Atama: başlangıçta 0 iş atanmış", await ev(`window.__atandi()`) === 0);
check("Havuzdaki işler görünüyor (15)", (await ev(`document.body.innerText`)).includes("Havuzdaki 15 işin"));
await ev(`window.__ayarAc()`);
check("Ayarlar açılınca Atamalar grubu var", (await ev(`window.__panel()?.innerText ?? ''`)).toLocaleUpperCase("tr").includes("ATAMALAR"));
check("başlangıçta 'Son Atamayı Geri Al' pasif", await ev(`window.__geriAl()?.disabled`) === true);
check("başlangıçta 'Tüm Atamaları Sıfırla' pasif", await ev(`window.__sifirlaDugme()?.disabled`) === true);
check("'Geri alınacak atama yok.' yazıyor", await ev(`window.__sonYazi()`) === "Geri alınacak atama yok.");

// ===== B. ANA SENARYO =====
// 1) Otomatik Atama'da bir atama yap
const anahtar = await ev(`(() => { const b = window.__btn('Ata'); const li = b.closest('li'); b.click(); return li.textContent.match(/MDM-[0-9]+/)[0]; })()`);
await sleep(700);
check(`1. ${anahtar} atandı: sayaç 1`, await ev(`window.__atandi()`) === 1);
check("1. satırda 'Atandı:' rozeti", await ev(`window.__li ? Array.from(document.querySelectorAll('li')).some((l) => l.textContent.includes('${anahtar}') && l.textContent.includes('Atandı:')) : false`) === true);
check("1. toast: Atandı + Geri Al", (await ev(`document.body.innerText`)).includes(`${anahtar} Atandı`));
check("1. 'Son Atamayı Geri Al' aktif oldu", await ev(`window.__geriAl()?.disabled`) === false);
check("1. son kayıt yazısı atamayı gösteriyor", (await ev(`window.__sonYazi()`)).includes(anahtar), await ev(`window.__sonYazi()`));
const d1 = await depo();
check("1. tarayıcı deposunda atama var", d1?.havuz?.[anahtar] !== undefined && d1.kayit.length === 1, JSON.stringify(d1?.havuz));

// 2) Sprint Planı'na geç (sayfa yenilemeden, kenar çubuğu bağlantısı)
await ev(`window.__nav('Sprint Planı')`); await hazir();
check("2. Sprint Planı açıldı", (await ev(`location.pathname`)) === "/sprint");
check("2. Ayarlar açık kaldı ve 'Son Atamayı Geri Al' hâlâ aktif", await ev(`window.__geriAl()?.disabled`) === false);
check("2. son kayıt yazısı aynı atama", (await ev(`window.__sonYazi()`)).includes(anahtar));

// 3) Ayarlar'dan Son Atamayı Geri Al
await ev(`window.__geriAl().click()`); await sleep(700);
check("3. geri alma toast'ı: Atama Geri Alındı", (await ev(`document.body.innerText`)).includes("Atama Geri Alındı"));
check("3. 'Son Atamayı Geri Al' yeniden pasif", await ev(`window.__geriAl()?.disabled`) === true);
check("3. kayıt yazısı: geri alınacak atama yok", await ev(`window.__sonYazi()`) === "Geri alınacak atama yok.");
const d2 = await depo();
check("3. tarayıcı deposunda atama kalmadı", d2?.havuz?.[anahtar] === undefined && d2.kayit.length === 0);

// 4) Otomatik Atama'ya dön ve kontrol et
await ev(`window.__nav('Otomatik Atama')`); await hazir();
check("4. Otomatik Atama'da atama geri alınmış: sayaç 0", await ev(`window.__atandi()`) === 0);
check("4. satırda 'Atandı:' yok, yine 'Öneri:' var", await ev(`(() => { const l = Array.from(document.querySelectorAll('li')).find((x) => x.textContent.includes('${anahtar}')); return !!l && !l.textContent.includes('Atandı:') && l.textContent.includes('Öneri:'); })()`) === true);

// ===== C. Yenileme: atama kalır, geri alma yenilemeden sonra da çalışır =====
await ev(`window.__btn('Ata').click()`); await sleep(500);
check("C. yeniden atama: sayaç 1", await ev(`window.__atandi()`) === 1);
await send("Page.reload"); await sleep(4500); await hazir();
check("C. yenilemeden sonra atama duruyor", await ev(`window.__atandi()`) === 1);
await ev(`window.__ayarAc()`);
check("C. yenilemeden sonra 'Son Atamayı Geri Al' aktif", await ev(`window.__geriAl()?.disabled`) === false);
await ev(`window.__geriAl().click()`); await sleep(600);
check("C. yenilemeden sonra geri alma çalışıyor", await ev(`window.__atandi()`) === 0);

// ===== D. Sıra: son işlem önce geri alınır (atama + sprint taşıması) =====
await ev(`window.__btn('Ata').click()`); await sleep(500);                       // 1. işlem: havuz ataması
await ev(`window.__nav('Sprint Planı')`); await hazir();
await ev(`window.__drag('MDM-1226', 'Burak', 'IN PROGRESS')`);                   // 2. işlem: kart taşıma
check("D. kart taşındı", (await ev(`window.__where('MDM-1226')`)).endsWith("IN PROGRESS"));
check("D. kayıt yazısı kart taşımasını gösteriyor", (await ev(`window.__sonYazi()`)).includes("MDM-1226"), await ev(`window.__sonYazi()`));
check("D. araç çubuğunda '1 değişiklik'", (await ev(`document.body.innerText`)).includes("1 değişiklik"));
await ev(`window.__nav('Otomatik Atama')`); await hazir();
await ev(`window.__nav('Sprint Planı')`); await hazir();
check("D. sayfalar arası gidip gelince kart taşınmış kalıyor", (await ev(`window.__where('MDM-1226')`)).endsWith("IN PROGRESS"));
await ev(`window.__geriAl().click()`); await sleep(700);                          // 1. geri alma: taşıma
check("D. ilk geri alma son işlemi (kart taşıması) çevirdi", (await ev(`window.__where('MDM-1226')`)).endsWith("BACKLOG"));
check("D. atama hâlâ duruyor, düğme hâlâ aktif", await ev(`window.__geriAl()?.disabled`) === false);
await ev(`window.__nav('Otomatik Atama')`); await hazir();
check("D. Otomatik Atama'da atama duruyor", await ev(`window.__atandi()`) === 1);
await ev(`window.__geriAl().click()`); await sleep(700);                          // 2. geri alma: atama
check("D. ikinci geri alma atamayı çevirdi", await ev(`window.__atandi()`) === 0);
check("D. tüm işlemler geri alındı, düğme pasif", await ev(`window.__geriAl()?.disabled`) === true);

// ===== E. Toplu atama tek işlem; Tüm Atamaları Sıfırla onay ister =====
await ev(`window.__btn('Tümünü Otomatik Ata').click()`); await sleep(700);
const toplu = await ev(`window.__atandi()`);
check("E. Tümünü Otomatik Ata birden çok iş atadı", toplu > 1, "atanan: " + toplu);
const dE = await depo();
check("E. toplu atama kayıt defterinde TEK satır", dE.kayit.length === 1 && dE.kayit[0].degisiklikler.length === toplu, `satır: ${dE.kayit.length}, değişiklik: ${dE.kayit[0]?.degisiklikler.length}`);
await ev(`window.__geriAl().click()`); await sleep(600);
check("E. tek geri alma toplu atamanın hepsini çevirdi", await ev(`window.__atandi()`) === 0);
await ev(`window.__btn('Tümünü Otomatik Ata').click()`); await sleep(500);
await ev(`window.__btn('Ata')?.click()`); await sleep(300);
await ev(`window.__nav('Sprint Planı')`); await hazir();
await ev(`window.__drag('MDM-1226', 'Burak', 'IN PROGRESS')`);
await ev(`window.__sifirlaDugme().click()`); await sleep(700);
const onay = await ev(`document.querySelector('dialog[open]')?.innerText ?? ''`);
check("E. Sıfırla 'Emin misin?' onayı istiyor", onay.includes("Emin misin?"), onay.split("\n").slice(0, 3).join(" | "));
check("E. onay beklerken hiçbir şey silinmedi", (await ev(`window.__where('MDM-1226')`)).endsWith("IN PROGRESS") && (await depo()).kayit.length >= 2);
await ev(`window.__btn('Vazgeç', document.querySelector('dialog[open]')).click()`); await sleep(600);
check("E. Vazgeç: durum aynı", (await ev(`window.__where('MDM-1226')`)).endsWith("IN PROGRESS") && await ev(`window.__sifirlaDugme()?.disabled`) === false);
await ev(`window.__sifirlaDugme().click()`); await sleep(700);
await ev(`window.__btn('Sıfırla', document.querySelector('dialog[open]')).click()`); await sleep(900);
check("E. onaylayınca sprint taşıması geri alındı", (await ev(`window.__where('MDM-1226')`)).endsWith("BACKLOG"));
const dS = await depo();
check("E. onaylayınca depo boş (atamalar, taşımalar, taslaklar, geçmiş)", !!dS && Object.keys(dS.havuz).length === 0 && Object.keys(dS.sprint).length === 0 && Object.keys(dS.secimler).length === 0 && dS.kayit.length === 0, JSON.stringify(dS));
check("E. toast: Atamalar Sıfırlandı", (await ev(`document.body.innerText`)).includes("Atamalar Sıfırlandı"));
check("E. iki düğme de pasif", await ev(`window.__geriAl()?.disabled`) === true && await ev(`window.__sifirlaDugme()?.disabled`) === true);
await ev(`window.__nav('Otomatik Atama')`); await hazir();
check("E. Otomatik Atama'da da başlangıç hali: 0 atanmış", await ev(`window.__atandi()`) === 0);

// ===== F. Bozuk / geçersiz depolama sayfayı çökertmez =====
await ev(`localStorage.setItem('talep-akis-atamalar-v1', '{bozuk json')`);
await send("Page.reload"); await sleep(4500); await hazir();
check("F. bozuk depolama: Otomatik Atama açılıyor, 0 atanmış", await ev(`window.__atandi()`) === 0);
await ev(`localStorage.setItem('talep-akis-atamalar-v1', JSON.stringify({ v: 1, havuz: {}, secimler: {}, kayit: [], sprint: { 'MDM-1226': { lane: 'Olmayan Kişi', column: 'olmayan-sutun' }, 'MDM-9999': { lane: 'Burak T.' } } }))`);
await go("/sprint"); await hazir();
check("F. geçersiz şerit/sütun ve bilinmeyen talep yok sayılıyor", (await ev(`window.__where('MDM-1226')`)).endsWith("BACKLOG") && (await ev(`document.body.innerText`)).length > 500);
await ev(`localStorage.removeItem('talep-akis-atamalar-v1')`);

// ===== H. Sığmayan İşler: satırda yalnızca numara ve ad; tıklayınca detay, oradan elle atama =====
await go("/havuz"); await hazir();
const sig = JSON.parse(await ev(`JSON.stringify(Array.from(document.querySelectorAll('ul[aria-label="Sığmayan işler"] li')).map((l) => l.innerText.trim().split('\\n').map((x) => x.trim()).filter(Boolean)))`));
check("H. Sığmayan İşler: 11 satır; numara, iş skoru rozeti ve ad", sig.length === 11 && sig.every((x) => /^MDM-[0-9]+$/.test(x[0]) && x.some((y) => /^(Kolay|Orta|Zor) · [0-9]+$/.test(y.replace(/^İş skoru: */, ""))) && !x.join(" ").includes("adam/") && !x.join(" ").includes("bekliyor")), JSON.stringify(sig[0]));
await ev(`document.querySelector('ul[aria-label="Sığmayan işler"] li button').click()`); await sleep(900);
const det = await ev(`document.querySelector('dialog[open]')?.innerText ?? ''`);
check("H. tıklayınca iş detayı açılıyor", det.includes("İş Detayı") && det.includes(sig[0][0]) && det.includes("Neden Bu Kişi?") && det.includes("Talep Sayfasını Aç"));
check("H. kişi seçilmeden 'Ata' pasif", await ev(`window.__btn('Ata', document.querySelector('dialog[open]'))?.disabled`) === true);
// Seçim kutusu gerçek fare olaylarıyla denenir: açılan liste panelin ÖNÜNDE ve tıklanabilir olmalı
const tikla = async (ifade) => {
  const k = JSON.parse(await ev(`(() => { const e = ${ifade}; if (!e) return 'null'; const r = e.getBoundingClientRect(); return JSON.stringify({ x: r.x + r.width / 2, y: r.y + r.height / 2 }); })()`));
  if (!k) return false;
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: k.x - 6, y: k.y }); await sleep(120);
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", ...k }); await sleep(350);
  await send("Input.dispatchMouseEvent", { type: "mousePressed", ...k, button: "left", buttons: 1, clickCount: 1 }); await sleep(120);
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", ...k, button: "left", buttons: 0, clickCount: 1 });
  return true;
};
await tikla(`document.querySelector('dialog[open] [role=combobox]')`); await sleep(600);
await tikla(`Array.from(document.querySelectorAll('dialog[open] [role=option]')).find((o) => o.textContent.includes('Fatih'))`); await sleep(600);
await ev(`window.__btn('Ata', document.querySelector('dialog[open]')).click()`); await sleep(600);
const dH = await depo();
check("H. detaydan elle atama kaydedildi", await ev(`window.__atandi()`) === 1 && dH?.havuz?.[sig[0][0]] === "Fatih M.", JSON.stringify(dH?.havuz));
await ev(`localStorage.removeItem('talep-akis-atamalar-v1')`);

// ===== G. Telefon: Ayarlar panelinde Atamalar =====
await go("/havuz", 390, 844, true); await hazir();
await ev(`window.__btn('Ata').click()`); await sleep(500);
await ev(`document.querySelector('header button[aria-label=Ayarlar]').click()`); await sleep(900);
const tel = await ev(`document.querySelector('dialog[open]')?.innerText ?? ''`);
check("G. telefon panelinde Atamalar grubu", tel.toLocaleUpperCase("tr").includes("ATAMALAR") && tel.includes("Son Atamayı Geri Al") && tel.includes("Tüm Atamaları Sıfırla"));
await ev(`(() => { const d = document.querySelector('dialog[open]'); Array.from(d.querySelectorAll('button')).find((b) => b.textContent.trim() === 'Son Atamayı Geri Al').click(); })()`); await sleep(700);
await ev(`(() => { const d = document.querySelector('dialog[open]'); const k = d && d.querySelector('button[aria-label=Kapat]'); k && k.click(); })()`); await sleep(600);
check("G. telefonda geri alma çalışıyor", await ev(`window.__atandi()`) === 0);

ws.close(); chrome.kill();
console.log(failed ? `\n${failed} kontrol başarısız` : "\nher kontrol geçti");
process.exit(failed ? 1 : 0);
