// ทดสอบ API เว็บฝึก Vocab 500 (links/functions/api/[[path]].js) และหน้า links/practice/
//  - รหัสผิด/ไม่มีรหัส เข้าไม่ได้ · เห็นเฉพาะบทที่ซื้อ · ETag/304 · ความคืบหน้าเขียนทับกันข้ามเครื่องไม่ได้
//  - ไม่มีข้อสอบหลุดอยู่ใน repo (ไฟล์ข้อสอบอยู่ใน KV เท่านั้น)
// ใช้: node test/check-practice.js   (Node 22 ขึ้นไป ใช้ node:sqlite แทน D1)
"use strict";
process.removeAllListeners("warning"); process.on("warning", w => { if (!/SQLite/i.test(w.message)) console.warn(w); });
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
let failed = 0;
const ok = (cond, label) => { if (!cond) failed++; console.log(`${cond ? "✅" : "❌"} ${label}`); };

// ตัวจำลอง D1 ด้วย node:sqlite (prepare → bind → first/run/all)
function fakeD1() {
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE members (user_id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, bought TEXT NOT NULL,
    updated INTEGER NOT NULL, progress TEXT, rev INTEGER NOT NULL DEFAULT 0)`);
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    run: async () => { db.prepare(sql).run(...args); return { success: true }; },
    all: async () => ({ results: db.prepare(sql).all(...args) }),
  });
  return { db, prepare: sql => stmt(sql) };
}

// ตัวจำลอง KV (getWithMetadata)
function fakeKV() {
  const m = new Map();
  return {
    m,
    put: (k, value, v) => m.set(k, { value, metadata: { v } }),
    getWithMetadata: async k => m.get(k) ?? { value: null, metadata: null },
  };
}

const item = (ch, num) => ({ id: `C${ch}-${num}`, chapter: ch, num, type: "cloze", stem: "a ___ b", options: ["w", "x", "y", "z"], key: 1 });

(async () => {
  const api = await import("file://" + path.join(root, "links/functions/api/[[path]].js"));
  const DB = fakeD1(), ITEMS = fakeKV();
  const env = { DB, ITEMS };
  const add = (user, code, bought) => DB.db.prepare("INSERT INTO members (user_id, code, bought, updated) VALUES (?, ?, ?, 0)").run(user, code, JSON.stringify(bought));
  add("Ufull", "FUZZAAAA", ["full"]);
  add("Uch", "CHAPTER2", ["ch1", "ch7-8"]);
  add("Ufullch", "BXTHAAAA", ["ch1", "full"]);
  add("Unone", "NXNEAAAA", ["ch3"]);
  const all = [item(1, 1), item(1, 2), item(7, 1), item(8, 1), item(3, 1)];
  ITEMS.put("full", JSON.stringify(all), "v1");
  ITEMS.put("ch1", JSON.stringify(all.filter(i => i.chapter === 1)), "c1");
  ITEMS.put("ch7-8", JSON.stringify(all.filter(i => i.chapter >= 7)), "c78");

  const call = (method, p, code, { body, headers = {}, e = env } = {}) => {
    const h = new Headers(headers);
    if (code !== undefined) h.set("Authorization", `Bearer ${code}`);
    const request = new Request(`https://test.bearwithyou.pages.dev/api/${p}`, { method, headers: h, body });
    return api.onRequest({ request, env: e, params: { path: p.split("/") } });
  };

  // ---------- รหัส ----------
  const rc = c => api.readCode(new Request("https://x/", { headers: c === undefined ? {} : { Authorization: c } }));
  ok(rc("Bearer FUZZAAAA") === "FUZZAAAA", "รหัส: อ่านจาก Authorization: Bearer");
  ok(rc("Bearer fuzzaaaa") === "FUZZAAAA" && rc("Bearer FUZZ-AAAA") === "FUZZAAAA" && rc("Bearer FUZZ AAAA") === "FUZZAAAA", "รหัส: ตัวเล็ก/ขีด/เว้นวรรค ที่ลูกค้าพิมพ์เอง ใช้ได้");
  ok(rc(undefined) === null && rc("FUZZAAAA") === null && rc("Bearer ") === null, "รหัส: ไม่มี header หรือไม่มี Bearer = ไม่มีรหัส");
  ok(["Bearer FUZZAAA0", "Bearer FUZZAAAO", "Bearer FUZZAAA1", "Bearer FUZZAAAI", "Bearer FUZZAAAL", "Bearer FUZZAAA", "Bearer FUZZAAAAA"].every(c => rc(c) === null),
    "รหัส: มี 0 O 1 I L หรือไม่ครบ 8 ตัว = ผิดรูปแบบ (ไม่ถาม D1 ให้เปลือง)");

  // ---------- สินค้า → คีย์ข้อสอบ ----------
  ok(JSON.stringify(api.itemKeys(["ch1", "full"])) === '["full"]', "สิทธิ์: มีชุดเต็มอ่านแค่คีย์ full คีย์เดียว");
  ok(JSON.stringify(api.itemKeys(["ch1", "ch7-8", "ch1"])) === '["ch1","ch7-8"]', "สิทธิ์: ซื้อรายบท อ่านเฉพาะบทที่ซื้อ ไม่ซ้ำ");
  ok(api.itemKeys(["mock80"]).length === 0 && api.itemKeys(null).length === 0, "สิทธิ์: สินค้าที่ไม่ใช่ข้อสอบ Vocab หรือข้อมูลเสีย = ไม่มีบท");

  // ---------- /api/me ----------
  let r = await call("GET", "me", "FUZZAAAA");
  let j = await r.json();
  ok(r.status === 200 && JSON.stringify(j.bought) === '["full"]' && j.progress === null && j.rev === 0, "me: รหัสถูก ได้สิทธิ์ ความคืบหน้าว่าง rev 0");
  ok(r.headers.get("X-Robots-Tag") === "noindex" && r.headers.get("Cache-Control") === "no-store", "me: ไม่ให้ค้นเจอ ไม่ให้ cache");
  ok((await call("GET", "me", "ZZZZZZZZ")).status === 401, "me: รหัสที่ไม่มีในระบบ = 401");
  ok((await call("GET", "me")).status === 401, "me: ไม่ส่งรหัส = 401");
  ok((await call("GET", "me", "FUZZAAAA", { e: {} })).status === 503, "ยังไม่ผูกฐานข้อมูล = 503 ไม่พัง");
  ok((await call("POST", "me", "FUZZAAAA")).status === 405 && (await call("GET", "xyz", "FUZZAAAA")).status === 404, "เส้นทางผิด/วิธีผิด = 404/405");

  // ---------- /api/items ----------
  r = await call("GET", "items", "FUZZAAAA");
  j = await r.json();
  const tag = r.headers.get("ETag");
  ok(r.status === 200 && j.length === 5, "items: ชุดเต็มได้ทุกข้อ");
  ok(tag && r.headers.get("Cache-Control") === "private, no-cache" && r.headers.get("Vary") === "Authorization", "items: มี ETag, เบราว์เซอร์เก็บได้แต่ต้องถามก่อนใช้, แยกตามรหัส");
  ok((await call("GET", "items", "FUZZAAAA", { headers: { "If-None-Match": tag } })).status === 304, "items: ไม่เปลี่ยน = 304 ไม่ส่งซ้ำ");
  ok((await call("GET", "items", "FUZZAAAA", { headers: { "If-None-Match": "W/" + tag } })).status === 304, "items: ETag แบบ W/ (Cloudflare บีบอัด) ก็ได้ 304");
  ITEMS.put("full", JSON.stringify(all), "v2");
  r = await call("GET", "items", "FUZZAAAA", { headers: { "If-None-Match": tag } });
  ok(r.status === 200 && r.headers.get("ETag") !== tag, "items: แก้ QC แล้ว (เวอร์ชันเปลี่ยน) ได้ของใหม่ทันที");
  r = await call("GET", "items", "CHAPTER2");
  j = await r.json();
  ok(r.status === 200 && j.map(i => i.id).join() === "C1-1,C1-2,C7-1,C8-1", "items: ซื้อบท 1 + บท 7-8 ได้เฉพาะ 4 ข้อนั้น ไม่มีบท 3");
  j = await (await call("GET", "items", "BXTHAAAA")).json();
  ok(j.length === 5, "items: ซื้อบท 1 แล้วซื้อชุดเต็ม ได้ชุดเต็มไม่ซ้ำ");
  ok((await call("GET", "items", "NXNEAAAA")).status === 503, "items: ข้อสอบของบทนั้นยังไม่อัป = 503 (ไม่ใช่ array ว่างที่ดูเหมือนไม่มีสิทธิ์)");
  ok((await call("GET", "items", "ZZZZZZZZ")).status === 401 && (await call("GET", "items")).status === 401, "items: รหัสผิด/ไม่มีรหัส = 401 ไม่ได้ข้อสอบ");
  DB.db.prepare("UPDATE members SET bought = ? WHERE code = ?").run("[]", "NXNEAAAA");
  r = await call("GET", "items", "NXNEAAAA");
  ok(r.status === 200 && (await r.text()) === "[]", "items: ไม่มีบทไหนเลย = array ว่าง");

  // ---------- /api/progress ----------
  const put = (code, body, raw) => call("PUT", "progress", code, { body: raw ?? JSON.stringify(body) });
  r = await put("FUZZAAAA", { rev: 0, data: { ans: { "C1-1": 0, "C1-2": 3 }, hint: { "C1-1": 1 } } });
  ok(r.status === 200 && (await r.json()).rev === 1, "progress: เขียนครั้งแรก rev 0 → 1");
  j = await (await call("GET", "me", "FUZZAAAA")).json();
  ok(j.rev === 1 && j.progress.ans["C1-2"] === 3 && j.progress.hint["C1-1"] === 1, "progress: เปิดอีกเครื่อง (me) ได้ความคืบหน้าล่าสุด");
  r = await put("FUZZAAAA", { rev: 0, data: { ans: { "C1-1": 2 }, hint: {} } });
  j = await r.json();
  ok(r.status === 409 && j.rev === 1 && j.progress.ans["C1-2"] === 3, "progress: อีกเครื่องส่ง rev เก่า = 409 + ของล่าสุดให้รวม ไม่เขียนทับ");
  r = await put("FUZZAAAA", { rev: 1, data: { ans: { "C1-1": 2, "bad id!": 1, "C1-9": 7, "C2-1": "x" }, hint: { "C1-1": 1 }, extra: "x" } });
  j = await (await call("GET", "me", "FUZZAAAA")).json();
  ok(r.status === 200 && JSON.stringify(j.progress) === '{"ans":{"C1-1":2},"hint":{"C1-1":1}}', "progress: เก็บเฉพาะคำตอบ 0–3 กับคำใบ้ ทิ้งค่าแปลกๆ");
  ok((await put("CHAPTER2", { rev: 0, data: { ans: {}, hint: {} } })).status === 200, "progress: แต่ละรหัสแยกกัน ไม่ชนกัน");
  ok((await put("ZZZZZZZZ", { rev: 0, data: { ans: {}, hint: {} } })).status === 401, "progress: รหัสผิด = 401");
  ok((await put("FUZZAAAA", null, "{oops")).status === 400 && (await put("FUZZAAAA", { rev: -1, data: {} })).status === 400 && (await put("FUZZAAAA", { rev: 2 })).status === 400, "progress: ข้อมูลเสีย = 400");
  const big = { ans: {} };
  for (let i = 0; i < 4000; i++) big.ans[`C9-${i}`] = 1;
  ok((await put("FUZZAAAA", { rev: 2, data: big })).status === 413, "progress: ใหญ่เกิน 32KB = 413");
  ok((await call("GET", "progress", "FUZZAAAA")).status === 405, "progress: GET ไม่ได้ (ใช้ /api/me)");

  // ---------- ตั้งค่าและไฟล์ใน repo ----------
  const toml = fs.readFileSync(path.join(root, "links/wrangler.toml"), "utf8");
  const [top, prod] = toml.split("[[env.production.d1_databases]]");
  ok(/binding = "DB"/.test(top) && /binding = "ITEMS"/.test(top) && /bwy-practice-test/.test(top), "wrangler.toml: เว็บทดสอบผูก DB + ITEMS ตัวทดสอบ");
  ok(prod && /binding = "DB"/.test(prod) && /\[\[env\.production\.kv_namespaces\]\][\s\S]*binding = "ITEMS"/.test(prod) && /database_name = "bwy-practice"\n/.test(prod), "wrangler.toml: เว็บจริงผูก DB + ITEMS ตัวจริง ครบทั้งสองอย่าง");
  const ids = t => [...t.matchAll(/id = "([0-9a-f-]+)"/g)].map(m => m[1]);
  ok(ids(top).length === 2 && ids(prod).length === 2 && ids(top).every(i => !ids(prod).includes(i)), "wrangler.toml: เว็บทดสอบกับเว็บจริงไม่ใช้ฐานเดียวกัน");

  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name === ".git" || e.name === "node_modules" || e.name === "line-exam-shop" || e.name === ".claude" ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const leaked = walk(root).filter(f => /\.(json|js|html)$/.test(f) && fs.statSync(f).size > 50000 && /"explanation_th"/.test(fs.readFileSync(f, "utf8")));
  ok(leaked.length === 0, "repo: ไม่มีไฟล์ข้อสอบ+เฉลยหลุดอยู่ใน repo สาธารณะ" + (leaked.length ? ` (${leaked.join(", ")})` : ""));
  const page = path.join(root, "links/practice/index.html");
  if (fs.existsSync(page)) {
    const html = fs.readFileSync(page, "utf8");
    ok(!/items\.json/.test(html) && !/"C1-1"/.test(html), "หน้าเว็บฝึก: ไม่มีข้อสอบหรือคำเฉลยในไฟล์ โหลดจาก /api เท่านั้น");
    ok(/\/api\/me/.test(html) && /\/api\/items/.test(html) && /\/api\/progress/.test(html), "หน้าเว็บฝึก: เรียก /api/me, /api/items, /api/progress");
    ok(!/<script[^>]+src=/i.test(html), "หน้าเว็บฝึก: ไม่โหลดสคริปต์จากที่อื่น (รหัสอยู่ใน localStorage)");
    ok(/role="switch" aria-checked="\$\{stemOn\(\)\}" data-act="stem"/.test(html) && /case 'stem': S\.stem = !stemOn\(\)/.test(html), "สวิตช์แสดงโจทย์: มีบนหน้าแรก กดแล้วสลับเปิด/ปิด");
    ok(/const bare = bareOf\(it\)/.test(html) && /const body = bare \? solo\(it, answered\)/.test(html), "สวิตช์แสดงโจทย์: ปิดแล้วทุกข้อไม่มีประโยคโจทย์ (เหลือคำศัพท์ หรือความหมายของคำตอบ)");
    ok(/canHint = !bare &&/.test(html), "สวิตช์แสดงโจทย์: ปิดโจทย์แล้วไม่มีปุ่มใบ้ความหมาย (คำใบ้คือคำตอบ)");
    ok(/data: \{ans: S\.ans, hint: S\.hint\}/.test(html), "สวิตช์แสดงโจทย์: เก็บในเครื่องเท่านั้น ส่งขึ้นเซิร์ฟเวอร์แค่คำตอบกับคำใบ้");
    const warp = (html.match(/function warpPrep\(\)\{[\s\S]*?\nfunction warp\(\)\{[\s\S]*?\n\}/) || [""])[0];
    ok(/s\.animate\(U\.map/.test(warp) && !/canvas|getContext|requestAnimationFrame|mixBlendMode/.test(warp), "แสงตอบถูก: ขยับด้วย transform/opacity ให้การ์ดจอทำ ไม่วาด canvas ทุกเฟรม (เดิมกระตุก)");
    /* แสงหน้าแรกแบบ /vocab500 (แทนไฟ LED ตั้งแต่ 25 ธ.ค.) */
    const sky = (html.match(/const SKY = \(\(\) => \{[\s\S]*?\n\}\)\(\);/) || [""])[0], skyCss = (html.match(/\n\.sky\{[\s\S]*?\/\* --lit is/) || [""])[0];
    ok(!/id="leds"|const LED|body::before\{/.test(html) && /<div class="sky" id="sky" aria-hidden="true">/.test(html), "แสงหน้าแรก: ไม่เหลือไฟ LED กับพื้นจุดแบบเดิม มีแสงโค้งแทน");
    ok(/on = ui\.view === 'home' && S\.leds !== false/.test(sky) && /classList\.toggle\('lit', on\)/.test(sky) && /data-act="leds"/.test(html) && /\.lit \.gl\{display:block\}/.test(html), "แสงหน้าแรก: ขึ้นเฉพาะหน้าแรก และสวิตช์ไฟวิ่งปิดได้ทั้งแสงโค้งและแสงรอบปุ่ม");
    ok(/if \(on && !pend\) pend = requestAnimationFrame\(draw\)/.test(sky) && !/getContext|setInterval/.test(sky) && /mv\.style\.transform/.test(sky) && /rim\.style\.opacity/.test(sky), "แสงหน้าแรก: เลื่อนจอแล้วขยับแค่ transform/opacity ไม่เกินเฟรมละครั้ง");
    ok(skyCss && !/\d(vw|vh|dvh|svh)\b/.test(skyCss) && !/teal|#2DD4BF/i.test(skyCss), "แสงหน้าแรก: ขนาดในแสงเป็น % หรือ px (vw/vh ค้างใน Safari) และใช้สีหลักที่เลือก");
    ok(/<span class="glr">/.test(html) && !/(^|\})\.rg\{[^}]*position:absolute/m.test(html) && /<label class="rg">/.test(html), "แสงรอบปุ่ม: ไม่ใช้ชื่อคลาสซ้ำกับแถบเลื่อนในแผงตั้งค่าการอ่าน (เคยทำให้แถบหาย)");
    ok((html.match(/\$\{GLOW\}<\/button>/g) || []).length === 3 && !/ทำครบแล้ว\$\{GLOW\}/.test(html), "แสงรอบปุ่ม: เริ่มทำ ทำต่อ และทบทวน (ไม่มีที่ปุ่ม ทำครบแล้ว)");
    const ring = (html.match(/\.hitfx i\{[^}]*\}/) || [""])[0];
    ok(/box-shadow:0 0 10px var\(--hc\),0 0 24px var\(--hc\)/.test(ring) && /animation:hitRing/.test(ring) && !/\.hitfx span\{/.test(html), "วงแสงรอบปุ่ม: แสงฟุ้งติดอยู่กับวงที่ขยายด้วย inset (แบบขยายด้วย scale ทำให้แสงยืด เจ้าของร้านไม่เอา)");
    const glide = (html.match(/function glideRender\(\)\{[\s\S]*?\n\}/) || [""])[0];
    const glideProps = new Set([...glide.matchAll(/animate\(\[\{(\w+):/g)].map(m => m[1]));
    ok(/ui\.flash = it\.id; ui\.sel = null; glideRender\(\);/.test(html) && /translate: `0 \$\{dy\}px`/.test(glide) && /if \(RM\(\)[^\n]*\{ render\(\); return; \}/.test(glide) && glideProps.size >= 3 && [...glideProps].every(p => ["translate", "height", "opacity"].includes(p)),
      "ตอบแล้วไปหน้าเฉลย: ทุกส่วนเลื่อนจากที่เดิมไปที่ใหม่ (translate) ไม่กระโดด และคนที่ปิดแอนิเมชันในเครื่องยังเห็นแบบเดิม");
    ok(/GLIDES\.get\(A\)/.test(html) && /gsync\(d\.animate\(\[\{translate: `0 \$\{g\.dy\}px`\}/.test(html), "ตอบแล้วไปหน้าเฉลย: วงแสงรอบปุ่มเลื่อนตามปุ่มไปด้วย (นาฬิกาเดียวกับปุ่ม) ไม่ค้างอยู่ที่เดิม");
    // the moves stay on the GPU: layout is final at once, a growing choice keeps its slot with margins (nothing is pushed per frame)
    ok(/marginBlock: \(h1 - h0\) \/ 2 \+ 'px'/.test(glide) && !/style\.height =/.test(glide) && (glide.match(/getBoundingClientRect/g) || []).length <= 5,
      "ตอบแล้วไปหน้าเฉลย: ทุกส่วนเลื่อนบนการ์ดจอ ตัวเลือกที่สูงขึ้นขยายรอบกลางตัวเองไม่ดันส่วนอื่น (เครื่องช้าแวบหนึ่งก็ไม่กระตุก)");
    const warpFn = (html.match(/function warpPrep\(\)\{[\s\S]*?\nfunction warp\(\)\{[\s\S]*?\n\}/) || [""])[0];
    ok(/f\.pause\(\); an\.push\(f\)/.test(warpFn) && /idle\(step\)/.test(warpFn) && /p\.an\.forEach\(f => f\.play\(\)\)/.test(warpFn) && /\n  warpPrep\(\);/.test(html.match(/function pick\(i\)\{[\s\S]*?\n\}/)[0]),
      "แสงวิ่งตอนตอบถูก: เตรียมไว้ก่อนตอนเลือกคำตอบ (ทีละนิดตอนเครื่องว่าง) ตอนกดตรวจแค่กดเล่น ไม่หน่วงจังหวะที่หน้าเริ่มเลื่อน");
    // ---------- แท็บอ่านเร็ว: เอาฟังก์ชันจัดเรื่องในหน้าเว็บมาลองกับเรื่องสมมติ ----------
    const rdSrc = (html.match(/const story = n =>[\s\S]*?\n(?=function readView)/) || [""])[0];
    const rdStory = { book: "B", title: "T", recap: ["Before."], text: [["A [kind], *quiet* man.", "He left."], ["“[In the nick of time],” she said."]] };
    const rdCh = [{ n: 2, items: [{ id: "C2-1", story: rdStory, stem: "SECRET", options: ["SECRET"], key: 1 }] }, { n: 3, items: [{ id: "C3-1", story: { ...rdStory, recap: ["Skip."] } }] }, { n: 5, items: [{ id: "C5-1" }] }];
    const rdS = { rd: { pos: {}, last: 0 } };
    const rd = new Function("CH", "esc", "S", "CH_NAME", rdSrc + "; return { rdUnits, rdRest, rdNow, rdEps };")(rdCh, s => s.replace(/</g, "&lt;"), rdS, { 1: "A", 2: "B", 3: "C", 5: "E" });
    const rdText = n => rd.rdUnits(n).map(u => u.w.map(w => w.h).join(" "));
    ok(rdSrc && rdText(2).join("|") === "Before.|A <b>kind</b>, <i>quiet</i> man.|He left.|“<b>In</b> <b>the</b> <b>nick</b> <b>of</b> <b>time</b>,” she said." && !rdText(2).join().includes("SECRET"),
      "อ่านเร็ว: อ่านเรื่องที่แนบมากับข้อแรกของบท คำที่สอนขึ้นสีธีม ไม่ดึงโจทย์หรือเฉลยมา");
    ok(rdText(3)[0].startsWith("A ") && rdText(5).length === 0 && rd.rdUnits(2)[1].id === rd.rdUnits(3)[0].id,
      "อ่านเร็ว: ย่อเรื่องก่อนหน้าโชว์เฉพาะคนที่ไม่มีบทก่อนหน้า บทที่ยังไม่มีเรื่องไม่พัง");
    ok(rd.rdUnits(2).map((u, k, U) => rd.rdRest(U, k)).join() === "2,1,2,2", "อ่านเร็ว: จบประโยคพัก 1 คำ จบย่อหน้าพัก 2 คำ");
    ok(/data-act="read"/.test(html) && /v === 'read' \? readView\(\) : v === 'rsvp' \? rsvpView\(\)/.test(html) && /min="50" max="1000"|rdRange\('wpm', 50, 1000, 10/.test(html) && html.includes("const RD_MODES = [['serial', 'ทีละคำ'], ['scroll', 'เลื่อนจอ']];") && !/ไฮไลต์|'mark'|rd-stage\.mark/.test(html) && html.includes("if (S.rd.mode !== 'scroll') S.rd.mode = 'serial';"),
      "อ่านเร็ว: มีแท็บ ตัวอ่าน 2 แบบ (ไม่มีไฮไลต์ เครื่องที่เคยเลือกไว้กลับเป็นทีละคำ) ตั้งความเร็ว 50–1000 คำ/นาที");
    ok(/<div class="wrap rl"><header class="top">.*<span class="badge">อยู่ระหว่างพัฒนา<\/span><\/header>/.test(html), "อ่านเร็ว: หัวแท็บมีป้าย อยู่ระหว่างพัฒนา");
    ok(rd.rdEps().map(e => e.n + (e.off ? "-" : "+")).join() === "1-,2+,3+", "อ่านเร็ว: หน้าเลือกตอนมีทุกตอน ตอนของบทที่ไม่ได้ซื้ออ่านไม่ได้ บทที่ซื้อแต่ยังไม่มีเรื่องไม่โชว์");
    const rdAt = (last, pos) => { rdS.rd = { last, pos }; return rd.rdNow(); };
    ok([rdAt(0, {}), rdAt(3, { 3: "-1.0" }), rdAt(2, { 2: "end" }), rdAt(3, { 3: "end" }), rdAt(1, {})].join() === "2,3,3,3,2", "อ่านเร็ว: เปิดมาที่ตอนที่อ่านค้างไว้ อ่านจบแล้วเปิดตอนถัดไปที่ซื้อ");
    // วิธีใช้: ขึ้นเองครั้งแรกที่เปิดแท็บ เป็นคำสั่งสั้นๆ 3 ขั้นที่ทำตามได้ทันที แล้วเปิดดูซ้ำได้จากหน้าแรก
    const how = (html.match(/const HOW = [\s\S]*?function howView\(\)\{[\s\S]*?\n(?=const rdFill)/) || [""])[0];
    ok(/const back = ui\.view === 'rsvp' \|\| ui\.view === 'why', how = !back && !S\.rd\.how && rdNow\(\); navigate\(\(\) => goView\(how \? 'how' : 'read'\)/.test(html) && /class="rl-how" data-act="how">วิธีใช้</.test(html) && /case 'how-skip': S\.rd\.how = 1; save\(\)/.test(html),
      "อ่านเร็ว: วิธีใช้ขึ้นเองครั้งแรก ข้ามได้ ไม่ขึ้นซ้ำ และเปิดดูใหม่ได้จากหน้าแรก");
    const howSteps = new Function((how.match(/const HOW = [\s\S]*?\]\];/) || ["const HOW = [];"])[0] + " return HOW;")();
    ok(howSteps.map(x => x[0]).join("|") === "มองตรงกลางจอที่เดียว|ไม่อ่านออกเสียงในหัว|ค่อยๆ เร่งความเร็ว" && howSteps[1][1] === "สมองเราไม่ต้องอ่านออกเสียงก็เข้าใจความหมายได้" && howSteps[2][1] === "ไม่กดดันตัวเองเกินไป" && howSteps.every(x => x[0].length <= 25 && x[1].length <= 50) && /last \? rdSpeed\(\)/.test(how) && ["อยู่ระหว่างพัฒนา", 'data-act="how-skip"'].every(t => how.includes(t)),
      "อ่านเร็ว: วิธีใช้เป็นคำสั่งสั้นๆ 3 ขั้น (มองตรงกลาง / ไม่อ่านออกเสียงในหัว / เร่งความเร็ว) ขั้นสุดท้ายมีแถบให้เลื่อน มีป้ายอยู่ระหว่างพัฒนา");
    ok(/function keep\(\)\{ if \(demo \|\| /.test(html), "อ่านเร็ว: ตัวอย่างในวิธีใช้ไม่ไปขยับที่คั่นหนังสือ");
    // มันได้ผลจริงเหรอ?: ปุ่มอยู่ข้างเริ่มอ่าน เปิดหน้างานวิจัย ทุกข้อมีลิงก์ไปตัวงานจริง
    ok(/<div class="rl-act"><button class="rl-go" data-rdch="[^>]*>\$\{go\}<\/button><button class="rl-go ask" data-act="why">มันได้ผลจริงเหรอ\?<\/button><\/div>/.test(html) && !html.includes("<b>สีนี้</b>"),
      "อ่านเร็ว: หน้าแรกมีปุ่ม มันได้ผลจริงเหรอ? ข้างเริ่มอ่าน และไม่มีบรรทัดคำสีนี้คือศัพท์บท");
    const why = (html.match(/function whyView\(\)\{[\s\S]*?\n\}/) || [""])[0];
    ok(["10.26686/wgtn.12543422", "10.1504/IJHFE.2018.096118", "10.65961/ajelt-2010-1-006", "10.1177/1529100615623267"].every(d => why.includes("src('https://doi.org/" + d + "'")) && (why.match(/<section>/g) || []).length === 6 && /rel="noopener"/.test(why),
      "อ่านเร็ว: หน้างานวิจัยมี 4 งาน แต่ละงานมีลิงก์ DOI ไปตัวจริง");
    const bars = [...why.matchAll(/bar\('[^']*', '[^']*', (\d+), (\d+)\)/g)].map(m => [+m[1], +m[2]]);
    ok(bars.length === 2 && bars.every(([w, m]) => Math.round(5000 / w) === m) && why.includes(`เร็วขึ้น ${bars[0][1] - bars[1][1]} นาที`) && why.includes(`จาก ${bars[0][0]} เป็น ${bars[1][0]}`),
      "อ่านเร็ว: เวลาอ่านข้อสอบ 5,000 คำ ก่อนและหลังฝึก คิดเลขตรงกับความเร็วในงานวิจัย");
    ok(["<li>เลิกอ่านออกเสียงในหัว</li><li>เลิกแปล ไม่รู้คำไหนข้ามไปก่อน</li><li>ค่อยๆ เร่งความเร็ว</li>", "209 คน", "ไม่เกิน 350", "บทความจับเวลา 20 เรื่อง", "ถ้าอ่านไวขึ้นได้เท่านักศึกษาในงานวิจัย"].every(x => why.includes(x)) && !/การันตี|รับรองผล/.test(why) && /v === 'why' \? whyView\(\)/.test(html) && /case 'how': case 'why': ui\.at = RL\.now\(\)/.test(html),
      "อ่านเร็ว: หน้างานวิจัยบอกตัวเลขตามงานจริง ไม่การันตีผล กลับมาที่ตอนเดิม");
    const rsvp = (html.match(/function rsvpView\(\)\{[\s\S]*?\n\}/) || [""])[0];
    ok(/<p class="rd-tip">\$\{TAP\}เพื่อหยุด<\/p>/.test(rsvp) && /rdSeg\('mode', 'วิธีอ่าน', RD_MODES\)/.test(rsvp) && rsvp.includes("ไม่อ่านออกเสียงในหัว") && ["เริ่มใหม่", "ย้อน<i>ประโยค</i>", "ข้าม<i>ประโยค</i>", "ตั้งค่า"].every(t => rsvp.includes(t)),
      "อ่านเร็ว: หน้าอ่านเลือกวิธีอ่านได้เลย ปุ่มมีชื่อ ตอนเล่นบอกว่าหยุดยังไง");
    ok(/due \+= took\(i, b\)/.test(html) && /document\.hidden\) stop\(\)/.test(html) && /S\.owner = S\.code; S\.rd\.pos = \{\}/.test(html),
      "อ่านเร็ว: จับเวลาจากกำหนดเดิม (ความเร็วไม่เพี้ยนสะสม) สลับแอปแล้วหยุด เปลี่ยน ID แล้วเริ่มนับที่อ่านใหม่");
    const fontFiles = [...new Set([...html.matchAll(/url\(\/fonts\/([\w.-]+)\)/g)].map(m => m[1]))];
    ok(!/fonts\.googleapis|fonts\.gstatic|https?:\/\/[^"')\s]*\.woff2/.test(html) && fontFiles.length >= 13 && fontFiles.every(f => fs.existsSync(path.join(root, "links", "fonts", f))), "ฟอนต์หน้าเว็บฝึก: โหลดจาก /fonts ของเว็บเอง (ไม่ไป Google) และมีไฟล์ครบทุกตัวที่หน้าเรียก");
    ok(["OFL.txt", "OFL-anuphan.txt", "OFL-instrument-serif.txt", "OFL-literata.txt"].every(f => fs.existsSync(path.join(root, "links", "fonts", f))), "ฟอนต์หน้าเว็บฝึก: มีไฟล์สัญญาอนุญาต (SIL OFL) ของทั้ง 4 ฟอนต์อยู่ด้วย");
  } else ok(false, "หน้าเว็บฝึก links/practice/index.html ยังไม่มี");

  console.log(failed ? `\n❌ ไม่ผ่าน ${failed} ข้อ` : "\n✅ ผ่านทั้งหมด");
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
