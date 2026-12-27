// GET /stats?k=รหัสลับ  แดชบอร์ดสถิติของเจได (รหัสลับตั้งเป็นตัวแปร STATS_KEY ใน Cloudflare Pages)
// เลือกช่วงวันได้ด้วย &d=7 / 14 / 30 · ตัวเลขเทียบกับช่วงก่อนหน้าที่ยาวเท่ากัน
import { bkkDay, bkkHour, SCHEMA } from "../lib/stats.js";
import { LINKS } from "../lib/links.js"; // หน้ารวมลิงก์ + ลิงก์ย่อ (สร้างจาก links/links.json)

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fmt = n => Number(n || 0).toLocaleString("en-US");
const APP = { tiktok: "TikTok", lemon8: "Lemon8", threads: "Threads", instagram: "Instagram", line: "LINE", facebook: "Facebook / Messenger", x: "X", google: "Google", links: "BearLink (เปิดใน Safari / Chrome)", web: "เว็บอื่น", safari: "Safari (พิมพ์เอง / ไม่รู้ที่มา)", chrome: "Chrome", other: "อื่นๆ" };
const DEV = { iphone: "iPhone", ipad: "iPad", android: "Android (ติดตั้งไม่ได้)", computer: "คอม", other: "อื่นๆ" };
const STEP = { visit: "หน้าแรก", 1: "1 โหลด Scriptable", 2: "2 Copy โค้ด", 3: "3 เปิด Scriptable กด + และวางโค้ด", 4: "4 ตั้งชื่อ Dek70", 5: "5 เพิ่ม Widget", 6: "6 เลือก Dek70", done: "หน้าเสร็จ" };
const FAM = { "small:small": "Small", "medium:mediumbar": "Medium นับวินาที", "medium:medium": "Medium", "large:large": "Large", "extralarge:xl": "Extra Large", "extralarge:large": "Extra Large (แบบ Large)" };
const famName = k => FAM[k] || (k.endsWith(":none") ? k.split(":")[0] + " (ยังไม่เปิดใช้)" : k);
const TH_M = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const thDate = d => `${+d.slice(8, 10)} ${TH_M[+d.slice(5, 7) - 1]}`;
// ลิงก์สำหรับส่งให้น้องๆ แยกตามช่องทาง (ป้าย ?src= บอกว่าคนมาจากไหน แม่นกว่าการเดาจากแอป)
const SITE = "https://bwy-widget.pages.dev/";
const SHARE = [["line", "LINE"], ["x", "X"], ["threads", "Threads"], ["lemon8", "Lemon8"], ["tiktok", "TikTok"], ["ig", "Instagram"]];
const WRITE_LIMIT = 100000; // D1 แผนฟรี: เขียนได้ 100,000 แถว/วัน (รีเซ็ต 07:00 เวลาไทย)

// icon เส้น (ไม่ใช้ emoji)
const ICON = {
  widget: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M15.5 4.8a3.3 3.3 0 0 1 0 6.4M18 14.8c2 .7 3.2 2.4 3.5 5.2"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V6A2.5 2.5 0 0 0 13 3.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5"/>',
  install: '<path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5M4 15.5v2a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-2"/>',
  tap: '<path d="M14 4.5h5.5V10M19.5 4.5 11 13M18 14v3.5a3 3 0 0 1-3 3H7.5a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3H11"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.3 1.3M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.3-1.3"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
};
const ico = (k, cls = "") => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

const sum = rows => rows.reduce((a, r) => a + r.n, 0);
// icon (ไฟล์ static ใน icons/apps/ ของเว็บนี้) ชื่อในสถิติหลายแบบชี้ไฟล์เดียวกัน: แอป (tiktok / tt / bio-tt) และปุ่ม/ลิงก์ย่อของหน้ารวมลิงก์ (mock = Drive, widget, openchat = LINE)
export const APP_ICON = { tiktok: "tiktok", tt: "tiktok", instagram: "instagram", ig: "instagram", x: "x", threads: "threads", th: "threads", lemon8: "lemon8", l8: "lemon8",
  line: "line", openchat: "line", facebook: "facebook", safari: "safari", mock: "drive", widget: "widget" };
const appIco = k => { const f = APP_ICON[String(k).replace(/^bio-/, "")]; return f ? `<img class="ai" src="/icons/apps/${f}.webp" width="18" height="18" alt="">` : ""; };
function group(rows, key) {
  const m = new Map();
  rows.forEach(r => { const k = key(r); m.set(k, (m.get(k) || 0) + r.n); });
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}
// ป้าย "+N" เล็กๆ = เพิ่มวันนี้ (แบบเดียวกับแถบสรุปด้านบน แต่สีกลับด้านให้อ่านบนการ์ดขาว/ดำ) · วันนี้ยังไม่มี = "±0" สีจาง
const plus = n => `<span class="chg sm ${n > 0 ? "up" : "flat"}" title="เพิ่มวันนี้">${n > 0 ? "+" + fmt(n) : "±0"}</span>`;
// รายการแบบชื่อ + ตัวเลข แล้วมีแถบด้านล่าง · today(k) = ยอดของวันนี้ (ใส่แล้วมีป้าย +N หน้าตัวเลข)
function bars(list, name = x => x, icon = () => "", today) {
  if (!list.length) return `<p class="empty">ยังไม่มีข้อมูล</p>`;
  const max = Math.max(...list.map(x => x[1]), 1), all = list.reduce((a, x) => a + x[1], 0) || 1;
  return `<ul class="bars">${list.map(([k, n]) => `<li><span class="bl">${icon(k)}${esc(name(k))}</span><span class="bn">${today ? plus(today(k)) : ""}${fmt(n)} <small>${Math.round(n / all * 100)}%</small></span><span class="track"><i style="width:${Math.max(1.5, n / max * 100).toFixed(1)}%"></i></span></li>`).join("")}</ul>`;
}
const card = (cls, title, html, { note = "", aside = "" } = {}) =>
  `<section class="card ${cls}"><header><h2>${title}</h2>${aside}</header>${html}${note ? `<p class="note">${note}</p>` : ""}</section>`;

