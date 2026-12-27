// สถิติแบบไม่ระบุตัวตนของ BWY Widget (ใช้ร่วมกันใน functions/ ทุกไฟล์)
// เก็บแค่ "ตัวเลขรวม" รายวัน (และรายชั่วโมงของ /vocab500) ในตาราง daily: ไม่มีรหัสเครื่อง ไม่มี IP ไม่มีข้อมูลรายคน
// ตาราง WITHOUT ROWID: บวกเลข 1 ครั้ง = เขียน 1 แถว (ไม่มี index แยกให้เขียนซ้ำ) ประหยัดโควตาเขียนของ D1 ครึ่งหนึ่ง
// ต้องผูกฐานข้อมูล D1 ชื่อตัวแปร DB ไว้ในโปรเจกต์ Cloudflare Pages (ดู RUNBOOK.md หัวข้อ "สถิติ")
// ถ้ายังไม่ได้ผูก ทุกอย่างยังทำงานปกติ แค่ไม่นับ

export const SCHEMA = "CREATE TABLE IF NOT EXISTS daily (day TEXT NOT NULL, kind TEXT NOT NULL, k1 TEXT NOT NULL DEFAULT '', k2 TEXT NOT NULL DEFAULT '', n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, kind, k1, k2)) WITHOUT ROWID";
const UPSERT = "INSERT INTO daily (day, kind, k1, k2, n) VALUES (?1, ?2, ?3, ?4, 1) ON CONFLICT (day, kind, k1, k2) DO UPDATE SET n = n + 1";

// วันที่ตามเวลาไทย เช่น 2026-11-19
export function bkkDay(ms = Date.now()) {
  return new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);
}

// ชั่วโมงตามเวลาไทย "00" ถึง "23"
export function bkkHour(ms = Date.now()) {
  return new Date(ms + 7 * 3600e3).toISOString().slice(11, 13);
}

// เรื่องของหน้า /vocab500 ที่นับเป็นรายชั่วโมงด้วย (kind hour) ไว้ดูว่าโพสต์พาคนมากดตอนไหน: เปิดหน้า เริ่มทำ เปิดจดหมาย ใช้โค้ด กดสั่งซื้อ
export const HOURLY = /^vocab500:(open$|start$|letter:open$|code:|buy:)/;

// รับเฉพาะคำสั้นๆ ที่ปลอดภัย (กันคนยิงข้อความแปลกๆ เข้ามา)
export function clean(v, max = 24) {
  const s = String(v == null ? "" : v).toLowerCase().trim();
  return /^[a-z0-9._:-]*$/.test(s) ? s.slice(0, max) : "other";
}

// บวกเลข 1 ให้หลายแถวพร้อมกัน rows = [[kind, k1, k2], ...]
export async function bump(env, rows, day = bkkDay()) {
  if (!env || !env.DB || !rows.length) return false;
  const run = () => env.DB.batch(rows.map(([kind, k1 = "", k2 = ""]) => env.DB.prepare(UPSERT).bind(day, kind, clean(k1, 40), clean(k2, 40))));
  try { await run(); }
  catch (e) {
    if (!/no such table/i.test(String(e && e.message || e))) throw e;
    await env.DB.prepare(SCHEMA).run();
    await run();
  }
  return true;
}

// บันทึกเบื้องหลัง: ตอบผู้ใช้ทันที ไม่ต้องรอฐานข้อมูล
export function later(context, rows, day = bkkDay()) {
  const p = bump(context.env, rows, day).catch(() => {});
  if (context.waitUntil) context.waitUntil(p);
  return p;
}

