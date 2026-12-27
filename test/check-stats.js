// ทดสอบระบบสถิติแบบไม่ระบุตัวตน
//  1) widget.js ส่งสัญญาณวันละครั้ง ไม่ส่งตอนดูตัวอย่างในแอป ส่งไม่ได้ก็ยังวาด widget ได้ แตะแล้วไป /go/drive
//  2) functions/ (Cloudflare Pages) นับถูก เขียนน้อย ไม่มีฐานข้อมูลก็ไม่พัง · go/drive.html พาไป Drive เสมอ · /stats ต้องมีรหัส
// ใช้: node test/check-stats.js   (ต้องใช้ Node 22 ขึ้นไป เพราะใช้ node:sqlite แทน D1)
"use strict";
process.env.TZ = "Asia/Bangkok";
process.removeAllListeners("warning"); process.on("warning", w => { if (!/SQLite/i.test(w.message)) console.warn(w); });
const fs = require("fs"), path = require("path");
const NodeRequest = globalThis.Request; // เก็บของจริงไว้ก่อน ตัวจำลอง Scriptable จะเขียนทับ
const root = path.join(__dirname, "..");
let failed = 0;
const ok = (cond, label) => { if (!cond) failed++; console.log(`${cond ? "✅" : "❌"} ${label}`); };

async function widgetSide() {
  const mock = require("./mock-scriptable.js");
  const S = mock.state;
  mock.install();
  const src = fs.readFileSync(path.join(root, "widget.js"), "utf8");
  const csv = fs.readFileSync(path.join(root, "events.csv"), "utf8");
  const EVENTS_URL = src.match(/EVENTS_URL\s*=\s*"([^"]+)"/)[1];
  const STATS = "https://bwy-widget.pages.dev/api/w";
  const M = mock.loadModule(src);
  const pings = () => S.requests.filter(u => u === STATS).length;
  const net = { [EVENTS_URL]: { status: 200, body: csv }, [STATS]: { status: 204, body: "" } };
  S.files.clear(); S.requests = []; S.net = net;
  S.now = new Date(2027, 0, 5, 9, 0).getTime();

  const w = await M.build("small", "", { loader: 3 });
  ok(w && /^https:\/\/bwy-widget\.pages\.dev\/go\/drive\?f=small$/.test(w.url), "widget: แตะแล้วไป /go/drive?f=small");
  ok(pings() === 1, "widget: ครั้งแรกส่งสัญญาณ 1 ครั้ง");
  await M.build("small", "", { loader: 3 });
  ok(pings() === 1, "widget: วันเดียวกันไม่ส่งซ้ำ");
  await M.build("medium", "tgat Dark", { loader: 3 });
  ok(pings() === 2, "widget: แบบที่ต่างกัน (Medium + Parameter) ส่งแยก 1 ครั้ง");
  S.now += 24 * 3600e3;
  await M.build("small", "", { loader: 3 });
  ok(pings() === 3, "widget: วันใหม่ส่งอีก 1 ครั้ง");
  const before = pings(); S.alertPick = 0;
  await M.runInApp({ loader: 3 });
  ok(pings() === before + 1 && S.presented === "small", "widget: เปิดในแอปส่งแค่ k=app ตัวอย่างไม่นับเป็น Widget ที่ใช้งาน");
  S.alertPick = undefined;
  S.net = { [EVENTS_URL]: { status: 200, body: csv } }; S.now += 24 * 3600e3; S.texts = [];
  const w2 = await M.build("small", "", { loader: 3 });
  ok(w2 && S.texts.length > 0, "widget: ส่งสถิติไม่ได้ (เน็ตล่ม) ก็ยังวาด widget ได้ปกติ");
  S.net = net;
  await M.build("small", "", { loader: 3 });
  ok(pings() >= 5, "widget: ส่งไม่ได้เมื่อกี้ รอบถัดไปลองส่งใหม่");
}

// ตัวจำลอง D1 ด้วย node:sqlite
function fakeD1() {
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(":memory:");
  const stmt = (sql, args = []) => ({
    sql,
    bind: (...a) => stmt(sql, a),
    run: async () => { db.prepare(sql).run(...args); return { success: true }; },
    all: async () => ({ results: db.prepare(sql).all(...args) }),
  });
  return { db, prepare: sql => stmt(sql), batch: async list => { const out = []; for (const s of list) out.push(/^\s*SELECT/i.test(s.sql) ? await s.all() : await s.run()); return out; } };
}