// กราฟเส้นรายวัน 1 ตัวเลข (ไม่มีแกนคู่) ชี้/แตะเพื่อดูค่ารายวัน
const CW = 640, CH = 240, PL = 58, PR = 16, PT = 16, PB = 34;
function niceMax(m) { if (m <= 4) return 4; const p = Math.pow(10, Math.floor(Math.log10(m))), f = m / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
function lineChart(id, series, hidden) {
  const max = niceMax(Math.max(...series.map(p => p[1]), 0));
  const n = series.length, x = i => PL + (n < 2 ? (CW - PL - PR) / 2 : i * (CW - PL - PR) / (n - 1)), y = v => PT + (CH - PT - PB) * (1 - v / max);
  const xs = series.map((_, i) => +x(i).toFixed(1)), ys = series.map(p => +y(p[1]).toFixed(1));
  const path = xs.map((v, i) => (i ? "L" : "M") + v + " " + ys[i]).join("");
  const grid = [0, 0.25, 0.5, 0.75, 1].map(f => `<line class="gl" vector-effect="non-scaling-stroke" x1="${PL}" x2="${CW - PR}" y1="${y(max * f)}" y2="${y(max * f)}"/><text class="ax" x="${PL - 8}" y="${y(max * f) + 4}" text-anchor="end">${fmt(Math.round(max * f))}</text>`).join("");
  const ticks = [...new Set([0, Math.round((n - 1) / 2), n - 1])].map(i => `<text class="ax" x="${xs[i]}" y="${CH - 8}" text-anchor="${i === 0 ? "start" : i === n - 1 ? "end" : "middle"}">${thDate(series[i][0])}</text>`).join("");
  return `<div class="chart" id="${id}"${hidden ? " hidden" : ""} data-x="${esc(JSON.stringify(xs))}" data-y="${esc(JSON.stringify(ys))}" data-v="${esc(JSON.stringify(series.map(p => [thDate(p[0]), p[1]])))}">
<svg viewBox="0 0 ${CW} ${CH}" role="img" aria-label="กราฟรายวัน"><defs><linearGradient id="g-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="ga"/><stop offset="1" class="gb"/></linearGradient></defs>${grid}<path class="area" fill="url(#g-${id})" d="${path}L${xs[n - 1]} ${y(0)}L${xs[0]} ${y(0)}Z"/><path class="line" vector-effect="non-scaling-stroke" d="${path}"/>
<circle class="end" cx="${xs[n - 1]}" cy="${ys[n - 1]}" r="4.5"/>${ticks}<line class="cross" vector-effect="non-scaling-stroke" x1="0" x2="0" y1="${PT}" y2="${y(0)}"/><circle class="dot" cx="0" cy="0" r="5"/><rect class="hit" x="0" y="0" width="${CW}" height="${CH}"/></svg>
<div class="tip" hidden></div></div>`;
}
// เกจครึ่งวงกลม (โควตา)
function gauge(pct) {
  const r = 80, len = Math.PI * r, v = Math.min(100, Math.max(0, pct));
  return `<svg class="gauge" viewBox="0 0 200 116" role="img" aria-label="ใช้โควตาไป ${v.toFixed(1)}%"><path class="gt" d="M20 100a80 80 0 0 1 160 0"/><path class="gv" d="M20 100a80 80 0 0 1 160 0" stroke-dasharray="${(len * v / 100).toFixed(1)} ${len.toFixed(1)}"/>
<text x="100" y="92" text-anchor="middle" class="gp">${v < 10 ? v.toFixed(1) : Math.round(v)}%</text></svg>`;
}
// แถบสรุปด้านบน (ตัวเลขสำคัญ 3 ตัว) item = { label, value (ตัวเลขหรือข้อความ), unit, change (เพิ่ม/ลด), when, sub }
const chg = (n, when) => `<span class="chg ${n > 0 ? "up" : n < 0 ? "down" : "flat"}">${n > 0 ? "+" : n < 0 ? "−" : "±"}${fmt(Math.abs(n))}</span><span>${when}</span>`;
function hero(items, warn = "") {
  return `<section class="hero${items.length === 4 ? " n4" : ""}" aria-label="สรุป">${items.map(it => `<div class="hk"><span class="k">${it.label}</span><span class="v${typeof it.value === "string" ? " txt" : ""}">${typeof it.value === "string" ? esc(it.value) : fmt(it.value)}${it.unit ? `<small class="u">${it.unit}</small>` : ""}</span><span class="s">${it.change === undefined ? "" : chg(it.change, it.when)}${it.sub ? `<span>${it.sub}</span>` : ""}</span></div>`).join("")}${warn ? `<p class="warn">${warn}</p>` : ""}</section>`;
}
const tier = (title, desc = "") => `<div class="tier"><h2>${title}</h2>${desc ? `<p>${desc}</p>` : ""}</div>`;
const more = (n, html) => `<details class="more"><summary>รายละเอียดเพิ่มเติม <small>${n} การ์ด · ไม่ต้องดูทุกวัน</small></summary>${html}</details>`;

function delta(cur, prev) {
  if (!prev) return `<span class="delta flat">${cur ? "ใหม่" : "—"}</span>`;
  const p = Math.round((cur - prev) / prev * 100);
  return `<span class="delta">${p === 0 ? "" : ico(p > 0 ? "up" : "down")}${Math.abs(p)}%</span>`;
}

const CSS = `
@font-face{font-family:"Prompt";font-weight:400;src:url(/guide/fonts/prompt-thai-400.woff2) format("woff2");unicode-range:U+0E01-0E5B,U+200C-200D,U+25CC;font-display:swap}
@font-face{font-family:"Prompt";font-weight:600;src:url(/guide/fonts/prompt-thai-600.woff2) format("woff2");unicode-range:U+0E01-0E5B,U+200C-200D,U+25CC;font-display:swap}
@font-face{font-family:"Prompt";font-weight:400;src:url(/guide/fonts/prompt-latin-400.woff2) format("woff2");unicode-range:U+0000-00FF,U+2000-206F,U+2190-2193;font-display:swap}
@font-face{font-family:"Prompt";font-weight:600;src:url(/guide/fonts/prompt-latin-600.woff2) format("woff2");unicode-range:U+0000-00FF,U+2000-206F,U+2190-2193;font-display:swap}
:root{color-scheme:light;--cup:#15803D;--cup-bg:rgba(21,128,61,.12);--bg:#F4F4F5;--card:#FFFFFF;--soft:#F7F7F8;--line:#EAEAEC;--ink:#0B0B0C;--sub:#6B6B70;--mute:#A3A3A8;--track:#EFEFF1;--shadow:0 1px 2px rgba(0,0,0,.04),0 12px 32px -18px rgba(0,0,0,.18);--tool:#ECECEE;--hl:rgba(255,255,255,.14);--hc:rgba(255,255,255,.12);--dash:#C8C8CD;--up:#5BE08A;--up-bg:rgba(91,224,138,.16);--down:#FF8A80;--down-bg:rgba(255,138,128,.16)}
@media (prefers-color-scheme:dark){:root{color-scheme:dark;--cup:#5BE08A;--cup-bg:rgba(91,224,138,.16);--bg:#0F0F11;--card:#1A1A1D;--soft:#222226;--line:#2B2B30;--ink:#F4F4F6;--sub:#A3A3AA;--mute:#6E6E76;--track:#2A2A2F;--shadow:0 1px 0 rgba(255,255,255,.03) inset;--tool:#16161A;--hl:rgba(0,0,0,.12);--hc:rgba(0,0,0,.08);--dash:#3C3C43;--up:#15803D;--up-bg:rgba(21,128,61,.12);--down:#B42318;--down-bg:rgba(180,35,24,.1)}}
*{box-sizing:border-box}html{background:var(--bg)}body{margin:0;color:var(--ink);font:15px/1.5 "Prompt",-apple-system,BlinkMacSystemFont,"Sukhumvit Set","Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
main{max-width:1180px;margin:0 auto;padding:22px 16px 56px}
.top{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:18px}.brand{display:flex;align-items:center;gap:10px;font-weight:600}
.mark{width:34px;height:34px;border-radius:10px;background:var(--ink);color:var(--bg);display:grid;place-items:center;font-weight:600;font-size:15px;letter-spacing:-.02em}
.crumb{color:var(--sub);font-weight:400}.top .sp{flex:1}
.seg{display:inline-flex;flex-wrap:wrap;max-width:100%;padding:4px;gap:2px;border-radius:12px;background:var(--card);border:1px solid var(--line)}
.seg a,.seg button{border:0;background:none;color:var(--sub);font:inherit;font-size:.86rem;padding:6px 12px;border-radius:9px;text-decoration:none;cursor:pointer;white-space:nowrap}
.seg .on{background:var(--ink);color:var(--bg);font-weight:600}
h1{font-size:1.7rem;line-height:1.2;margin:0;font-weight:600;letter-spacing:-.01em}.lead{color:var(--sub);margin:4px 0 0;font-size:.9rem}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin:18px 0 12px}
.kpi{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px;box-shadow:var(--shadow);display:grid;grid-template-columns:1fr auto;gap:2px 10px;align-items:start}
.kpi .k{color:var(--sub);font-size:.84rem}.kpi .v{font-size:1.85rem;line-height:1.15;font-weight:600;font-variant-numeric:tabular-nums;grid-column:1}
.kpi .tile{grid-column:2;grid-row:1/span 2;width:40px;height:40px;border-radius:12px;background:var(--soft);border:1px solid var(--line);display:grid;place-items:center}
.kpi .tile .ico{width:20px;height:20px}.kpi .s{grid-column:1/-1;color:var(--mute);font-size:.78rem;display:flex;gap:6px;align-items:center}
.ico{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.delta{display:inline-flex;align-items:center;gap:2px;color:var(--ink);font-weight:600;font-size:.78rem;padding:1px 7px;border-radius:999px;background:var(--soft);border:1px solid var(--line)}.delta .ico{width:12px;height:12px;stroke-width:2.4}.delta.flat{color:var(--sub);font-weight:400}
.grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:12px}
.card{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:18px;box-shadow:var(--shadow);min-width:0}
.card header{display:flex;align-items:center;gap:10px;justify-content:space-between;margin-bottom:12px;flex-wrap:wrap}.card h2{font-size:1rem;margin:0;font-weight:600}
.s4{grid-column:span 4}.s6{grid-column:span 6}.s5{grid-column:span 5}.s7{grid-column:span 7}.s8{grid-column:span 8}.s12{grid-column:span 12}
.minis{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;margin-top:12px;align-items:start}
@media (max-width:900px){.grid>*{grid-column:1/-1}}
.note{color:var(--mute);font-size:.78rem;margin:12px 0 0}.empty{color:var(--sub);font-size:.88rem;margin:4px 0}
.bars{list-style:none;margin:0;padding:0;display:grid;gap:12px}.bars li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 10px;font-size:.9rem}
.bl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bn{font-variant-numeric:tabular-nums;font-weight:600;text-align:right}.bn small{color:var(--mute);font-weight:400;margin-left:4px}
.track{grid-column:1/-1;height:6px;border-radius:3px;background:var(--track);overflow:hidden}.track i{display:block;height:100%;border-radius:3px;background:var(--ink)}
.chart{position:relative}.chart svg{display:block;width:100%;height:auto;overflow:visible}
.gl{stroke:var(--line);stroke-width:1}.ax{fill:var(--mute);font-size:11px;font-family:inherit}
.line{fill:none;stroke:var(--ink);stroke-width:2;stroke-linejoin:round;stroke-linecap:round}.ga{stop-color:var(--ink);stop-opacity:.12}.gb{stop-color:var(--ink);stop-opacity:0}
.end{fill:var(--ink);stroke:var(--card);stroke-width:2}.cross{stroke:var(--mute);stroke-dasharray:3 3;opacity:0}.dot{fill:var(--card);stroke:var(--ink);stroke-width:2;opacity:0}
.chart.hover .cross,.chart.hover .dot{opacity:1}.hit{fill:transparent;cursor:crosshair;touch-action:pan-y}
@media (max-width:600px){.ax{font-size:20px}.end{r:7px}.dot{r:8px}}
.tip{position:absolute;top:0;transform:translateX(-50%);box-shadow:0 6px 16px -6px rgba(0,0,0,.35);background:var(--ink);color:var(--bg);font-size:.78rem;padding:5px 9px;border-radius:8px;white-space:nowrap;pointer-events:none}.tip b{font-size:.9rem;margin-right:4px}
details.table{margin-top:10px}details.table summary{cursor:pointer;color:var(--sub);font-size:.84rem}
table{width:100%;border-collapse:collapse;font-size:.86rem;font-variant-numeric:tabular-nums}th,td{padding:8px 6px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}th:first-child,td:first-child{text-align:left}th{color:var(--sub);font-weight:400;font-size:.8rem}tr:last-child td{border-bottom:0}
.scroll{overflow-x:auto;margin:0 -4px;padding:0 4px}
.wrap1 td:first-child{white-space:normal;min-width:8.5em;line-height:1.35}
.fun{display:grid;grid-template-columns:minmax(120px,1.2fr) minmax(0,2fr) 108px 48px;gap:10px;align-items:center;padding:7px 0;font-size:.88rem;border-bottom:1px solid var(--line)}.fun:last-of-type{border-bottom:0}
.fun .track{grid-column:auto;height:10px;border-radius:5px}.fun .fn{text-align:right;font-weight:600;font-variant-numeric:tabular-nums}.fun .fp{text-align:right;color:var(--sub);font-variant-numeric:tabular-nums}
.fun .dr{grid-column:1/-1;margin-top:-6px;color:var(--mute);font-size:.75rem;padding-left:0}
@media (max-width:520px){.fun{grid-template-columns:minmax(0,1fr) auto 42px}.fun .track{grid-column:1/-1;grid-row:2}}
.gwrap{display:grid;place-items:center;padding:4px 0 0}.gauge{width:min(240px,100%)}.gt,.gv{fill:none;stroke-width:16;stroke-linecap:round}.gt{stroke:var(--track)}.gv{stroke:var(--ink)}.gp{fill:var(--ink);font-size:30px;font-weight:600;font-family:inherit}
.gsub{text-align:center;color:var(--sub);font-size:.86rem;margin:2px 0 0}.gsub b{color:var(--ink)}
.link{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line)}.link:last-of-type{border-bottom:0}
.link b{font-size:.92rem;font-weight:600}.link b small{color:var(--mute);font-size:.78rem;font-weight:400;margin-left:6px}
.link code{grid-column:1;min-width:0;overflow-wrap:anywhere;font:12px ui-monospace,Menlo,monospace;color:var(--sub);-webkit-user-select:all;user-select:all}
.link button{grid-column:2;grid-row:1/span 2;border:1px solid var(--line);border-radius:10px;padding:7px 14px;background:var(--soft);color:var(--ink);font:inherit;font-weight:600;font-size:.82rem;cursor:pointer;white-space:nowrap}
.link button.done{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.views{display:flex;gap:4px;padding:5px;margin:0 0 18px;border-radius:16px;background:var(--card);border:1px solid var(--line);box-shadow:var(--shadow)}
.views button{flex:1;min-width:0;border:0;background:none;color:var(--sub);font:inherit;font-weight:600;font-size:.98rem;padding:10px 12px;border-radius:12px;cursor:pointer}
.views button.on{background:var(--ink);color:var(--bg)}
.foot{color:var(--mute);font-size:.78rem;margin-top:22px;text-align:center}
/* ชั้นความสำคัญ: สรุป (แถบดำ) → รายละเอียดสำคัญ (การ์ดขาว) → เครื่องมือ (การ์ดเทา) → พับเก็บ (เส้นประ ไม่มีเงา) */
.hero{background:var(--ink);color:var(--bg);border-radius:22px;padding:20px 22px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin:16px 0 4px;box-shadow:var(--shadow)}
.hero.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.hero .hk{display:grid;gap:4px;align-content:start;min-width:0}.hero .hk+.hk{border-left:1px solid var(--hl);padding-left:20px}
.hero .k{font-size:.86rem;opacity:.75}.hero .v{font-size:2.5rem;line-height:1.08;font-weight:600;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.hero .v.txt{font-size:1.3rem;line-height:1.3;padding:6px 0 4px}.hero .v .u{font-size:.95rem;font-weight:400;opacity:.75;margin-left:8px}
.hero .s{font-size:.8rem;opacity:.85;display:flex;gap:4px 8px;align-items:center;flex-wrap:wrap}
.hero .delta{background:var(--hc);border-color:transparent;color:inherit}.hero .delta.flat{color:inherit;opacity:.8}
.chg{font-weight:700;padding:1px 9px;border-radius:999px;font-variant-numeric:tabular-nums;font-size:.86rem}.chg.up{color:var(--up);background:var(--up-bg)}.chg.down{color:var(--down);background:var(--down-bg)}.chg.flat{background:var(--hc)}
.chg.sm{font-size:.78rem;font-weight:600;padding:1px 8px;margin-right:8px;vertical-align:1px}.card .chg.up{color:var(--cup);background:var(--cup-bg)}.card .chg.flat{color:var(--mute);background:var(--soft)}
.ai{width:18px;height:18px;border-radius:5px;vertical-align:-4px;margin-right:8px;box-shadow:0 0 0 1px var(--line)}
.hero .warn{grid-column:1/-1;border-top:1px solid var(--hl);padding-top:12px;font-size:.86rem;font-weight:600}
@media (max-width:900px){.hero.n4{grid-template-columns:repeat(2,minmax(0,1fr))}.hero.n4 .hk:nth-child(3){border-left:0;padding-left:0}.hero.n4 .hk:nth-child(n+3){border-top:1px solid var(--hl);padding-top:14px}}
@media (max-width:700px){.hero,.hero.n4{grid-template-columns:minmax(0,1fr);gap:10px;padding:16px 18px}.hero .hk{grid-template-columns:minmax(0,1fr) auto;align-items:baseline;column-gap:12px}.hero .k{grid-column:1}.hero .v{grid-column:2;grid-row:1/span 2;font-size:2rem;text-align:right}.hero .v.txt{font-size:1.05rem;padding:0;max-width:11em}.hero .s{grid-column:1}.hero .hk+.hk{border-left:0;padding-left:0;border-top:1px solid var(--hl);padding-top:10px}}
.tier{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px;margin:26px 4px 10px}.tier h2{font-size:.95rem;font-weight:600;margin:0}.tier p{margin:0;color:var(--mute);font-size:.8rem}
.card.tool{background:var(--tool);box-shadow:none}.card.tool .link button{background:var(--card)}
.cols2{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));column-gap:28px}.cols2 .link:last-of-type{border-bottom:1px solid var(--line)}
details.more{margin-top:26px;border:1.5px dashed var(--dash);border-radius:20px;padding:0 12px}
details.more>summary{cursor:pointer;list-style:none;padding:14px 4px;display:flex;align-items:center;gap:10px;font-weight:600}
details.more>summary::-webkit-details-marker{display:none}
details.more>summary small{color:var(--mute);font-weight:400;font-size:.8rem}
details.more>summary::after{content:"+";margin-left:auto;width:26px;height:26px;border-radius:9px;background:var(--card);border:1px solid var(--line);display:grid;place-items:center;color:var(--sub)}
details.more[open]>summary::after{content:"−"}
details.more .minis{margin:0 0 14px}details.more .card{box-shadow:none;background:transparent}
details.more .kpi{box-shadow:none;background:transparent}
/* กราฟรายชั่วโมงของ /vocab500: 24 แท่ง ชี้หรือแตะแท่งไหน บรรทัดบนบอกจำนวนกับแอป */
.dayp{border:1px solid var(--line);border-radius:10px;background:var(--soft);color:var(--ink);font:inherit;font-size:.86rem;font-weight:600;padding:6px 10px;max-width:100%}
.hh-read{display:grid;grid-template-columns:auto 1fr auto;align-items:baseline;gap:2px 10px;margin:14px 0 8px;font-size:.9rem;color:var(--sub)}.hh-read b{color:var(--ink);font-size:1.05rem;font-weight:600;font-variant-numeric:tabular-nums}
.hh-read .apps{grid-column:1/-1;display:flex;flex-wrap:wrap;align-content:flex-start;gap:0 14px;font-size:.84rem;min-height:1.5em;font-variant-numeric:tabular-nums}
.hh-plot{display:grid;grid-template-columns:repeat(24,minmax(0,1fr));height:190px;border-bottom:1px solid var(--dash);cursor:pointer;touch-action:pan-y;user-select:none;-webkit-user-select:none}
.hh-plot>div{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;min-width:0;border-radius:8px 8px 0 0}
.hh-plot>div.on{background:var(--track)}
.hh-plot b{font-size:.76rem;line-height:20px;font-weight:600;font-variant-numeric:tabular-nums;visibility:hidden}.hh-plot .on b,.hh-plot .peak b{visibility:visible}
.hh-plot i{display:block;width:min(22px,calc(100% - 3px));border-radius:4px 4px 0 0;background:var(--ink)}
.hh-ax{display:grid;grid-template-columns:repeat(24,minmax(0,1fr));color:var(--mute);font-size:.74rem;font-variant-numeric:tabular-nums;margin-top:5px;height:1.5em}.hh-ax span{display:flex;justify-content:center;white-space:nowrap;min-width:0}
@media (max-width:380px){.hh-read .pk{display:none}}
@media (max-width:600px){.dayp{font-size:16px}.hourly .seg{display:flex}.hourly .seg button{flex:1 1 auto;padding:7px 5px}.hh-read .apps{min-height:3em;gap:0 10px;font-size:.8rem}.hh-plot{height:160px}.hh-ax .odd{visibility:hidden}}
`;

// ชี้/แตะกราฟ = ขึ้นค่าของวันนั้น, แท็บสลับกราฟ, ปุ่ม Copy ลิงก์ (ไม่ใช้ template literal ในนี้ เพราะทั้งก้อนอยู่ใน template ของหน้า)
const JS = `
document.querySelectorAll(".chart").forEach(function (c) {
  var xs = JSON.parse(c.dataset.x), ys = JSON.parse(c.dataset.y), vs = JSON.parse(c.dataset.v);
  var svg = c.querySelector("svg"), cross = c.querySelector(".cross"), dot = c.querySelector(".dot"), tip = c.querySelector(".tip");
  function move(e) {
    var r = svg.getBoundingClientRect(), vx = (e.clientX - r.left) / r.width * ${CW}, i = 0;
    xs.forEach(function (x, j) { if (Math.abs(x - vx) < Math.abs(xs[i] - vx)) i = j; });
    cross.setAttribute("x1", xs[i]); cross.setAttribute("x2", xs[i]); dot.setAttribute("cx", xs[i]); dot.setAttribute("cy", ys[i]);
    tip.innerHTML = "<b>" + vs[i][1].toLocaleString("en-US") + "</b>" + vs[i][0]; tip.hidden = false;
    var py = ys[i] / ${CH} * r.height; // ป้ายอยู่เหนือจุด ถ้าที่ไม่พอให้อยู่ใต้จุด
    tip.style.left = Math.min(88, Math.max(12, xs[i] / ${CW} * 100)) + "%"; tip.style.top = (py > 46 ? py - 42 : py + 14) + "px"; c.classList.add("hover");
  }
  svg.addEventListener("pointermove", move); svg.addEventListener("pointerdown", move);
  svg.addEventListener("pointerleave", function (e) { if (e.pointerType !== "mouse") return; c.classList.remove("hover"); tip.hidden = true; }); // แตะบนมือถือ: ค่าค้างไว้ให้อ่าน
});
document.querySelectorAll("[data-tab]").forEach(function (b) {
  b.addEventListener("click", function () {
    var box = b.closest(".card");
    box.querySelectorAll("[data-tab]").forEach(function (x) { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
    box.querySelectorAll(".chart").forEach(function (c) { c.hidden = c.id !== b.dataset.tab; });
  });
});
// แท็บใหญ่ Widget / หน้ารวมลิงก์ (จำไว้ในลิงก์ &v=links ให้กดเปลี่ยนช่วงวันแล้วยังอยู่แท็บเดิม)
document.querySelectorAll("[data-view]").forEach(function (b) {
  b.addEventListener("click", function () {
    var v = b.dataset.view, q = function (u) { return u.replace(/&v=links/, "") + (v === "links" ? "&v=links" : ""); };
    document.querySelectorAll("[data-view]").forEach(function (x) { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", x === b); });
    document.querySelectorAll(".view").forEach(function (s) { s.hidden = s.id !== "v-" + v; });
    document.querySelectorAll("a[data-d]").forEach(function (a) { a.setAttribute("href", q(a.getAttribute("href"))); });
    try { history.replaceState(null, "", location.pathname + q(location.search)); } catch (e) {}
  });
});
// กราฟรายชั่วโมงของ /vocab500: เลือกวัน เลือกเรื่อง แล้วชี้หรือแตะแท่งดูแอปที่มา (ปกติเลือกชั่วโมงที่มากสุดไว้ให้)
document.querySelectorAll(".hourly").forEach(function (c) {
  var D = JSON.parse(c.querySelector("script").textContent), sel = c.querySelector("select"), tabs = c.querySelectorAll("[data-hk]");
  var plot = c.querySelector(".hh-plot"), read = c.querySelector(".hh-read"), body = c.querySelector("tbody"), kind = "open", peak = -1, all = 0;
  Object.keys(D.d).forEach(function (day) { // "open,20:tiktok,3;buy:bar,21:x,1" → { open: { 20: { tiktok: 3 } }, buy: { 21: { x: 1 } } } (buy:bar กับ buy:quiz รวมเป็น buy)
    var o = {};
    D.d[day].split(";").forEach(function (t) { var p = t.split(","); if (p.length !== 3) return; var k = p[0].split(":")[0], h = p[1].slice(0, 2), a = p[1].slice(3), s = o[k] || (o[k] = {}), x = s[h] || (s[h] = {}); x[a] = (x[a] || 0) + +p[2]; });
    D.d[day] = o;
  });
  var pad = function (h) { return (h < 10 ? "0" : "") + h; }, num = function (n) { return n.toLocaleString("en-US"); };
  var at = function (k, h) { return ((D.d[sel.value] || {})[k] || {})[pad(h)] || {}; };
  var total = function (o) { return Object.keys(o).reduce(function (a, k) { return a + o[k]; }, 0); };
  var add = function (to, tag, text, cls) { var e = document.createElement(tag); if (text !== null) e.textContent = text; if (cls) e.className = cls; to.appendChild(e); return e; };
  var ahead = function (h) { return sel.value === D.today && h > D.hour; }; // วันนี้ยังไม่ถึงชั่วโมงนั้น
  function show(h) {
    Array.prototype.forEach.call(plot.children, function (x, i) { x.classList.toggle("on", i === h); });
    read.textContent = "";
    var o = all ? at(kind, h) : {}, n = total(o), apps;
    add(read, "b", all ? pad(h) + ":00–" + pad(h) + ":59" : sel.value === D.today ? "วันนี้ยังไม่มี" : "วันนั้นไม่มี");
    var c1 = add(read, "span", !all ? "" : ahead(h) ? "ยังไม่ถึงเวลา" : num(n) + " เครื่อง");
    if (all && h === peak) add(c1, "span", " · มากสุด", "pk");
    add(read, "span", "ทั้งวัน " + num(all));
    apps = add(read, "span", null, "apps"); // เว้นที่ไว้เสมอ กราฟจะได้ไม่ขยับตอนเปลี่ยนแท่ง
    var by = Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }), rest = by.length > 5 ? by.splice(4) : []; // เกิน 5 แอป: 4 แอปแรก + อื่นๆ (จอ 360 พอดี 2 บรรทัด)
    by.forEach(function (a) { add(apps, "span", (D.apps[a] || a) + " " + num(o[a])); });
    if (rest.length) add(apps, "span", "อื่นๆ " + num(rest.reduce(function (t, a) { return t + o[a]; }, 0)));
  }
  function draw() {
    var ns = [], h, max = 0;
    for (h = 0; h < 24; h++) { ns.push(total(at(kind, h))); if (ns[h] > max) { max = ns[h]; peak = h; } }
    if (!max) peak = -1;
    all = ns.reduce(function (a, n) { return a + n; }, 0);
    plot.textContent = "";
    ns.forEach(function (n, i) { var x = add(plot, "div", null, i === peak ? "peak" : ""); if (n) { add(x, "b", num(n)); add(x, "i", null).style.height = "max(3px, calc((100% - 22px) * " + (n / max).toFixed(4) + "))"; } });
    show(peak);
    body.textContent = "";
    for (h = 0; h < 24; h++) {
      var row = Array.prototype.map.call(tabs, function (t) { return total(at(t.dataset.hk, h)); });
      if (!row.some(Boolean)) continue;
      var tr = add(body, "tr", null); add(tr, "td", pad(h) + ":00"); row.forEach(function (n) { add(tr, "td", num(n)); });
    }
    if (!body.children.length) add(add(body, "tr", null), "td", "ยังไม่มีข้อมูล").colSpan = tabs.length + 1;
  }
  function pick(e) { var r = plot.getBoundingClientRect(); if (all) show(Math.min(23, Math.max(0, Math.floor((e.clientX - r.left) / r.width * 24)))); }
  plot.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") pick(e); });
  plot.addEventListener("click", pick);
  plot.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") show(peak); });
  sel.addEventListener("change", draw);
  tabs.forEach(function (b) { b.addEventListener("click", function () { kind = b.dataset.hk; tabs.forEach(function (x) { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); draw(); }); });
  draw();
});
document.querySelectorAll(".link button").forEach(function (b) {
  b.addEventListener("click", function () {
    var done = function (t) { b.textContent = t; b.classList.add("done"); setTimeout(function () { b.textContent = "Copy"; b.classList.remove("done"); }, 1600); };
    navigator.clipboard.writeText(b.dataset.url).then(function () { done("Copied!"); }, function () { getSelection().selectAllChildren(b.parentNode.querySelector("code")); done("กดค้างเพื่อ Copy"); });
  });
});`;

function page(body) {
  return new Response(`<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><meta name="referrer" content="no-referrer"><title>สถิติ BearWithYou</title><style>${CSS}</style></head>
<body><main>${body}</main><script>${JS}</script></body></html>`, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
}
const topbar = right => `<div class="top"><div class="brand"><span class="mark" aria-hidden="true">B</span>BearWithYou <span class="crumb">/ สถิติ</span></div><span class="sp"></span>${right || ""}</div>`;

// หน้าลองทำก่อนซื้อ (links/<สินค้า>/ เช่น /vocab500): exam k1 = <สินค้า>:open | start | done:<คะแนน> | buy:<ปุ่ม>, k2 = แอป
const EXAM_STEP = [["open", "เปิดหน้า"], ["start", "เริ่มทำ"], ["done", "ทำจบ"], ["buy", "กดซื้อ"]];
const BUY_AT = { bar: "แถบล่างจอ", quiz: "หลังทำจบ" };
// รายชั่วโมงของ /vocab500 (kind hour, k2 = <ชั่วโมงไทย>:<แอป>) ไว้ดูว่าโพสต์พาคนมากดตอนไหน เลือกวันและเรื่องได้ในหน้าเลย (วาดด้วย JS ด้านบน)
const HOUR_STEP = [["open", "เปิดหน้า"], ["start", "เริ่มทำ"], ["letter", "จดหมาย"], ["code", "ใช้โค้ด"], ["buy", "กดซื้อ"]];
const TH_D = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
function hourCard(rows, today, hour) {
  const d = { [today]: "" };
  for (const r of rows) d[r.day] = r.t;
  const apps = Object.fromEntries(Object.entries(APP).map(([k, name]) => [k, name.replace(/ [(/].*$/, "")])); // ชื่อสั้น เช่น Safari
  const days = Object.keys(d).sort().reverse();
  const pick = `<select class="dayp" aria-label="เลือกวัน">${days.map(x => `<option value="${x}">${TH_D[new Date(x + "T00:00:00Z").getUTCDay()]} ${thDate(x)}${x === today ? " (วันนี้)" : ""}</option>`).join("")}</select>`;
  const tabs = `<div class="seg" role="group" aria-label="เลือกเรื่อง">${HOUR_STEP.map(([k, name], i) => `<button type="button" data-hk="${k}" aria-pressed="${!i}" class="${i ? "" : "on"}">${name}</button>`).join("")}</div>`;
  const axis = Array.from({ length: 24 }, (_, h) => `<span${h % 6 ? ' class="odd"' : ""}>${h % 3 ? "" : String(h).padStart(2, "0") + ":00"}</span>`).join("");
  const table = `<details class="table"><summary>ดูเป็นตาราง</summary><div class="scroll"><table><thead><tr><th>เวลา</th>${HOUR_STEP.map(x => `<th>${x[1]}</th>`).join("")}</tr></thead><tbody></tbody></table></div></details>`;
  return card("s12 hourly", "รายชั่วโมง /vocab500", `${tabs}<p class="hh-read" aria-live="polite"></p><div class="hh-plot" role="img" aria-label="กราฟรายชั่วโมง ตัวเลขอยู่ในตารางด้านล่าง"></div><div class="hh-ax" aria-hidden="true">${axis}</div>${table}<script type="application/json">${JSON.stringify({ today, hour, d, apps }).replace(/</g, "\\u003c")}</script>`,
    { aside: pick, note: "แตะแท่งเพื่อดูว่ามาจากแอปไหน · เวลาไทย · จดหมาย = เปิดจดหมายที่มีโค้ด · นับเครื่องละไม่เกิน 1 ครั้งต่อวัน คนที่กลับมาอีกในวันเดียวกันอยู่ในชั่วโมงแรกที่กด · เลือกวันได้ตั้งแต่วันที่เริ่มเก็บรายชั่วโมง" });
}
function examCards(exam, examToday = [], hours = "") {
  const part = (r, i) => r.k1.split(":")[i] || "";
  const products = [...new Set(exam.map(r => part(r, 0)))].filter(p => p && p !== "other");
  if (!products.length) return card("s12", "หน้าลองทำก่อนซื้อ", `<p class="empty">ยังไม่มีข้อมูล</p>`, { note: "นับจากหน้า bearwithyou.pages.dev/vocab500 (เปิดหน้า → เริ่มทำ → ทำจบ → กดซื้อ)" }) + hours;
  return products.map(p => {
    const rows = exam.filter(r => part(r, 0) === p), n = s => sum(rows.filter(r => part(r, 1) === s)), base = n("open") || 1;
    const now = examToday.filter(r => part(r, 0) === p), nt = (s, x) => sum(now.filter(r => part(r, 1) === s && (x === undefined || part(r, 2) === x))); // วันนี้
    const funnel = EXAM_STEP.map(([s, name]) => `<div class="fun"><span>${name}</span><span class="track"><i style="width:${Math.max(1.5, n(s) / base * 100).toFixed(1)}%"></i></span><span class="fn">${plus(nt(s))}${fmt(n(s))}</span><span class="fp">${Math.round(n(s) / base * 100)}%</span></div>`).join("");
    const scores = group(rows.filter(r => part(r, 1) === "done"), r => part(r, 2)).sort((a, b) => +b[0] - +a[0]);
    const buys = group(rows.filter(r => part(r, 1) === "buy"), r => part(r, 2));
    const sub = t => `<p class="lead" style="margin:0 0 10px">${t}</p>`;
    return card("s7", `หน้าลองทำ /${esc(p)}`, funnel, { note: "นับเครื่องละไม่เกิน 1 ครั้งต่อวันต่อขั้น · ป้ายสีเขียว = เพิ่มวันนี้ · เปอร์เซ็นต์เทียบกับเปิดหน้า · กดซื้อ = กดปุ่มที่พาไป LINE (ยังไม่ใช่ยอดขายจริง)" }) +
      card("s5", `/${esc(p)} คะแนนและปุ่มซื้อ`, `${sub("คะแนนที่ได้")}${bars(scores, s => `ได้ ${s} คะแนน`, undefined, s => nt("done", s))}<div style="height:16px"></div>${sub("กดซื้อจากปุ่มไหน")}${bars(buys, b => BUY_AT[b] || b, undefined, b => nt("buy", b))}`, { note: "คะแนนนับรอบแรกที่ทำจบในวันนั้น · ปุ่มซื้อนับปุ่มแรกที่กดในวันนั้น · ป้ายสีเขียว = เพิ่มวันนี้" }) +
      (p === "vocab500" ? hours : "");
  }).join("");
}

// แท็บ "หน้ารวมลิงก์" (bearwithyou.pages.dev): hub k1 = home / home:<ป้าย> (เปิดหน้า) หรือ id ปุ่ม (กด), k2 = แอป · link k1 = ชื่อลิงก์ย่อ
function linksView({ of, ofToday, perDay, prevSum, dayList, today, days, quota, warn, hours }) {
  const isOpen = r => r.k1 === "home" || r.k1.startsWith("home:");
  const hub = of("hub"), opens = hub.filter(isOpen), clicks = hub.filter(r => !isOpen(r)), shorts = of("link");
  const hubToday = ofToday("hub"), opensToday = hubToday.filter(isOpen), clicksToday = hubToday.filter(r => !isOpen(r)); // วันนี้ (ป้าย +N)
  const opened = sum(opens);
  const site = LINKS.site, host = site.replace("https://", "");
  const srcOf = r => r.k1.slice(5);
  const CH = [["c-hub", "เปิด BearLink", d => perDay("hub", d, 1)], ["c-click", "กดปุ่ม", d => perDay("hub", d, 0)]];
  const tabs = `<div class="seg" role="group" aria-label="เลือกกราฟ">${CH.map(([id, name], i) => `<button type="button" data-tab="${id}" aria-pressed="${!i}" class="${i ? "" : "on"}">${name}</button>`).join("")}</div>`;
  const charts = CH.map(([id, , at], i) => lineChart(id, dayList.map(d => [d, at(d)]), i > 0)).join("");
  const table = `<details class="table"><summary>ดูเป็นตาราง</summary><div class="scroll"><table><tr><th>วัน</th>${CH.map(c => `<th>${c[1]}</th>`).join("")}</tr>${dayList.slice().reverse().map(d => `<tr><td>${thDate(d)}${d === today ? " (วันนี้)" : ""}</td>${CH.map(c => `<td>${fmt(c[2](d))}</td>`).join("")}</tr>`).join("")}</table></div></details>`;

  // มาจากลิงก์ไหน (/tt /ig ...)
  const entryTitle = new Map(LINKS.entry.map(e => [e.name, e.title]));
  const srcName = s => (!s ? "เข้าตรง" : entryTitle.has(s) ? `/${s} ${entryTitle.get(s)}` : `?src=${s}`);

  // กดปุ่มไหน แยกแอป (คอลัมน์ = แอปที่เปิดหน้ามากสุด 4 อันดับ ที่เหลือรวมเป็น อื่นๆ)
  const apps = group(hub, r => r.k2).slice(0, 4).map(x => x[0]);
  const cells = list => [...apps.map(a => sum(list.filter(r => r.k2 === a))), sum(list.filter(r => !apps.includes(r.k2)))].map(n => `<td>${fmt(n)}</td>`).join("");
  const titles = new Map(LINKS.buttons.map(b => [b.id, b.title]));
  const ids = [...new Set([...LINKS.buttons.map(b => b.id), ...clicks.map(r => r.k1)])].map(id => [id, clicks.filter(r => r.k1 === id)]).sort((a, b) => sum(b[1]) - sum(a[1]));
  const btnTable = `<div class="scroll"><table class="wrap1"><tr><th>ปุ่ม</th><th>กด</th><th>ต่อการเปิด</th>${apps.map(a => `<th>${esc(APP[a] || a)}</th>`).join("")}<th>อื่นๆ</th></tr>
<tr><td><b>เปิดหน้า</b></td><td><b>${fmt(opened)}</b></td><td>—</td>${cells(opens)}</tr>
${ids.map(([id, list]) => `<tr><td>${esc(titles.get(id) || id)}</td><td>${fmt(sum(list))}</td><td>${opened ? Math.round(sum(list) / opened * 100) + "%" : "—"}</td>${cells(list)}</tr>`).join("")}</table></div>`;

  // ลิงก์ให้กด Copy
  const topApp = list => { const g = group(list, r => r.k2)[0]; return g ? ` · ส่วนใหญ่จาก ${esc(APP[g[0]] || g[0])}` : ""; };
  const row = (name, link, list, verb, key = "") => `<div class="link"><b>${appIco(key)}${esc(name)}<small>${verb} ${fmt(sum(list))} ครั้ง${topApp(list)}</small></b><button type="button" data-url="${esc(link)}" aria-label="Copy ลิงก์ ${esc(name)}">Copy</button><code>${esc(link.replace("https://", ""))}</code></div>`;
  const entryLinks = LINKS.entry.map(e => row(e.title, `${site}/${e.name}`, opens.filter(r => srcOf(r) === e.name), "เปิด", e.name)).join("") + row("เข้าตรง", `${site}/`, opens.filter(r => !srcOf(r)), "เปิด");
  const shortNames = [...new Set([...LINKS.short.map(x => x.name), ...shorts.map(r => r.k1)])];
  const shortLinks = shortNames.map(n => [n, shorts.filter(r => r.k1 === n)]).sort((a, b) => sum(b[1]) - sum(a[1])).map(([n, list]) => row("/" + n, `${site}/${n}`, list, "เปิด", n)).join("") || `<p class="empty">ยังไม่มีลิงก์ย่อ</p>`;

  const top = ids.find(([, list]) => sum(list) > 0);
  return `${hero([
    { label: "เปิด BearLink", value: opened, unit: "เครื่อง", change: perDay("hub", today, 1), when: "วันนี้" },
    { label: "กดปุ่มทั้งหมด", value: sum(clicks), unit: "ครั้ง", change: perDay("hub", today, 0), when: "วันนี้", sub: opened ? `เฉลี่ย ${(sum(clicks) / opened).toFixed(2)} ปุ่มต่อเครื่อง` : "" },
    { label: "ปุ่มที่คนกดมากที่สุด", value: top ? titles.get(top[0]) || top[0] : "ยังไม่มีคนกด", sub: top ? `${fmt(sum(top[1]))} ครั้ง` : "" },
  ], warn)}
${tier("รายละเอียดสำคัญ")}
<div class="grid">
${card("s8", "รายวัน", charts + table, { aside: tabs })}
${card("s4", "เปิด BearLink จาก", bars(group(opens, srcOf), srcName, appIco, s => sum(opensToday.filter(r => srcOf(r) === s))), { note: "นับจากลิงก์ bio ที่กดเข้ามา (/tt /ig …) · เข้าตรง = เปิด bearwithyou.pages.dev เฉยๆ ไม่มี /tt /ig · ป้ายสีเขียว = เพิ่มวันนี้" })}
${card("s12", "กด", bars(ids.map(([id, list]) => [id, sum(list)]), id => titles.get(id) || id, appIco, id => sum(clicksToday.filter(r => r.k1 === id))), { note: "นับเครื่องละไม่เกิน 1 ครั้งต่อปุ่มต่อวัน · ป้ายสีเขียว = เพิ่มวันนี้ · แยกตามแอปดูในรายละเอียดเพิ่มเติมด้านล่าง" })}
${examCards(of("exam"), ofToday("exam"), hours)}
</div>
${tier("เครื่องมือ", "กด Copy ไปใช้ได้เลย")}
<div class="grid">
${card("s6 tool", "ลิงก์สำหรับแปะ bio", entryLinks, { note: `หน้าเดียวกันทุกลิงก์ แค่บอกสถิติว่ามาจากไหน · นับ ${days} วันล่าสุด` })}
${card("s6 tool", "ลิงก์ย่อ", shortLinks, { note: `เปิดแล้วพาไปปลายทางทันที · นับเครื่องละไม่เกิน 1 ครั้งต่อลิงก์ต่อวัน · ${days} วันล่าสุด` })}
</div>
${more(4, `<div class="grid">
${card("s6", "เปิดเว็บจาก", bars(group(opens, r => r.k2), a => APP[a] || a, appIco), { note: "แอปที่ใช้เปิด BearLink (ปกติตรงกับ เปิด BearLink จาก ต่างกันเมื่อลิงก์ถูกเอาไปเปิดที่อื่น เช่น Copy ไปเปิดใน Safari)" })}
${card("s6", "กด แยกตามแอป", btnTable, { note: "ต่อการเปิด = เครื่องที่กดปุ่มนั้นเทียบกับเครื่องที่เปิดหน้า (เครื่องเดียวกดหลายปุ่มนับทุกปุ่ม)" })}
${card("s6", "เปิดลิงก์ย่อ", `<div class="kpi" style="padding:0;border:0"><span class="k">รวมทุกลิงก์ย่อ</span><span class="v">${fmt(sum(shorts))}</span><span class="s">${delta(sum(shorts), prevSum("link"))}เทียบ ${days} วันก่อน</span></div>`)}
${quota}
</div><div style="height:14px"></div>`)}`;
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const key = env.STATS_KEY || "";
  if (key.length < 8 || url.searchParams.get("k") !== key) return new Response("Not found", { status: 404 });
  if (!env.DB) return page(`${topbar()}<h1>ภาพรวม</h1><p class="lead">ยังไม่ได้ผูกฐานข้อมูล D1 ชื่อ DB กับโปรเจกต์นี้ (ดู RUNBOOK.md หัวข้อ "สถิติ")</p>`);
  const days = [7, 14, 30].includes(+url.searchParams.get("d")) ? +url.searchParams.get("d") : 7;
  const ago = i => bkkDay(Date.now() - i * 864e5);
  const today = ago(0), yesterday = ago(1), from = ago(days - 1), prevFrom = ago(days * 2 - 1);
  // ให้ D1 รวมตัวเลขให้ (GROUP BY) Function ได้แค่ผลรวมไม่กี่ร้อยแถว ไม่ต้องไล่ทุกแถวเอง
  // (ถ้าดึงทุกแถวมารวมใน JS ช่วง 30 วันใช้ CPU เกินเพดาน 10 ms ของแผนฟรี) · ส่งทีเดียว 6 คำสั่ง (batch)
  const OPEN = "(kind = 'hub' AND (k1 = 'home' OR k1 LIKE 'home:%'))"; // เปิดหน้ารวมลิงก์ (ไม่ใช่กดปุ่ม)
  const q = (sql, ...a) => env.DB.prepare(sql).bind(...a);
  let all = [], prevRows = [], dayRows = [], activeRows = [], todayRows = [], hourRows = [];
  try {
    [all, prevRows, dayRows, activeRows, todayRows, hourRows] = (await env.DB.batch([
      q("SELECT kind, k1, k2, SUM(n) AS n FROM daily WHERE day >= ?1 AND kind <> 'hour' GROUP BY kind, k1, k2", from), // hour = ยอดรายชั่วโมงของ /vocab500 ดึงแยกในคำสั่งสุดท้าย
      q(`SELECT kind, ${OPEN} AS o, SUM(n) AS n FROM daily WHERE day >= ?1 AND day < ?2 GROUP BY kind, o`, prevFrom, from),
      q(`SELECT day, kind, ${OPEN} AS o, SUM(n) AS n FROM daily WHERE day >= ?1 GROUP BY day, kind, o`, from),
      q("SELECT day, k1, k2, SUM(n) AS n FROM daily WHERE kind = 'active' AND day >= ?1 GROUP BY day, k1, k2", yesterday),
      q("SELECT kind, k1, k2, SUM(n) AS n FROM daily WHERE day = ?1 AND kind IN ('hub', 'exam') GROUP BY kind, k1, k2", today), // ยอดวันนี้ของแท็บหน้ารวมลิงก์ (ป้าย +N)
      q("SELECT day, group_concat(substr(k1, 10) || ',' || k2 || ',' || n, ';') AS t FROM daily WHERE kind = 'hour' AND day >= ?1 GROUP BY day", from), // การ์ดรายชั่วโมง /vocab500: วันละ 1 ข้อความ "open,20:tiktok,3;..." หน้าเว็บแยกเอง (30 วันมีได้หลายพันแถว แยกในนี้ CPU เกินเพดาน)
    ])).map(r => (r && r.results) || []);
  } catch (e) { if (/no such table/i.test(String(e && e.message || e))) await env.DB.prepare(SCHEMA).run(); else throw e; }
  const byKind = new Map();
  for (const r of all) { const l = byKind.get(r.kind); if (l) l.push(r); else byKind.set(r.kind, [r]); }
  const of = kind => byKind.get(kind) || [];
  const ofToday = kind => todayRows.filter(r => r.kind === kind);
  const daily = new Map();
  for (const r of dayRows) { const k = `${r.kind}|${r.o ? 1 : 0}|${r.day}`; daily.set(k, (daily.get(k) || 0) + r.n); }
  const perDay = (kind, d, o = 0) => daily.get(`${kind}|${o}|${d}`) || 0; // ยอดของชนิดนั้นในวันนั้น
  const prevSum = (kind, o) => sum(prevRows.filter(r => r.kind === kind && (o === undefined || Boolean(r.o) === o)));
  const visits = of("visit"), steps = of("step"), copies = of("copy");
  const latest = perDay("active", yesterday) ? yesterday : today, latestName = latest === today ? "วันนี้" : "เมื่อวาน";
  const live = activeRows.filter(r => r.day === latest);
  const part = (s, i) => String(s).split(":")[i] || "-";
  const dayList = Array.from({ length: days }, (_, i) => ago(days - 1 - i)); // เก่า → ใหม่

  // ตัวเลขหลัก (เทียบกับช่วงก่อนหน้า, Widget ใช้งานเทียบวันก่อนหน้า)
  const activeNow = perDay("active", latest), activeBefore = perDay("active", latest === today ? yesterday : ago(2));
  const kpi = (icon, label, value, prev, sub) => `<div class="kpi"><span class="k">${label}</span><span class="v">${fmt(value)}</span><span class="tile">${ico(icon)}</span><span class="s">${delta(value, prev)}${sub}</span></div>`;
  const doneAll = sum(steps.filter(r => r.k1 === "done"));

  // กราฟรายวัน (แท็บละ 1 ตัวเลข)
  const CHARTS = [["c-new", "ติดตั้งจริง", "new"], ["c-active", "มี Widget", "active"], ["c-tap", "ไป Drive", "tap"], ["c-visit", "เปิดเว็บ", "visit"]];
  const tabs = `<div class="seg" role="group" aria-label="เลือกกราฟ">${CHARTS.map(([id, name], i) => `<button type="button" data-tab="${id}" aria-pressed="${!i}" class="${i ? "" : "on"}">${name}</button>`).join("")}</div>`;
  const charts = CHARTS.map(([id, , kind], i) => lineChart(id, dayList.map(d => [d, perDay(kind, d)]), i > 0)).join("");
  const dailyTable = `<details class="table"><summary>ดูเป็นตาราง</summary><div class="scroll"><table><tr><th>วัน</th><th>ติดตั้งจริง</th><th>มี Widget</th><th>ไป Drive</th><th>เปิดเว็บ</th><th>Copy</th></tr>${dayList.slice().reverse().map(d => `<tr><td>${thDate(d)}${d === today ? " (วันนี้)" : ""}</td>${["new", "active", "tap", "visit", "copy"].map(k => `<td>${fmt(perDay(k, d))}</td>`).join("")}</tr>`).join("")}</table></div></details>`;

  // หลุดขั้นไหน (หน้าแรก = จำนวนคนเปิดหน้า)
  const reach = k => (k === "visit" ? sum(visits) : sum(steps.filter(r => r.k1 === k)));
  const order = ["visit", "1", "2", "3", "4", "5", "6", "done"], base = reach("visit") || 1;
  const funnel = order.map((k, i) => {
    const n = reach(k), prev = i ? reach(order[i - 1]) : n, drop = i && prev ? Math.round((1 - n / prev) * 100) : 0;
    return `<div class="fun"><span>${esc(STEP[k])}</span><span class="track"><i style="width:${Math.max(1.5, n / base * 100).toFixed(1)}%"></i></span><span class="fn">${fmt(n)}</span><span class="fp">${Math.round(n / base * 100)}%</span>${drop > 0 ? `<span class="dr">หลุดจากขั้นก่อน ${drop}%${k === "2" ? ` · กด Copy ${fmt(sum(copies))} ครั้ง` : ""}</span>` : ""}</div>`;
  }).join("");

  // แต่ละแอป: เข้าเว็บ → กด Copy → ถึงหน้าเสร็จ
  const appRows = group(visits, r => r.k1).map(([a, n]) => {
    const c = sum(copies.filter(r => r.k2 === a)), d = sum(steps.filter(r => r.k1 === "done" && r.k2 === a));
    return `<tr><td>${appIco(a)}${esc(APP[a] || a)}</td><td>${fmt(n)}</td><td>${fmt(c)}</td><td>${fmt(d)}</td><td>${Math.round(d / (n || 1) * 100)}%</td></tr>`;
  }).join("");

  const links = SHARE.map(([src, name]) => `<div class="link"><b>${appIco(src)}${name}<small>เข้ามา ${fmt(sum(of("src").filter(r => r.k1 === src)))} คน</small></b><button type="button" data-url="${SITE}?src=${src}" aria-label="Copy ลิงก์ ${name}">Copy</button><code>${SITE.replace("https://", "")}?src=${src}</code></div>`).join("");

  // โควตา: ตาราง WITHOUT ROWID บวกเลข 1 ครั้ง = เขียน 1 แถว ผลรวมของวันนี้จึงเท่ากับจำนวนแถวที่เขียนไป
  const writes = sum(dayRows.filter(r => r.day === today));

  const extra = [...group(of("fold"), r => r.k1).map(([k, n]) => [k === "why" ? "กล่อง ทำไมต้องโหลด Scriptable?" : k === "code" ? "กล่อง โค้ดนี้ปลอดภัยไหม?" : k, n]),
    ...group(steps.filter(r => ["theme", "options", "faq"].includes(r.k1)), r => r.k1).map(([k, n]) => [{ theme: "หน้า เปลี่ยนธีมสี", options: "หน้า ปรับแต่งด้วย Parameter", faq: "หน้า คำถามที่เจอบ่อย" }[k], n]),
    ["กดปุ่ม App Store", sum(of("appstore"))], ["เปิดสคริปต์ในแอป Scriptable", sum(of("app"))], ["เปลี่ยนธีมในแอป", sum(of("theme"))]].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);

  const view = url.searchParams.get("v") === "links" ? "links" : "widget";
  const range = `<nav class="seg" aria-label="ช่วงเวลา">${[7, 14, 30].map(d => `<a class="${d === days ? "on" : ""}" data-d="${d}" href="?k=${encodeURIComponent(key)}&d=${d}${view === "links" ? "&v=links" : ""}">${d} วัน</a>`).join("")}</nav>`;
  const quota = card("s6", "ใช้โควตาฟรีวันนี้", `<div class="gwrap">${gauge(writes / WRITE_LIMIT * 100)}</div><p class="gsub">เขียน D1 <b>${fmt(writes)}</b> / 100,000 แถว</p>`, { note: "รวม Widget และ BearLink · ประมาณการ (Cloudflare รีเซ็ต 07:00 เวลาไทย) เกิน 100% = หยุดนับถึงรอบถัดไป Widget และหน้าเว็บยังใช้ได้ปกติ" });
  const usedPct = writes / WRITE_LIMIT * 100;
  const warn = usedPct >= 70 ? `ใช้โควตาฟรีวันนี้ไปแล้ว ${Math.round(usedPct)}% ถ้าเกิน 100% จะหยุดนับถึง 07:00 (Widget และหน้าเว็บยังใช้ได้ปกติ)` : "";
  const lead = `<p class="lead">${thDate(from)} – ${thDate(today)} ${today.slice(0, 4)} (เวลาไทย) · ตัวเลขรวมแบบไม่ระบุตัวตน</p>`;
  const views = `<div class="views" role="tablist" aria-label="เลือกสถิติ">${[["widget", "Widget"], ["links", "BearLink"]].map(([v, name]) => `<button type="button" role="tab" data-view="${v}" aria-selected="${v === view}" class="${v === view ? "on" : ""}">${name}</button>`).join("")}</div>`;
  return page(`${topbar(range)}
${views}
<section class="view" id="v-widget"${view === "widget" ? "" : " hidden"}>
<h1>Widget</h1>${lead}
${hero([
    { label: "ติดตั้งจริง", value: sum(of("new")), unit: "เครื่อง", change: perDay("new", today), when: "วันนี้" },
    { label: "มี Widget", value: activeNow, unit: "อัน", change: activeNow - activeBefore, when: latest === today ? "วันนี้ยังนับไม่ครบ" : "" },
    { label: "ไป Drive", value: sum(of("tap")), unit: "ครั้ง", change: perDay("tap", today), when: "วันนี้" },
    { label: "เปิดเว็บ", value: sum(visits), unit: "เครื่อง", change: perDay("visit", today), when: "วันนี้", sub: `ทำจนถึงหน้าเสร็จ ${sum(visits) ? Math.round(doneAll / sum(visits) * 100) : 0}%` },
  ], warn)}
${tier("รายละเอียดสำคัญ")}
<div class="grid">
${card("s8", "รายวัน", charts + dailyTable, { aside: tabs, note: "มี Widget = Widget แต่ละแบบในแต่ละเครื่องส่งสัญญาณวันละครั้ง (เครื่องเดียววาง Small สองตัวที่ตั้งค่าเหมือนกัน นับเป็น 1)" })}
${card("s4", "เปิดเว็บจาก", bars(group(visits, r => r.k1), a => APP[a] || a, appIco), { note: "นับทุกเครื่องที่เปิดเว็บ แยกตามแอปที่ใช้เปิด ถ้าเปิดผ่าน Safari ตรงๆ จะนับเป็น Safari" })}
${card("s12", "ติดตั้งสำเร็จ", `<div class="scroll"><table><tr><th>เปิดเว็บจาก</th><th>เปิดเว็บ</th><th>กด Copy</th><th>ถึงหน้าเสร็จ</th><th>สำเร็จ</th></tr>${appRows || `<tr><td colspan="5" class="empty">ยังไม่มีข้อมูล</td></tr>`}</table></div>`, { note: "แยกตามแอปที่ใช้เปิดเว็บ · สำเร็จ = ถึงหน้าเสร็จเทียบกับเปิดเว็บ" })}
${card("s7", "หลุดขั้นไหน", funnel, { note: "นับเครื่องละไม่เกิน 1 ครั้งต่อวัน (เข้าๆ ออกๆ ไม่นับซ้ำ) เปอร์เซ็นต์เทียบกับหน้าแรก ถ้ากระโดดข้ามขั้นด้วยแถบเลขด้านบน ขั้นที่ข้ามจะไม่ถูกนับ" })}
${card("s5", "ป้ายลิงก์ (?src=)", bars(group(of("src"), r => r.k1), x => x, appIco), { note: "มาจากลิงก์ไหน (นับเฉพาะลิงก์ที่มีป้าย) · bio-tt = มาจาก bio TikTok ผ่าน BearLink" })}
</div>
${tier("เครื่องมือ", "กด Copy ไปใช้ได้เลย")}
<div class="grid">
${card("s12 tool", "ลิงก์สำหรับส่งน้องๆ (พาไปหน้าติดตั้ง Widget ตรงๆ)", `<div class="cols2">${links}</div>`, { note: `ตัวเลข "เข้ามา" นับ ${days} วันล่าสุด · อยากแยกรายโพสต์ให้ต่อท้ายเอง เช่น ?src=tiktok-0120 (a-z 0-9 . _ - ไม่เกิน 24 ตัว) จะขึ้นในการ์ด "ป้ายลิงก์"` })}
</div>
${more(8, `<div class="minis">
${kpi("copy", "กด Copy โค้ด", sum(copies), prevSum("copy"), `เทียบ ${days} วันก่อน`)}
${card("", `ขนาดที่ใช้ (${latestName})`, bars(group(live, r => part(r.k1, 0) + ":" + part(r.k1, 1)), famName))}
${card("", `ธีม (${latestName})`, bars(group(live, r => part(r.k1, 2)), t => (t === "dark" ? "มืด" : "สว่าง")))}
${card("", `คำใน Parameter (${latestName})`, bars(group(live.flatMap(r => part(r.k2, 2).split(".").map(p => ({ k: p, n: r.n }))), r => r.k), p => (p === "-" ? "ไม่ใส่" : p)), { note: "Widget ที่ใส่หลายคำนับทุกคำ" })}
${card("", "อุปกรณ์ที่เปิดหน้าติดตั้ง", bars(group(visits, r => r.k2), d => DEV[d] || d))}
${card("", `เวอร์ชัน widget.js (${latestName})`, bars(group(live, r => part(r.k2, 0))))}
${card("", "เปิดดูเพิ่ม", bars(extra))}
</div><div class="grid" style="margin-bottom:14px">${quota}</div>`)}
</section>
<section class="view" id="v-links"${view === "links" ? "" : " hidden"}>
<h1>BearLink</h1>${lead}
${linksView({ of, ofToday, perDay, prevSum, dayList, today, days, quota, warn, hours: hourCard(hourRows, today, +bkkHour()) })}
</section>
<p class="foot">ไม่มีรหัสเครื่อง ไม่มี IP ไม่มี cookie · เก็บเป็นตัวเลขรวมเท่านั้น</p>`);
}
