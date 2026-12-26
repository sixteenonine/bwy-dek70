// ทำรูป QR ของกล่องแอด LINE ที่มีโค้ดส่วนลดอยู่ในตัว: links/vocab500/line-qr-<โค้ด>.png
// สแกนใน LINE แล้วแชทร้านเปิดพร้อมโค้ดในช่องพิมพ์ · หน้าตาเหมือน QR ของ LINE อันเดิม (จุดมน มุมมน คำว่า LINE ตรงกลาง ตัดมาจาก line-qr.png)
// เพราะ QR จุดเหลี่ยมไม่มีโลโก้ น้องไม่กล้าสแกน (เจ้าของบอก 26 ธ.ค. 69)
// ใช้: ในโฟลเดอร์ชั่วคราวนอกเว็บ  npm i qrcode@1 pngjs@7  แล้ว  node <ที่อยู่เว็บ>/tools/make-line-qr.js DEK70 @406hvyuh
const fs = require("fs"), path = require("path"), need = require("module").createRequire(process.cwd() + "/");
const QR = need("qrcode"), { PNG } = need("pngjs");
const code = process.argv[2], id = process.argv[3], dir = path.join(__dirname, "../links/vocab500");
if (!/^[A-Z0-9]{3,12}$/.test(code || "") || !/^@[a-z0-9._-]+$/i.test(id || "")) { console.error("ใช้: node make-line-qr.js DEK70 @406hvyuh"); process.exit(1); }
const url = "https://line.me/R/oaMessage/" + encodeURIComponent(id) + "/?" + code;
const q = QR.create(url, { errorCorrectionLevel: "Q" }).modules, n = q.size, M = 2, U = 14, S = (n + M * 2) * U; // Q = เสียหายได้ 25% โลโก้บังได้สบาย
const logo = PNG.sync.read(fs.readFileSync(path.join(dir, "line-qr.png"))), L = { x: 184, y: 236, w: 172, h: 68 }; // กรอบคำว่า LINE ในรูปเดิม
const k = S / logo.width, lw = L.w * k, lh = L.h * k, lx = (S - lw) / 2, ly = (S - lh) / 2;
const box = (x, y, w, r) => { const d = Math.hypot(Math.max(Math.abs(x) - w / 2 + r, 0), Math.max(Math.abs(y) - w / 2 + r, 0)); return d <= r; }; // สี่เหลี่ยมมนกลางจุด 0,0
const eyes = [[3.5, 3.5], [n - 3.5, 3.5], [3.5, n - 3.5]], isEye = (c, r) => (c < 7 && r < 7) || (c >= n - 7 && r < 7) || (c < 7 && r >= n - 7);
const hid = (c, r) => { const x = (c + M) * U, y = (r + M) * U; return x + U > lx && x < lx + lw && y + U > ly && y < ly + lh; }; // ช่องที่คำว่า LINE ทับ
function ink(px, py) { // ดำไหม ณ จุดนี้ (หน่วยพิกเซล)
  if (px >= lx && px < lx + lw && py >= ly && py < ly + lh) { const x = Math.floor(L.x + (px - lx) / k), y = Math.floor(L.y + (py - ly) / k); return logo.data[(y * logo.width + x) * 4] < 128; }
  const x = px / U - M, y = py / U - M, c = Math.floor(x), r = Math.floor(y);
  if (c < 0 || r < 0 || c >= n || r >= n) return false;
  if (isEye(c, r)) return eyes.some(([a, b]) => (box(x - a, y - b, 7, 1.7) && !box(x - a, y - b, 5, 1)) || box(x - a, y - b, 3, .75));
  return !!q.get(r, c) && !hid(c, r) && box(x - c - .5, y - r - .5, .84, .24); // จุดเล็กกว่า .84 ตัวอ่านบางตัวอ่านไม่ออก (ลองแล้ว)
}
const out = new PNG({ width: S, height: S }), A = 4;
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
  let s = 0; for (let j = 0; j < A; j++) for (let i = 0; i < A; i++) s += ink(x + (i + .5) / A, y + (j + .5) / A);
  const v = Math.round(255 * (1 - s / (A * A))), p = (y * S + x) * 4; out.data[p] = out.data[p + 1] = out.data[p + 2] = v; out.data[p + 3] = 255;
}
const file = path.join(dir, "line-qr-" + code.toLowerCase() + ".png");
fs.writeFileSync(file, PNG.sync.write(out, { colorType: 0 })); console.log(path.basename(file), S + "px", n + "x" + n, url);