async function serverSide() {
  const imp = p => import("file://" + path.join(root, p));
  const E = await imp("functions/api/e.js"), W = await imp("functions/api/w.js"), ST = await imp("functions/stats.js");
  const IG = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0";
  const TT = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_37.0 BytedanceWebview/d8a21c6";
  const SA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
  const call = async (fn, url, { ua = SA, body, env } = {}) => {
    const pend = [];
    const request = new NodeRequest(url, body === undefined ? { headers: { "user-agent": ua } } : { method: "POST", body, headers: { "user-agent": ua } });
    const res = await fn({ request, env, waitUntil: p => pend.push(p) });
    await Promise.all(pend);
    return res;
  };
  const post = (ua, o, env) => call(E.onRequestPost, "https://bwy-widget.pages.dev/api/e", { ua, body: JSON.stringify(o), env });
  const ping = (q, env) => call(W.onRequestGet, "https://bwy-widget.pages.dev/api/w?" + q, { env, ua: "Scriptable" });

  ok((await post(IG, { ev: [["visit"]] }, {})).status === 204, "server: ยังไม่ได้ผูก D1 ก็ตอบ 204 ไม่พัง");

  // หน้า /go/drive เป็นไฟล์ static: พาไป Drive เสมอ (ไม่พึ่ง Functions) และส่งสัญญาณ tap
  const go = fs.readFileSync(path.join(root, "go/drive.html"), "utf8");
  const DRIVE = "https://drive.google.com/drive/folders/1tSdpEq-BS-pVeHRoMoDGDK5kG5cLhAdD";
  ok(go.includes(`location.replace("${DRIVE}")`) && go.includes(`url=${DRIVE}`) && go.includes('["tap"'), "go/drive.html: พาไป Drive (มีสำรองกรณีไม่มี JS) และส่งสัญญาณแตะ");
  ok(!fs.existsSync(path.join(root, "functions/go")), "go/drive: ไม่มี Function ทับหน้า static");

  const env = { DB: fakeD1(), STATS_KEY: "test-key-123456" };
  // คนจาก IG ทำครบทุกขั้น ส่งเป็นชุดเดียว
  await post(IG, { src: "ig-bio", ev: [["visit", ""], ["step", "1"], ["appstore", ""], ["fold", "why"], ["step", "2"], ["copy", ""], ["step", "3"], ["step", "4"], ["step", "5"], ["step", "6"], ["step", "7"], ["step", "done"]] }, env);
  const writes1 = sum(env.DB.db.prepare("SELECT n FROM daily").all());
  ok(writes1 === 13, `server: คนที่ทำครบทุกขั้นเขียนแค่ ${writes1} แถว (เดิม ~28) และส่งคำขอครั้งเดียว`);
  await post(TT, { ev: [["visit", ""], ["step", "1"]] }, env);
  await post(SA, { ref: "t.co", ev: [["visit", ""]] }, env);
  await post("Googlebot/2.1", { ev: [["visit", ""]] }, env);
  await post(IG, { ev: [["hack", ""], ["step", "<script>"]] }, env);
  await post(SA, { ev: [["tap", "small"]] }, env);
  // หน้ารวมลิงก์ (hub) + ลิงก์ย่อ (link) ส่งมาจากอีกโดเมน
  await post(TT, { ref: "", ev: [["hub", "home"]] }, env);
  await post(IG, { src: "ig", ref: "", ev: [["hub", "home"]] }, env);
  await post(TT, { ref: "", ev: [["hub", "mock"]] }, env);
  await post(IG, { ref: "", ev: [["link", "mock"]] }, env);
  await post(SA, { ref: "t.co", ev: [["link", "Mock<x>"]] }, env);
  // หน้าลองทำก่อนซื้อ (links/vocab500/) ส่ง exam มาจากโดเมนหน้ารวมลิงก์
  await post(TT, { ref: "", ev: [["exam", "vocab500:open"], ["exam", "vocab500:start"], ["exam", "vocab500:done:7"], ["exam", "vocab500:buy:quiz"]] }, env);
  await post(SA, { ref: "bearwithyou.pages.dev", ev: [["exam", "vocab500:open"], ["exam", "vocab500:buy:bar"]] }, env);
  { // ระบบตรวจลิงก์ของแอปเปิดหน้าเว็บจากศูนย์ข้อมูล: ไม่นับ
    const pre = sum(env.DB.db.prepare("SELECT n FROM daily").all()), pend = [];
    const req = new NodeRequest("https://bwy-widget.pages.dev/api/e", { method: "POST", body: JSON.stringify({ src: "tt", ev: [["hub", "home"]] }), headers: { "user-agent": TT } });
    Object.defineProperty(req, "cf", { value: { asn: 396986, asOrganization: "BYTEDANCE" } });
    await E.onRequestPost({ request: req, env, waitUntil: p => pend.push(p) }); await Promise.all(pend);
    ok(sum(env.DB.db.prepare("SELECT n FROM daily").all()) === pre, "server: ไม่นับการเปิดจากศูนย์ข้อมูล (ระบบตรวจลิงก์ของ TikTok / IG)");
  }
  { // เปิดจาก bio Lemon8: เบราว์เซอร์ไม่บอกชื่อแอป (ขึ้นเป็น Safari) แต่ป้ายลิงก์บอก → นับเป็น Lemon8 ทั้งใน BearLink และหน้าติดตั้ง
    await post(SA, { src: "l8", ref: "", ev: [["hub", "home"], ["hub", "widget"]] }, env);
    await post(SA, { src: "bio-l8", ref: "bearwithyou.pages.dev", ev: [["visit", ""], ["step", "done"]] }, env);
    const r2 = env.DB.db.prepare("SELECT kind, k1, k2, n FROM daily").all(), g2 = (kind, k1, k2) => sum(r2.filter(r => r.kind === kind && r.k1 === k1 && (k2 === undefined || r.k2 === k2)));
    ok(g2("hub", "home:l8", "lemon8") === 1 && g2("hub", "widget", "lemon8") === 1 && g2("visit", "lemon8", "iphone") === 1 && g2("src", "bio-l8", "lemon8") === 1 && g2("step", "done", "lemon8") === 1, "server: มาจาก bio Lemon8 (/l8 → bio-l8) นับเป็น Lemon8 ทั้งสองแท็บ แม้เบราว์เซอร์ไม่บอกชื่อแอป");
  }
  const before = sum(env.DB.db.prepare("SELECT n FROM daily").all());
  await ping("k=active&f=small&m=small&t=dark&v=7.8.8&l=3&p=tgat&n=1", env);
  await ping("k=active&f=medium&m=mediumBar&t=light&v=7.8.8&l=3&p=", env);
  const widgetWrites = sum(env.DB.db.prepare("SELECT n FROM daily").all()) - before;
  ok(widgetWrites === 3, `server: Widget 1 ตัวเขียน 1 แถว/วัน (+1 ถ้าเครื่องใหม่) = ${widgetWrites} แถวจาก 2 ตัว (เดิม ~8)`);
  const rows = env.DB.db.prepare("SELECT kind, k1, k2, n FROM daily").all();
  const get = (kind, k1, k2) => sum(rows.filter(r => r.kind === kind && r.k1 === k1 && (k2 === undefined || r.k2 === k2)));
  ok(get("visit", "instagram", "iphone") === 1 && get("visit", "tiktok") === 1 && get("visit", "x") === 1 && get("src", "ig-bio", "instagram") === 1, "server: แยกแอปที่มา (Instagram / TikTok / X จาก t.co) อุปกรณ์ และป้าย ?src=");
  ok(get("step", "2", "instagram") === 1 && get("copy", "-", "instagram") === 1 && get("fold", "why") === 1, "server: นับขั้น การกด Copy และกล่องที่เปิด แยกตามแอป");
  ok(!rows.some(r => r.kind === "hack") && get("step", "other", "instagram") === 1, "server: ไม่รับ event แปลก และกรองข้อความแปลกเป็น other");
  ok(sum(rows.filter(r => r.kind === "visit" && r.k1 !== "lemon8")) === 3, "server: ไม่นับบอท");
  ok(get("active", "small:small:dark", "7.8.8:3:tgat") === 1 && get("active", "medium:mediumbar:light", "7.8.8:3:-") === 1 && get("new", "small") === 1 && get("tap", "small") === 1, "server: Widget ใช้งาน (ขนาด ธีม เวอร์ชัน Parameter ในแถวเดียว) เครื่องใหม่ และการแตะ");
  ok(get("hub", "home", "tiktok") === 1 && get("hub", "home:ig", "instagram") === 1 && !rows.some(r => r.kind === "src" && r.k1 === "ig") && get("hub", "mock", "tiktok") === 1 && get("link", "mock", "instagram") === 1 && get("link", "other", "x") === 1, "server: นับหน้ารวมลิงก์ (เปิดหน้า + มาจาก /ig ในแถวเดียว / กดปุ่ม) และลิงก์ย่อ แยกแอป กรองชื่อแปลกเป็น other");
  ok(get("exam", "vocab500:open") === 2 && get("exam", "vocab500:start", "tiktok") === 1 && get("exam", "vocab500:done:7", "tiktok") === 1 && get("exam", "vocab500:buy:quiz", "tiktok") === 1 && get("exam", "vocab500:buy:bar", "links") === 1, "server: นับหน้าลองทำก่อนซื้อ (เปิดหน้า เริ่มทำ ทำจบพร้อมคะแนน กดซื้อจากปุ่มไหน) แยกแอป");
  const L = await imp("lib/stats.js");
  ok(L.isDatacenter({ asn: 32934, asOrganization: "Facebook, Inc." }) && L.isDatacenter({ asn: 1, asOrganization: "BYTEDANCE" }) && L.isDatacenter({ asn: 396982 }) && !L.isDatacenter({ asn: 45430, asOrganization: "Advanced Wireless Network Company Limited" }) && !L.isDatacenter({ asn: 7470, asOrganization: "TRUE INTERNET Co.,Ltd." }) && !L.isDatacenter({ asn: 13335, asOrganization: "Cloudflare, Inc." }) && !L.isDatacenter(undefined), "server: แยกเครื่องในศูนย์ข้อมูล (Meta / ByteDance / Google) ออกจากเน็ตมือถือไทย (AIS / True) ไม่ตัด Private Relay");
  ok(L.appFromSrc("bio-l8") === "lemon8" && L.appFromSrc("l8") === "lemon8" && L.appFromSrc("tiktok-0120") === "tiktok" && L.appFromSrc("ig") === "instagram" && L.appFromSrc("bio") === "" && L.appFromSrc("") === "", "server: รู้แพลตฟอร์มจากป้ายลิงก์ (bio-l8, l8, tiktok-0120)");
  ok(L.appFrom(SA, "bearwithyou.pages.dev") === "links" && L.appFrom(TT, "bearwithyou.pages.dev") === "tiktok", "server: มาจากหน้ารวมลิงก์ผ่าน Safari นับเป็น หน้ารวมลิงก์ (ในแอป TikTok ยังนับเป็น TikTok)");
  ok(L.appFrom("Mozilla/5.0 (iPhone) Mobile/15E148 Barcelona 300.0.0.0") === "threads" && L.appFrom("Mozilla/5.0 (iPhone) Mobile/15E148 Lemon8/6.0 BytedanceWebview") === "lemon8" && L.appFrom("Mozilla/5.0 (iPhone) Safari/604.1", "www.threads.net") === "threads", "server: รู้จัก Threads และ Lemon8 (ไม่ปนกับ TikTok)");
  ok(!JSON.stringify(rows).includes("Mozilla") && !JSON.stringify(rows).includes("Instagram 350"), "server: ไม่เก็บ User-Agent ลงฐานข้อมูล");

  ok((await call(ST.onRequestGet, "https://bwy-widget.pages.dev/stats", { env })).status === 404, "stats: ไม่มีรหัสเปิดไม่ได้ (404)");
  ok((await call(ST.onRequestGet, "https://bwy-widget.pages.dev/stats?k=wrong", { env })).status === 404, "stats: รหัสผิดเปิดไม่ได้");
  const html = await (await call(ST.onRequestGet, "https://bwy-widget.pages.dev/stats?k=test-key-123456&d=14", { env })).text();
  ok(html.includes("Instagram") && html.includes("หลุดขั้นไหน") && html.includes("Medium นับวินาที") && html.includes("tgat") && html.includes("ใช้โควตาฟรีวันนี้") && ["line", "x", "threads", "lemon8", "tiktok"].every(x => html.includes("https://bwy-widget.pages.dev/?src=" + x)) && !/undefined|NaN/.test(html), "stats: เปิดได้ มีตัวเลขครบ (แอป ขั้น ขนาด Parameter โควตา) มีลิงก์แยก 5 ช่องทาง ไม่มีค่าแปลก");
  const { LINKS } = await imp("lib/links.js");
  ok(html.includes('data-view="links"') && html.includes('id="v-widget"') && html.includes('id="v-links" hidden') && LINKS.buttons.every(b => html.includes(b.title.replace(/&/g, "&amp;"))) && html.includes(`data-url="${LINKS.site}/mock"`) && LINKS.entry.every(e => html.includes(`data-url="${LINKS.site}/${e.name}"`)) && html.includes("/ig Instagram"), "stats: แท็บหน้ารวมลิงก์แยกจาก Widget มียอดกดทุกปุ่ม ที่มา (/ig) ลิงก์แปะ bio และลิงก์ย่อพร้อมปุ่ม Copy");
  const linksTab = await (await call(ST.onRequestGet, "https://bwy-widget.pages.dev/stats?k=test-key-123456&v=links", { env })).text();
  ok(linksTab.includes('id="v-widget" hidden') && /href="\?k=[^"]*&d=14&v=links"/.test(linksTab), "stats: เปิด &v=links ได้แท็บหน้ารวมลิงก์ และเปลี่ยนช่วงวันแล้วยังอยู่แท็บเดิม");
  ok(linksTab.includes("หน้าลองทำ /vocab500") && /<span>เปิดหน้า<\/span>.*?<span class="fn">(?:<span class="chg[^>]*>[^<]*<\/span>)?2<\/span>/.test(linksTab) && /<span>ทำจบ<\/span>.*?<span class="fn">(?:<span class="chg[^>]*>[^<]*<\/span>)?1<\/span>/.test(linksTab) && linksTab.includes("ได้ 7 คะแนน") && linksTab.includes("หลังทำจบ") && linksTab.includes("แถบล่างจอ"), "stats: แท็บหน้ารวมลิงก์มีการ์ดหน้าลองทำ (เปิดหน้า → ทำจบ คะแนน ปุ่มซื้อ)");
  ok(/<span>เปิดหน้า<\/span>.*?<span class="fn"><span class="chg sm up"[^>]*>\+2<\/span>2<\/span>/.test(linksTab) && /ได้ 7 คะแนน<\/span><span class="bn"><span class="chg sm up"[^>]*>\+1<\/span>1 /.test(linksTab) && /<span class="bn"><span class="chg sm up"[^>]*>\+1<\/span>/.test(linksTab.split(">กด<")[1] || "") && !/class="chg sm[^"]*"[^>]*>(?:\+0|-)/.test(linksTab), "stats: แท็บหน้ารวมลิงก์มีป้าย +N = เพิ่มวันนี้ ทุกแถว (การ์ด กด, ขั้นหน้าลองทำ, คะแนน, ปุ่มซื้อ)");
  ok(/class="chg up">\+\d/.test(html) && html.includes('src="/icons/apps/instagram.webp"') && [...new Set(Object.values(ST.APP_ICON || {}))].length >= 10 && Object.values(ST.APP_ICON).every(k => fs.existsSync(path.join(root, "icons/apps", k + ".webp"))), "stats: แถบสรุปบอกเพิ่มวันนี้ (+ สีเขียว) และมี icon แอป (ไฟล์อยู่ครบ)");
  const empty = await call(ST.onRequestGet, "https://bwy-widget.pages.dev/stats?k=test-key-123456", { env: { DB: fakeD1(), STATS_KEY: "test-key-123456" } });
  ok(empty.status === 200 && !/undefined|NaN/.test(await empty.text()), "stats: ฐานข้อมูลว่าง (ยังไม่มีตาราง) ก็เปิดได้");
  // ตัวนับรายชั่วโมงของ /vocab500 (kind hour): 1 เหตุการณ์เพิ่ม 1 แถว แยกจากยอดรายวัน (exam) ดูว่าโพสต์พาคนมากดตอนไหน
  {
    const clock = require("./mock-scriptable.js").state, was = clock.now;
    const at = iso => { clock.now = Date.parse(iso); };
    const h = { DB: fakeD1(), STATS_KEY: "test-key-123456" };
    const exam = (...names) => ({ ref: "", ev: names.map(n => ["exam", n]) });
    const FIVE = ["vocab500:open", "vocab500:start", "vocab500:letter:open", "vocab500:code:dek70", "vocab500:buy:bar"];
    at("2026-12-28T20:59:59+07:00"); await post(TT, exam(...FIVE), h);
    at("2026-12-28T21:00:00+07:00"); await post(TT, exam("vocab500:open"), h); await post(TT, exam("vocab500:open"), h); await post(IG, exam("vocab500:open", "vocab500:buy:quiz"), h);
    at("2026-12-29T00:30:00+07:00"); await post(SA, { src: "tt", ref: "", ev: [["exam", "vocab500:open"]] }, h);
    const list = kind => h.DB.db.prepare("SELECT day, k1, k2, n FROM daily WHERE kind = ?1").all(kind);
    const n = (kind, day, k1, k2) => sum(list(kind).filter(r => r.day === day && r.k1 === k1 && r.k2 === k2));
    ok(FIVE.every(k => n("hour", "2026-12-28", k, "20:tiktok") === 1), "hour: เปิดหน้า เริ่มทำ เปิดจดหมาย ใช้โค้ด กดสั่งซื้อ ลงชั่วโมงเวลาไทย พร้อมแอปที่มา");
    ok(n("hour", "2026-12-28", "vocab500:open", "21:tiktok") === 2 && n("hour", "2026-12-28", "vocab500:open", "21:instagram") === 1 && n("hour", "2026-12-28", "vocab500:buy:quiz", "21:instagram") === 1, "hour: ขึ้นชั่วโมงใหม่ลงแถวใหม่ ชั่วโมงเดียวกันบวกเพิ่ม");
    ok(n("hour", "2026-12-29", "vocab500:open", "00:tiktok") === 1 && n("exam", "2026-12-29", "vocab500:open", "tiktok") === 1, "hour: หลังเที่ยงคืนไทยเป็นวันใหม่ ชั่วโมง 00 วันตรงกับยอดรายวัน");
    const byName = kind => JSON.stringify(Object.entries(list(kind).reduce((o, r) => { const k = r.day + " " + r.k1; o[k] = (o[k] || 0) + r.n; return o; }, {})).sort());
    ok(sum(list("exam")) === 10 && sum(list("hour")) === 10 && byName("exam") === byName("hour"), "hour: ยอดรายวันเท่าเดิม และรวมทุกชั่วโมงได้เท่ายอดรายวัน (1 เหตุการณ์เพิ่ม 1 แถว)");
    at("2026-12-29T09:00:00+07:00");
    await post(TT, exam("vocab500:done:7", "vocab500:why:open", "vocab500:line:open", "score:open", "score:buy:bar", "vocab500:openx", "vocab500:<b>"), h);
    await post(TT, { ref: "", ev: [["hub", "home"], ["hub", "vocab500"], ["visit", ""]] }, h);
    ok(sum(list("hour")) === 10, "hour: เรื่องอื่น (คะแนน กล่อง LINE หน้า /score หน้ารวมลิงก์) ไม่เขียนแถวเพิ่ม");
    // หน้า /stats: นอกจากการ์ดรายชั่วโมงเอง ทุกตัวเลขเหมือนไม่มีแถว hour ยกเว้นการ์ดโควตา ซึ่งต้องนับแถวที่เขียนเพิ่มด้วยเพราะกินโควตาจริง
    const asked = [], batch = h.DB.batch;
    h.DB.batch = async l => { const r = await batch(l); asked.push(...r); return r; };
    const open = async () => (await call(ST.onRequestGet, "https://bwy-widget.pages.dev/stats?k=test-key-123456&v=links", { env: h })).text();
    const writes = t => +(t.match(/เขียน D1 <b>([\d,]+)<\/b>/) || [])[1];
    const hourPart = t => (t.match(/<section class="card s12 hourly">[\s\S]*?<\/section>/) || [""])[0];
    const noQuota = t => t.replace(hourPart(t), "").replace(/<div class="gwrap">[\s\S]*?<p class="gsub">เขียน D1 <b>[\d,]+<\/b>/g, "");
    const withHour = await open();
    ok(!(asked[0].results || []).some(r => r.kind === "hour"), "stats: ยอดรวมทั้งหน้าไม่ดึงแถวรายชั่วโมงมาปน (กัน CPU เกินเพดาน)");
    const hourData = t => JSON.parse((hourPart(t).match(/<script type="application\/json">([\s\S]*?)<\/script>/) || [, "null"])[1]);
    // รันสคริปต์ของการ์ดจริงกับ DOM จำลองไม่ได้ในนี้ จึงแยกข้อความแบบเดียวกับที่หน้าเว็บแยก
    const split = t => t.split(";").filter(Boolean).reduce((o, x) => { const [k, at, n] = x.split(","), [h, a] = at.split(":"), s = k.split(":")[0]; ((o[s] ||= {})[h] ||= {})[a] = (o[s][h][a] || 0) + +n; return o; }, {});
    const hd = hourData(withHour), d28 = hd && split(hd.d["2026-12-28"]);
    ok(d28 && d28.open["20"].tiktok === 1 && d28.open["21"].tiktok === 2 && d28.open["21"].instagram === 1 && d28.start["20"].tiktok === 1 && d28.letter["20"].tiktok === 1 && d28.code["20"].tiktok === 1 && split(hd.d["2026-12-29"]).open["00"].tiktok === 1, "stats: กราฟรายชั่วโมงได้เลขถูกวัน ถูกชั่วโมง แยกแอป");
    ok(d28 && d28.buy["20"].tiktok === 1 && d28.buy["21"].instagram === 1, "stats: กราฟรายชั่วโมงรวมกดซื้อทุกปุ่มเป็นเส้นเดียว");
    ok(hd && hd.today === "2026-12-29" && hd.hour === 9 && JSON.stringify([...hourPart(withHour).matchAll(/<option value="([\d-]+)"/g)].map(m => m[1])) === '["2026-12-29","2026-12-28"]' && withHour.indexOf("หน้าลองทำ /vocab500") < withHour.indexOf(hourPart(withHour)), "stats: เลือกวันได้จากใหม่ไปเก่า เริ่มที่วันนี้ อยู่ใต้การ์ด /vocab500");
    h.DB.db.prepare("DELETE FROM daily WHERE kind = 'hour'").run();
    const without = await open();
    ok(noQuota(withHour) !== withHour && noQuota(withHour) === noQuota(without) && writes(withHour) === writes(without) + 1, "stats: ตัวเลขทุกช่องเท่าเดิม มีแค่โควตาที่นับแถวรายชั่วโมงเพิ่มตามจริง");
    ok(JSON.stringify((hourData(without) || {}).d) === '{"2026-12-29":""}' && !/undefined|NaN/.test(without), "stats: ยังไม่มีข้อมูลรายชั่วโมงก็เปิดได้ (มีแค่วันนี้ กราฟว่าง)");
    clock.now = was;
  }
}
const sum = rows => rows.reduce((a, r) => a + r.n, 0);