// มาจากแอปไหน: ดูจาก User-Agent ของเบราว์เซอร์ในแอป (ไม่เก็บ User-Agent เอง เก็บแค่ชื่อแอป)
export function appFrom(ua = "", ref = "") {
  const u = String(ua);
  if (/lemon8/i.test(u)) return "lemon8"; // แอปของ ByteDance เหมือน TikTok ต้องเช็กก่อน
  if (/musical_ly|bytedance|tiktok/i.test(u)) return "tiktok";
  if (/barcelona|threads/i.test(u)) return "threads"; // แอป Threads ใช้ชื่อในระบบว่า Barcelona
  if (/instagram/i.test(u)) return "instagram";
  if (/\bline\//i.test(u)) return "line";
  if (/fb_iab|fban|fbav|messenger/i.test(u)) return "facebook";
  if (/twitter/i.test(u)) return "x";
  const r = String(ref).toLowerCase();
  if (/lemon8/.test(r)) return "lemon8";
  if (/tiktok/.test(r)) return "tiktok";
  if (/threads\.(net|com)$/.test(r)) return "threads";
  if (/instagram/.test(r)) return "instagram";
  if (/(^|\.)line\.me$|lin\.ee/.test(r)) return "line";
  if (/(^|\.)(t\.co|x\.com|twitter\.com)$/.test(r)) return "x";
  if (/facebook|fb\.com/.test(r)) return "facebook";
  if (/google\./.test(r)) return "google";
  if (/(^|\.)bearwithyou\.pages\.dev$/.test(r)) return "links"; // มาจากหน้ารวมลิงก์ของเรา
  if (r && !/bwy-widget\.pages\.dev$/.test(r)) return "web";
  if (/crios/i.test(u)) return "chrome";
  if (/safari/i.test(u)) return "safari";
  return "other";
}

// แพลตฟอร์มจากป้ายลิงก์: /l8 → bio-l8, ?src=lemon8, ?src=tiktok-0120 (ป้ายรายโพสต์) · ไม่รู้จัก = ""
// ใช้ก่อนการเดาจากเบราว์เซอร์ เพราะบางแอป (เช่น Lemon8, X) เปิดลิงก์ด้วยเบราว์เซอร์ที่ไม่บอกชื่อแอป
const SRC_APP = { tt: "tiktok", tiktok: "tiktok", ig: "instagram", instagram: "instagram", x: "x", th: "threads", threads: "threads", l8: "lemon8", lemon8: "lemon8", line: "line", fb: "facebook", facebook: "facebook" };
export const appFromSrc = (src = "") => SRC_APP[String(src).replace(/^bio-/, "").split(/[-_.]/)[0]] || "";

export function deviceFrom(ua = "") {
  const u = String(ua);
  if (/ipad/i.test(u) || (/macintosh/i.test(u) && /mobile/i.test(u))) return "ipad";
  if (/iphone|ipod/i.test(u)) return "iphone";
  if (/android/i.test(u)) return "android";
  if (/macintosh|windows|linux|cros/i.test(u)) return "computer";
  return "other";
}

// เครื่องในศูนย์ข้อมูล (ระบบตรวจลิงก์ของแอปตอนแปะ/กดลิงก์ใน bio, บอท) ไม่ใช่คนจริง: คนเปิดจากเน็ตมือถือหรือเน็ตบ้าน
// ดูจากเครือข่ายต้นทางที่ Cloudflare บอกมา (request.cf) ไม่เก็บ IP · ไม่ตัด Apple / Cloudflare / Akamai เพราะ iCloud Private Relay ของคนจริงออกทางนั้น
const DC_ASN = new Set([16509, 14618, 8987, 15169, 396982, 19527, 8075, 32934, 63293, 13414, 396986, 45102, 37963, 132203, 45090, 31898, 14061, 16276, 24940, 63949, 20473]);
const DC_ORG = /amazon|google|microsoft|azure|facebook|meta platforms|bytedance|byteplus|volcano|tiktok|twitter|alibaba|aliyun|tencent|oracle|digitalocean|ovh|hetzner|linode|vultr|choopa|contabo|huawei cloud|scaleway/i;
export const isDatacenter = cf => Boolean(cf && (DC_ASN.has(Number(cf.asn)) || DC_ORG.test(String(cf.asOrganization || ""))));

export const isBot = (ua = "") => !ua || /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|headless|curl|wget|python|node-fetch/i.test(ua);

export const NO_CONTENT = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
