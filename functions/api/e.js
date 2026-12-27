// POST /api/e  สัญญาณจากหน้าเว็บ (ส่งเองเงียบๆ ผู้ใช้ไม่ต้องกดอะไร) ส่งเป็นชุดเดียวตอนออกจากหน้า
// body: { src: ป้ายลิงก์ ?src=, ref: โดเมนที่มา, ev: [[ชื่อ, ค่า], ...] }
//   visit = เปิดหน้า · step = ไปถึงขั้น (1-7, done, theme, options, faq) · copy · appstore · fold = เปิดกล่อง (why, code) · tap = แตะ Widget (หน้า /go/drive)
//   hub = หน้ารวมลิงก์ (home = เปิดหน้า เก็บเป็น home:<src> ถ้ามาจาก /tt /ig, อื่นๆ = id ปุ่มที่กด) · link = เปิดลิงก์ย่อ (ชื่อลิงก์) มาจากโดเมนหน้ารวมลิงก์ (links/ สร้างด้วย tools/make-links.js)
//   exam = หน้าลองทำก่อนซื้อ (links/vocab500/) ค่า = <สินค้า>:open | start | done:<คะแนน> | buy:<ปุ่ม>
// 1 event = เขียน 1 แถว ยกเว้นเรื่องหลักของ /vocab500 (HOURLY ใน lib/stats.js) เขียนเพิ่มอีก 1 แถวเป็นยอดรายชั่วโมง:
//   hour = k1 เดียวกับ exam, k2 = <ชั่วโมงไทย 00-23>:<แอป> แยกจากยอดรายวัน หน้า /stats ใช้ในการ์ด "รายชั่วโมง /vocab500"
import { appFrom, appFromSrc, bkkDay, bkkHour, deviceFrom, HOURLY, isBot, isDatacenter, later, clean, NO_CONTENT } from "../../lib/stats.js";

const KINDS = new Set(["visit", "step", "copy", "appstore", "fold", "tap", "hub", "link", "exam"]);

export async function onRequestPost(context) {
  const { request } = context;
  const ua = request.headers.get("user-agent") || "";
  if (isBot(ua) || isDatacenter(request.cf)) return NO_CONTENT(); // บอท / ระบบตรวจลิงก์ของแอป ไม่นับ
  let body;
  try {
    const text = await request.text();
    if (text.length > 2000) return NO_CONTENT();
    body = JSON.parse(text);
  } catch (e) { return NO_CONTENT(); }
  if (!body || !Array.isArray(body.ev)) return NO_CONTENT();
  const src = clean(body.src);
  const app = appFromSrc(src) || appFrom(ua, body.ref); // มาจากลิงก์ที่ติดป้ายแพลตฟอร์ม (bio-l8, ?src=lemon8) ใช้ป้ายก่อน แม่นกว่าเดาจากเบราว์เซอร์
  const now = Date.now(); // วันกับชั่วโมงคิดจากเวลาเดียวกัน ช่วงเที่ยงคืนจะได้ไม่เหลื่อม
  const rows = [];
  for (const [kind, val] of body.ev.slice(0, 20)) {
    if (!KINDS.has(kind)) continue;
    if (kind === "visit") {
      rows.push(["visit", app, deviceFrom(ua)]);
      if (src) rows.push(["src", src, app]);
    } else if (kind === "tap") rows.push(["tap", clean(val) || "-"]);
    else if (kind === "hub" && clean(val) === "home") rows.push(["hub", src ? "home:" + src : "home", app]); // เปิดหน้ารวมลิงก์ + มาจากลิงก์ไหน (/tt /ig) ในแถวเดียว
    else {
      const k1 = clean(val) || "-";
      rows.push([kind, k1, app]);
      if (kind === "exam" && HOURLY.test(k1)) rows.push(["hour", k1, bkkHour(now) + ":" + app]);
    }
  }
  if (rows.length) later(context, rows, bkkDay(now));
  return NO_CONTENT();
}