// หน้ารวมลิงก์ (links/): ไฟล์ตรงกับ links.json, ลิงก์ย่อพาไปปลายทางเสมอ, ไม่มี Functions
function linksSide() {
  const ML = require("../tools/make-links.js");
  const { out, cfg } = ML.build();
  const bad = Object.keys(out).filter(f => !fs.existsSync(path.join(root, f)) || fs.readFileSync(path.join(root, f), "utf8") !== out[f]);
  const extra = ML.stale(out);
  ok(!bad.length && !extra.length, `links: ไฟล์ตรงกับ links/links.json${bad.length || extra.length ? " (ไม่ตรง: " + [...bad, ...extra].join(", ") + " ให้รัน node tools/make-links.js)" : ""}`);
  const amp = u => u.replace(/&/g, "&amp;");
  const buttons = cfg.blocks.flatMap(k => (k.type === "button" ? [k] : k.type === "socials" ? k.items : []));
  const hub = out["links/index.html"];
  ok(buttons.filter(b => !b.hidden).every(b => hub.includes(`data-id="${b.id}"`) && hub.includes(`href="${amp(b.url)}"`)) && hub.includes('function openNow(){var ev=opened();if(ev.length)send(ev,SRC)}'), "links: หน้ารวมลิงก์มีทุกปุ่ม และนับการเปิดหน้า + การกด");
  ok((cfg.entry || []).every(e => { const h = out[`links/${e.name}.html`]; return h && h.includes(`var SRC=${JSON.stringify(e.name)};`) && h.includes(`<link rel="canonical" href="${cfg.site}/">`); }), "links: ลิงก์แปะ bio (/tt /ig ...) เป็นหน้าเดียวกัน ติดป้ายที่มาให้สถิติ");
  ok((cfg.short || []).every(s => { const h = out[`links/${s.name}.html`]; return h.includes(`location.replace(${JSON.stringify(s.url)})`) && h.includes(`url=${amp(s.url)}`) && h.includes(`["link",${JSON.stringify(s.name)}]`); }), "links: ลิงก์ย่อทุกอันพาไปปลายทาง (มีสำรองกรณีไม่มี JS) และส่งสัญญาณนับ");
  ok(Object.keys(out).filter(f => f.endsWith(".html")).every(f => out[f].includes('"https://bwy-widget.pages.dev/api/e"') && out[f].includes('"https://test.bwy-widget.pages.dev/api/e"')), "links: ส่งสถิติไป bwy-widget (เว็บทดสอบส่งไปเว็บทดสอบ)");
  // นับเครื่องละไม่เกิน 1 ครั้งต่อวัน (เครื่องจำเอง ไม่มีรหัสเครื่อง) ทั้งหน้ารวมลิงก์ ลิงก์ย่อ และหน้าติดตั้ง Widget
  ok(hub.includes('return once("home")?[["hub","home"]]:[]') && hub.includes('setTimeout(openNow,1500)') && hub.includes("navigator.webdriver") && hub.includes('if(once("b:"+id))') && (cfg.short || []).every(s => out[`links/${s.name}.html`].includes(`&&once("l:${s.name}"))`)) && !/cookie|deviceId|uuid/i.test(hub.replace(/ไม่มี cookie/g, "")), "links: เปิดหน้า กดปุ่ม และลิงก์ย่อ นับเครื่องละไม่เกิน 1 ครั้งต่อวัน (ไม่มีรหัสเครื่อง)");
  const guide = fs.readFileSync(path.join(root, "index.html"), "utf8");
  ok(guide.includes('localStorage.setItem("bwy-seen", JSON.stringify({ d: DAY, k: seen }))') && !guide.includes("sessionStorage"), "index.html: หน้าติดตั้ง Widget นับเครื่องละไม่เกิน 1 ครั้งต่อวัน");
  ok(out["links/tt.html"].includes('u.searchParams.set("src",((u.searchParams.get("src")||"bio")+"-"+SRC)'), "links: ปุ่มไปหน้า Widget บอกต่อว่ามาจาก bio ของแอปไหน (bio-tt)");
  // Functions มีได้เฉพาะ API เว็บฝึก (links/functions/api/) หน้าอื่นเป็นไฟล์ static ไม่กินโควตา Functions
  const fnFiles = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? fnFiles(path.join(d, e.name)) : [path.relative(path.join(root, "links/functions"), path.join(d, e.name)).replace(/\\/g, "/")]);
  const fns = fs.existsSync(path.join(root, "links/functions")) ? fnFiles(path.join(root, "links/functions")) : [];
  const routes = fs.existsSync(path.join(root, "links/_routes.json")) ? JSON.parse(fs.readFileSync(path.join(root, "links/_routes.json"), "utf8")) : null;
  ok(fns.every(f => f.startsWith("api/")) && (!routes || JSON.stringify(routes.include) === '["/api/*"]'), "links: Functions มีเฉพาะ /api/* (เว็บฝึก) หน้าอื่นเป็นไฟล์ static ล้วน" + (fns.some(f => !f.startsWith("api/")) ? " (เกิน: " + fns.join(", ") + ")" : ""));
  const hdr = fs.readFileSync(path.join(root, "links/_headers"), "utf8");
  ok(/\/img\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/.test(hdr) && ML.stale(out).every(f => !f.endsWith("_headers")), "links: รูปปุ่มและฟอนต์ให้เบราว์เซอร์จำไว้ได้นาน (ชื่อไฟล์เปลี่ยนตามเนื้อรูป)");
  ok(["fonts/prompt-thai-600.woff2", "fonts/OFL.txt", "jedi.webp", "og.jpg", "icon.png"].every(f => fs.existsSync(path.join(root, "links", f))), "links: มีฟอนต์ รูป og.jpg icon.png ในโฟลเดอร์ตัวเอง (คนละโดเมน)");
  // ปุ่มตั้งวัน: ซ่อนก่อนวันเริ่ม / หลังวันจบ (เวลาไทย)
  const R = require("../tools/links-render.js")();
  const el = (f, u) => ({ hidden: false, getAttribute: k => ({ "data-from": f, "data-until": u })[k] || null });
  const items = [el("2027-01-10", ""), el("", "2027-01-05"), el("2027-01-01", "2027-01-31")];
  R.applySchedule({ querySelectorAll: () => items }, Date.UTC(2027, 0, 5, 18)); // 6 ม.ค. 01:00 เวลาไทย
  ok(items[0].hidden && items[1].hidden && !items[2].hidden, "links: ปุ่มตั้งวัน ซ่อนก่อนวันเริ่มและหลังวันจบ ตามเวลาไทย");
  // รูปของปุ่ม: รูปเล็กแทน icon / รูปใหญ่ด้านบน (ใส่ขนาดกันหน้ากระตุก) · ไฟล์รูปต้องมีจริง
  const px = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const pic = R.renderMain({ profile: { name: "x" }, blocks: [{ type: "button", id: "a", title: "A", url: "https://a.b", image: "img/a-1.webp" }, { type: "button", id: "b", title: "B", url: "https://a.b", image: px, imageStyle: "cover", imageW: 720, imageH: 378 }] });
  ok(pic.includes('<span class="tile pic"><img src="/img/a-1.webp"') && pic.includes(`class="cv" src="${px}" width="720" height="378"`), "links: ปุ่มใส่รูปได้ (รูปเล็กแทน icon / รูปใหญ่ด้านบน)");
  const badImg = R.check({ ...cfg, blocks: [{ type: "button", id: "a", title: "A", url: "https://a.b", image: "javascript:alert(1)" }] }).errs.join(" ");
  const tmpJson = path.join(require("os").tmpdir(), "bwy-links-img.json");
  fs.writeFileSync(tmpJson, JSON.stringify({ ...cfg, blocks: [{ type: "button", id: "a", title: "A", url: "https://a.b", image: "img/nope-1.webp" }] }));
  let missing = ""; try { ML.load(tmpJson); } catch (e) { missing = e.message; }
  ok(/รูปต้องเป็นไฟล์/.test(badImg) && /ไม่มีไฟล์รูป/.test(missing), "links: รูปแปลก (ไม่ใช่ webp/jpg/png) หรือไฟล์รูปหายไป สร้างไม่ได้");
  // หน้าแก้ไข Links Studio สร้างได้ (ใส่ตัววาดหน้าตัวเดียวกับเว็บจริง)
  const tmp = path.join(require("os").tmpdir(), "bwy-links-studio.html");
  require("child_process").execFileSync(process.execPath, [path.join(root, "tools/make-links-studio.js"), tmp]);
  const studio = fs.readFileSync(tmp, "utf8");
  ok(studio.includes("const linksRender = function linksRender()") && !studio.includes("@RENDER@") && !studio.includes("@PHOTO@") && !studio.includes("@FALLBACK@"), "links: หน้าแก้ไข Links Studio สร้างได้ ใช้ตัววาดหน้าเดียวกับเว็บจริง");
  const bads = [
    { ...cfg, short: [{ name: "Mock!", url: "http://x" }] },
    { ...cfg, entry: [{ name: "tt" }], short: [{ name: "tt", url: "https://a.b" }] },
    { ...cfg, blocks: [{ type: "button", id: "a", title: "A", url: "https://a.b", from: "2027-02-01", until: "2027-01-01" }] },
  ].map(c => ML.check(c).errs.join(" "));
  ok(/https/.test(bads[0]) && /a-z 0-9/.test(bads[0]) && /ซ้ำ/.test(bads[1]) && /วันเริ่ม/.test(bads[2]), "links: links.json ผิด (ชื่อแปลก / ไม่ใช่ https / ชื่อซ้ำ / วันที่กลับด้าน) สร้างไม่ได้และบอกว่าผิดตรงไหน");
}

// หน้าลองทำก่อนซื้อ VOCAB 500 (links/vocab500/): แก้เองที่ก้อนข้อมูล JSON ในไฟล์ ไม่ได้สร้างจาก links.json
function examSide() {
  const dir = path.join(root, "links/vocab500"), html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  let D = null;
  try { D = JSON.parse(html.match(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/)[1]); } catch (e) { /* ด้านล่างแจ้งว่าอ่านไม่ได้ */ }
  ok(!!D, "vocab500: ก้อนข้อมูล JSON ในหน้าอ่านได้ (ถ้าแดง เช็กเครื่องหมาย , \" { } ที่เพิ่งแก้)");
  if (!D) return;
  const C = D.config || {}, Q = D.quiz || [], P = D.pages || [], R = D.results || [];
  const site = JSON.parse(fs.readFileSync(path.join(root, "links/links.json"), "utf8")).site;
  ok(C.id === "vocab500" && C.name && /^https:\/\/[^\s"<>]+$/.test(C.buyUrl || "") && Number.isInteger(C.price) && C.price > 0, "vocab500: config ครบ (id ตรงชื่อโฟลเดอร์ ชื่อ ลิงก์ซื้อ https ราคา)");
  const buyHrefs = [...html.matchAll(/<a [^>]*data-buy="[^"]*"[^>]*>/g)].map(m => (m[0].match(/href="([^"]*)"/) || [])[1]);
  ok(buyHrefs.length >= 1 && buyHrefs.every(h => h === C.buyUrl), "vocab500: ปุ่มซื้อทุกปุ่มพาไปลิงก์ซื้อใน config (กดได้แม้ JavaScript ไม่ทำงาน)");
  const shown = k => [...html.matchAll(new RegExp(`data-c="${k}">([^<]*)<`, "g"))].map(m => m[1]);
  const noScript = html.replace(/<script[\s\S]*?<\/script>/g, "");
  ok(Array.isArray(C.chapters) && C.chapters.length >= 1 && !/class="sq"|data-ch/.test(html), "vocab500: มี config.chapters (ชื่อบทในหัวข้อโจทย์) · ไม่มีการ์ดรายชื่อบทสีดำแล้ว (เจ้าของเอาออก 8 ธ.ค. 69)");
  const ptShown = [...noScript.matchAll(/<span data-pt>([^<]*)<\/span>/g)].map(m => m[1].replace(/&amp;/g, "&"));
  const PT = C.points || []; // จุดเด่นมีเครื่องหมายถูก เจ้าของเอาออก 5 ธ.ค. 69 (ไม่มี points = ไม่มีรายการในหน้า)
  ok(Array.isArray(PT) && ptShown.length === PT.length && ptShown.every((v, i) => v === PT[i]), "vocab500: จุดเด่น (เครื่องหมายถูก) ที่เขียนไว้ในหน้าตรงกับ config.points (จำนวนและลำดับเดียวกัน · ไม่มี points = ไม่มีรายการ)");
  ok(/<a [^>]*data-buy="bar"/.test(html) && html.includes('id="bar"'), "vocab500: มีแถบซื้อติดล่างจอ (ปุ่ม data-buy=\"bar\")");
  // ทำจบแล้วต้องขึ้นบนสุด: ไม่ให้เบราว์เซอร์เลื่อนกลับไปที่เดิมเองทีหลัง (เจอตอนตรวจ 23 ธ.ค. 69)
  ok(html.indexOf('history.scrollRestoration = "manual"') > 0 && html.indexOf('history.scrollRestoration = "manual"') < html.indexOf('history.pushState({ v: 1 }'), "vocab500: เข้าหน้าลองทำแล้วปิดการเลื่อนกลับที่เดิมของเบราว์เซอร์ก่อน คะแนนจะได้ขึ้นบนสุดเสมอ");
  // พื้นหลังแสงโค้งบน iPad ในแอป Instagram (เจ้าของเจอ 23 ธ.ค. 69): vw/vh ใน gradient ค้างค่าเก่า · z-index ติดลบทำให้ข้อความไปอยู่ใต้แสง
  const light = [...html.matchAll(/--(?:rx|ry|rim):([^;}]*)/g)].map(m => m[1]);
  ok(light.length >= 6 && light.every(v => !/v[wh]/.test(v)) && [...html.matchAll(/--r[xy]:([^;}]*)/g)].every(m => !/calc/.test(m[1])), "vocab500: ขนาดแสงโค้ง (--rx --ry --rim) เป็น % หรือ px ไม่ใช้ vw/vh");
  ok(!/\.(?:sky|grid)\{[^}]*z-index:-/.test(html) && html.includes("#info>:not(.sky,.grid){position:relative;z-index:2}"), "vocab500: แสงโค้ง/เส้นตารางไม่ใช้ z-index ติดลบ และเนื้อหาอยู่ชั้นบนของแสง");
  ok(!C.promo || !C.lineId || (fs.existsSync(path.join(root, "links/vocab500/line-qr-" + C.promo.code.toLowerCase() + ".png")) && html.includes('PROMO.onset = fill')), "vocab500: มีรูป QR ที่ใส่โค้ดส่วนลดไว้ในตัว (line-qr-<โค้ด>.png) สำหรับกล่องแอด LINE ในแอป X / TikTok · เปลี่ยนโค้ดต้องทำรูปใหม่ (RUNBOOK.md)");
  ok(C.lineId === undefined || C.lineId === "" || (/^@[a-z0-9._-]+$/i.test(C.lineId) && html.includes('id="ls"') && shown("lineId").length === 1 && shown("lineId")[0] === C.lineId), "vocab500: config.lineId (ไอดี LINE OA) ตรงกับที่เขียนในกล่องสำรองตอนกดซื้อจากแอป X / TikTok");
  ok(shown("price").length && shown("price").every(v => v === String(C.price)) && shown("name").every(v => v === C.name) && shown("was").every(v => v === String(C.was)) && shown("barName").every(v => v === C.barName) && shown("count").every(v => v === String(Q.length)) && [...noScript.matchAll(/(\d+)(?:<\/[a-z]+>)?\s*บาท/g)].every(m => m[1] === String(C.price)), "vocab500: ชื่อ ราคา ราคาเต็ม ชื่อในแถบซื้อ จำนวนข้อ ที่เขียนไว้ในหน้าตรงกับ config");
  // ทำจบแล้วคะแนนขึ้นบนหน้าขาย ไม่มีหน้าคะแนนแยก (เจ้าของขอ 23 ธ.ค. 69) · offerName เหลือใช้ใน /score
  ok(Number.isInteger(C.total) && C.total > 0 && C.title.includes(String(C.total)) && C.barName.includes(String(C.total)) && typeof C.offerName === "string" && C.offerName.includes(String(C.total)), "vocab500: config.total (จำนวนข้อทั้งเล่ม) เป็นเลขเดียวกับใน title, barName และ offerName (/score ใช้)");
  ok(C.more === undefined && C.exams === undefined && C.countdown === undefined && !/\.rs-|"res"/.test(html) && html.includes("#info.scored>h1{display:none}") && html.includes('setAttribute("data-buy", "quiz")') && R.every(r => !/\n/.test(r.text)), "vocab500: คะแนนอยู่บนหน้าขาย (#my) ไม่มีของหน้าคะแนนเดิมค้าง · ข้อความหลังทำจบสั้นบรรทัดเดียว · กดซื้อหลังทำจบนับแยก");
  ok(Q.length >= 1 && Q.length <= 20 && Q.every(q => typeof q.q === "string" && q.q.trim() && Array.isArray(q.choices) && q.choices.length === 4 && q.choices.every(c => typeof c === "string" && c.trim()) && new Set(q.choices).size === 4 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4 && typeof q.explain === "string" && q.explain.trim() && (q.q.match(/\*\*[^*]+\*\*/g) || []).length === 1 && !q.q.replace(/\*\*[^*]+\*\*/, "").includes("*")), "vocab500: โจทย์ทุกข้อมีคำตัวหนา **คำ** 1 คำ ตัวเลือก 4 ข้อไม่ซ้ำ ข้อที่ถูก (answer 0–3) และเฉลย");
  ok(Q.every(q => q.th === undefined || (typeof q.th === "string" && (q.th.match(/\*\*[^*]+\*\*/g) || []).length === 1 && q.th.includes(`(${(q.q.match(/\*\*([^*]+)\*\*/) || [])[1]})**`))), "vocab500: คำแปลโจทย์ (th) มีตัวหนา 1 จุด ลงท้ายด้วย (คำตัวหนาของโจทย์)");
  // คำแปลใต้ตัวเลือกตอนเฉลย (หน้าตาแบบ /practice 15 ธ.ค. 69) สคริปต์แยกจาก explain: บรรทัดแรก "คำโจทย์ = ... ความหมายใกล้กับ คำตอบ = คำแปล" ที่เหลือ "• ตัวเลือก = คำแปล"
  const gloss = q => { const g = {}, L = (q.explain || "").split("\n"), m = /^(.+?) = (.+?) ความหมายใกล้กับ (.+?) = (.+)$/.exec(L[0] || ""); if (m) g[m[3].trim().toLowerCase()] = m[1].trim() === (q.q.match(/\*\*([^*]+)\*\*/) || [])[1] && m[3].trim() === q.choices[q.answer]; L.slice(1).forEach(l => { const b = /^•\s*(.+?) = (.+)$/.exec(l); if (b) g[b[1].trim().toLowerCase()] = true; }); return g; };
  ok(Q.every(q => { const g = gloss(q); return q.choices.every(c => g[c.toLowerCase()] === true); }), "vocab500: explain ทุกข้อแยกคำแปลได้ครบ 4 ตัวเลือก (บรรทัดแรก คำโจทย์ = ... ความหมายใกล้กับ คำตอบ = ... · ที่เหลือ • ตัวเลือก = ...)");
  ok(R.length && R[R.length - 1].min === 0 && R.every((r, i) => r.text && (!i || r.min < R[i - 1].min)), "vocab500: ข้อความหลังทำจบครอบคลุมทุกคะแนน (min เรียงจากมากไปน้อย ตัวสุดท้ายเป็น 0)");
  ok(P.length >= 1 && P.every(p => /^p\/[a-z0-9-]+\.(webp|jpg)$/.test(p.src) && fs.existsSync(path.join(dir, p.src)) && p.w > 0 && p.h > 0 && p.caption), "vocab500: รูปตัวอย่างหน้ามีไฟล์จริงใน p/ พร้อมขนาดและคำบรรยาย");
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const files = walk(dir).map(f => path.relative(dir, f).split(path.sep).join("/"));
  // ไฟล์ที่ใช้ = index.html, og.jpg, รูปตัวอย่างหน้า และรูปที่หน้าเรียกด้วย "/vocab500/..." (ปก รูปของแถม) ซึ่งต้องมีไฟล์จริง
  const used = [...noScript.matchAll(/"\/vocab500\/((?:s\/)?[a-z0-9-]+\.(?:webp|jpg|png))"/g)].map(m => m[1]);
  ok(used.length >= 1 && used.every(f => fs.existsSync(path.join(dir, f))), "vocab500: รูปที่หน้าเรียกใช้ (ปก รูปของแถม แถบหน้าในเล่ม) มีไฟล์จริง");
  // แถบหน้าในเล่มเหนือการ์ดบท (s/): มีหน้าเฉลยด้วย จึงต้องเป็นรูปเล็ก (กว้างไม่เกิน 220px) ให้อ่านเฉลยไม่ออก · ชื่อ <ลำดับ>-<hash>.webp เรียง 01, 02, ...
  const webpSize = b => { const t = b.toString("ascii", 12, 16); return t === "VP8 " ? [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff] : t === "VP8L" ? [(b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >>> 14) & 0x3fff) + 1] : t === "VP8X" ? [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1] : [0, 0]; };
  const strip = [...noScript.matchAll(/<img src="\/vocab500\/(s\/[^"]+)" width="(\d+)" height="(\d+)"/g)];
  ok(strip.length >= 1 && strip.length === used.filter(f => f.startsWith("s/")).length && strip.every((m, i) => {
    const f = path.join(dir, m[1]), n = m[1].match(/^s\/(\d\d)-[0-9a-f]{8}\.webp$/);
    if (!n || +n[1] !== i + 1 || !fs.existsSync(f)) return false;
    const [w, h] = webpSize(fs.readFileSync(f));
    return w > 0 && w <= 220 && w === +m[2] && h === +m[3];
  }), "vocab500: แถบหน้าในเล่ม (s/) ชื่อไฟล์เรียงลำดับ รูปกว้างไม่เกิน 220px (หน้าเฉลยอ่านไม่ออก) และขนาดตรงกับที่เขียนในหน้า");
  const keep = new Set(["index.html", "og.jpg", ...used, ...P.map(p => p.src), ...(C.promo ? ["line-qr-" + C.promo.code.toLowerCase() + ".png"] : [])]);
  ok(files.every(f => keep.has(f)), `vocab500: ไม่มีไฟล์ค้างที่ไม่ได้ใช้${files.some(f => !keep.has(f)) ? " (" + files.filter(f => !keep.has(f)).join(", ") + ")" : ""}`);
  const bytes = files.reduce((a, f) => a + fs.statSync(path.join(dir, f)).size, 0);
  ok(bytes <= 2.5e6, `vocab500: ทั้งโฟลเดอร์ ${(bytes / 1e6).toFixed(2)} MB (ไม่เกิน 2.5 MB เปิดเร็วบนมือถือ)`);
  ok(!walk(path.join(root, "links")).some(f => /\.pdf$/i.test(f)), "links: ไม่มีไฟล์ PDF (ไฟล์ข้อสอบเต็มห้ามขึ้นเว็บ)");
  const og = (html.match(/property="og:image" content="([^"]+)"/) || [])[1] || "";
  ok(html.includes(`<link rel="canonical" href="${site}/vocab500/">`) && !/ src="(?!\/|https:)/.test(html) && og.startsWith(site + "/") && fs.existsSync(path.join(root, "links", og.slice(site.length + 1))), "vocab500: ลิงก์หลัก (canonical) และรูปตอนแชร์ลิงก์ (og:image) ถูกต้อง มีไฟล์จริง");
  ok(html.includes('"https://bwy-widget.pages.dev/api/e"') && html.includes('"https://test.bwy-widget.pages.dev/api/e"') && html.includes(String.raw`/^(test\.|localhost$|127\.)/.test(location.hostname)`) && html.includes('once("x:" + ID + ":open")') && html.includes('once("x:" + ID + ":" + (key || step))') && html.includes("navigator.webdriver") && !/cookie|deviceId|uuid/i.test(html.replace(/ไม่มี cookie/g, "")), "vocab500: นับสถิติ (เว็บทดสอบและในเครื่องส่งไปเว็บทดสอบ) เครื่องละไม่เกิน 1 ครั้งต่อวัน ไม่มีรหัสเครื่อง");
  const LR = require("../tools/links-render.js")();
  const dirs = fs.readdirSync(path.join(root, "links"), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);
  const cfg = JSON.parse(fs.readFileSync(path.join(root, "links/links.json"), "utf8"));
  ok(dirs.every(d => LR.FOLDERS.includes(d) || LR.RESERVED.includes(d)) && LR.check({ ...cfg, short: [{ name: "vocab500", url: "https://a.b" }] }).errs.some(e => /ชื่อซ้ำกับหน้า/.test(e)), "links: ลิงก์ย่อ / ลิงก์แปะ bio ตั้งชื่อซ้ำกับโฟลเดอร์หน้า (เช่น vocab500) ไม่ได้");
  // แผ่น "มันดียังไง?": ชื่อปุ่มตรงกับ config · ไม่มีข้อความที่รายงานสินค้าห้ามใช้ (ไม่มีตัวเลขรองรับ)
  ok(C.why && html.includes(`</svg>${C.why.title}<span class="gl"`) && html.includes(`<h2 id="why-h">${C.why.title}</h2>`) && Array.isArray(C.why.points) && C.why.points.length >= 2 && C.why.points.length <= 5 && C.why.points.every(p => p.length === 2 && p.every(x => typeof x === "string" && x.trim())) && C.why.pages, "vocab500: ปุ่ม มันดียังไง? และข้อความในแผ่นครบ (config.why)");
  ok(!/ตรงข้อสอบ|เหมือนข้อสอบจริง|ออกสอบแน่|การันตี|TGAT|C2|ยากกว่า|อธิบายครบ/.test(JSON.stringify(C.why)), "vocab500: แผ่น มันดียังไง? ไม่มีข้อความที่ห้ามใช้");
  ok(!C.letter || (C.letter.url === undefined && !html.includes("lt-go") && ["hello", "tap", "hi", "to", "text", "from", "page"].every(k => typeof C.letter[k] === "string" && C.letter[k].trim()) && html.includes('id="lt"') && html.includes('id="lt-dk"')), "vocab500: จดหมายที่หมีถือ (config.letter) มีข้อความครบ และไม่มีปุ่มแจก mock (เจ้าของเลิกแจก 26 ธ.ค. 69)");
  ok(html.includes("#info .ctx{") && !/(^|[}\s,])\.ctx[\s{]/m.test(html.slice(0, html.indexOf("</head>")).replace(/\/\*[\s\S]*?\*\//g, "").replace(/#info \.ctx/g, "")), "vocab500: สไตล์บรรทัดใต้แผงเลื่อน (.ctx) ไม่ไปโดนกล่อง \"ดูประโยคในโจทย์\" ในหน้าลองทำ");
  ok(!C.promo || (C.promo.full > C.price && C.letter && C.promo.msg && /^[A-Z0-9]{3,12}$/.test(C.promo.code) && /^https:\/\/[^\s"<>]+\/left$/.test(C.promo.left) && html.includes('id="lt-tk"') && (html.match(/id="gcard"/g) || []).length === 1 && html.includes('card.addEventListener("click", ask)') && html.includes('if (a) a.href = href(on); }, true)')), "vocab500: โค้ดส่วนลด (config.promo) ราคาเต็มสูงกว่าราคาลด โค้ดเดียวเป็น A-Z 0-9 มีที่ถามจำนวนสิทธิ์ และปุ่มซื้อตั้งลิงก์ LINE ใหม่ทุกครั้งที่กด");
  ok(!C.promo || !C.promo.minutes || (Number.isInteger(C.promo.minutes) && C.promo.minutes > 0 && html.includes('localStorage.getItem("bwy-time")') && html.includes('track("late")') && html.includes("PROMO.keep();") && !/"[^"\n]*(?:พรุ่งนี้|วันใหม่|วันถัดไป|ครั้งเดียว)[^"\n]*"/.test(html.slice(html.indexOf("var PROMO")).replace(/\/\/[^\n]*/g, ""))), "vocab500: เวลาของโค้ด (config.promo.minutes) เป็นจำนวนเต็ม กดทันแล้วจำโค้ดทันที และหน้าไม่บอกว่าวันใหม่ได้อีก");
  ok(!D.placeholder, "vocab500: ไม่มีข้อมูลตัวอย่างค้าง (ใส่โจทย์และรูปจริงแล้ว ลบ \"placeholder\" ออก)");
}

// หน้าผลสอบรวม Vocab Practice (links/score/): ตัวเลขดึงสดจาก Apps Script · ส่วนขายต้องตรงกับ /vocab500
function scoreSide() {
  const dir = path.join(root, "links/score"), html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  const read = h => { try { return JSON.parse(h.match(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/)[1]); } catch (e) { return null; } };
  const D = read(html), V = read(fs.readFileSync(path.join(root, "links/vocab500/index.html"), "utf8"));
  ok(!!D && !!V, "score: ก้อนข้อมูล JSON ในหน้าอ่านได้ (ถ้าแดง เช็กเครื่องหมาย , \" { } ที่เพิ่งแก้)");
  if (!D || !V) return;
  const C = D.config || {}, VC = V.config || {};
  const site = JSON.parse(fs.readFileSync(path.join(root, "links/links.json"), "utf8")).site;
  ok(C.id === "score" && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec\?format=json$/.test(C.api || ""), "score: config.id ตรงชื่อโฟลเดอร์ และ config.api เป็นลิงก์ Apps Script (?format=json)");
  ok(["price", "was", "buyUrl", "barName", "offerName", "by", "bonus", "lineId"].every(k => C[k] === VC[k]) && JSON.stringify(C.chapters) === JSON.stringify(VC.chapters), "score: ราคา ลิงก์ซื้อ ไอดี LINE ชื่อในแถบซื้อ กล่องซื้อ ผู้ทำ ของแถม ชื่อบท ตรงกับ /vocab500 (แก้ที่หนึ่งต้องแก้อีกที่ด้วย)");
  const noScript = html.replace(/<script[\s\S]*?<\/script>/g, "");
  const buyHrefs = [...html.matchAll(/<a [^>]*data-buy="[^"]*"[^>]*>/g)].map(m => (m[0].match(/href="([^"]*)"/) || [])[1]);
  ok(buyHrefs.length >= 2 && buyHrefs.every(h => h === C.buyUrl) && /<a [^>]*data-buy="bar"/.test(html) && /<a [^>]*data-buy="box"/.test(html), "score: ปุ่มซื้อ (กล่องซื้อ + แถบล่างจอ) พาไปลิงก์ซื้อใน config (กดได้แม้ JavaScript ไม่ทำงาน)");
  { const box = h => (h.match(/<div class="ls" id="ls"[\s\S]*?<\/div>\n<\/div>\n/) || [""])[0], vh = fs.readFileSync(path.join(root, "links/vocab500/index.html"), "utf8");
    ok(!C.lineId || (box(html) !== "" && box(html) === box(vh) && html.includes('$("#ls")')), "score: กล่องแอด LINE ตอนกดซื้อในแอป X / TikTok (QR ร้าน + ไอดี) มีและเหมือน /vocab500 ทุกตัวอักษร"); }
  const shown = k => [...noScript.matchAll(new RegExp(`data-c="${k}">([^<]*)<`, "g"))].map(m => m[1]);
  ok(["price", "was", "barName", "offerName", "title", "kicker", "productTitle", "more"].every(k => shown(k).length && shown(k).every(v => v === String(C[k]))), "score: ข้อความที่เขียนไว้ในหน้าตรงกับ config");
  const chShown = [...noScript.matchAll(/<li><i>\d+<\/i>([^<]*)<\/li>/g)].map(m => m[1].replace(/&amp;/g, "&"));
  ok(!VC.promo || (VC.promo.full === C.was && (html.match(/<b><span data-c="was">/g) || []).length === 2 && (html.match(/<a class="cd" href="\/vocab500">/g) || []).length === 2), "score: ช่วงมีโค้ดส่วนลด ราคาตัวใหญ่ทั้งสองที่เป็นราคาเต็ม และลิงก์รับโค้ดไป /vocab500");
  ok(chShown.length === C.chapters.length && chShown.every((v, i) => v === C.chapters[i]), "score: รายชื่อบทที่เขียนไว้ในหน้าตรงกับ config.chapters");
  const used = [...noScript.matchAll(/src="(\/[a-z0-9/_-]+\.(?:webp|jpg|png))"/g)].map(m => m[1]);
  ok(used.length >= 1 && used.every(f => fs.existsSync(path.join(root, "links", f))), "score: รูปที่หน้าเรียกใช้มีไฟล์จริง");
  ok(fs.readdirSync(dir).every(f => f === "index.html"), "score: ในโฟลเดอร์มีแค่ index.html (รูปใช้ของ /vocab500)");
  const og = (html.match(/property="og:image" content="([^"]+)"/) || [])[1] || "";
  ok(html.includes(`<link rel="canonical" href="${site}/score/">`) && og.startsWith(site + "/") && fs.existsSync(path.join(root, "links", og.slice(site.length + 1))), "score: ลิงก์หลัก (canonical) และรูปตอนแชร์ลิงก์ (og:image) ถูกต้อง มีไฟล์จริง");
  ok(html.includes('"https://bwy-widget.pages.dev/api/e"') && html.includes('"https://test.bwy-widget.pages.dev/api/e"') && html.includes('once("x:" + ID + ":open")') && html.includes("navigator.webdriver") && !/cookie|deviceId|uuid/i.test(html.replace(/ไม่มี cookie/g, "")), "score: นับสถิติแบบเดียวกับ /vocab500 (เว็บทดสอบส่งไปเว็บทดสอบ ไม่มีรหัสเครื่อง)");
  ok(html.includes("var keep = picked && cur >= 0") && html.includes("if (user) picked = true") && html.includes("best[x.p]"), "score: เปิดแท็บตาม ?p= ในลิงก์เสมอจนกว่าน้องจะกดเปลี่ยนเอง (แม้มีชุดตัวเลขเก่าในเครื่อง) และพาร์ตซ้ำโชว์อันเดียว");
  ok(!/innerHTML/.test(html.match(/<script>([\s\S]*?)<\/script>/)[1]), "score: ตัวหนังสือจากฟอร์ม (คำในโจทย์) ใส่ด้วย textContent เท่านั้น ไม่ใช้ innerHTML");
}

(async () => {
  await widgetSide();
  await serverSide();
  linksSide();
  examSide();
  scoreSide();
  if (failed) { console.log(`\n❌ ไม่ผ่าน ${failed} ข้อ`); process.exit(1); }
  console.log("\n✅ สถิติผ่านทั้งหมด");
})().catch(e => { console.error(e); process.exit(1); });
