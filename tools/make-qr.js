// ทำรูป QR เป็นไฟล์ SVG (ไม่ต้องลงไลบรารีเพิ่ม) · ตอนนี้ใช้ทำ QR เพิ่มเพื่อน LINE ในกล่องสำรองหน้า /vocab500
// ใช้: node tools/make-qr.js "<ข้อความ/ลิงก์>" <ไฟล์.svg>
//   เช่น node tools/make-qr.js "https://line.me/R/ti/p/@406hvyuh" links/vocab500/line-qr.svg
// เข้ารหัสแบบ byte · แก้ผิดได้ระดับ M (~15%) · ขนาด version 1–6 (ข้อความยาวได้ถึง 106 ตัวอักษร) · ขอบขาวรอบ 4 ช่องตามมาตรฐาน
// วิธีวางจุด/สลับลาย/ข้อมูลรูปแบบ ทำตามมาตรฐาน ISO/IEC 18004 แบบเดียวกับ QR Code generator ของ Nayuki
// test/check-stats.js สร้างใหม่แล้วเทียบกับไฟล์ในเว็บ (ต้องตรงกับ config.lineId) และอ่านกลับเช็กว่าได้ข้อความเดิม
"use strict";

// ระดับ M: [จำนวนช่องแก้ผิดต่อก้อน, จำนวนก้อน, จำนวนช่องข้อมูลรวม] ของ version 1–6
const M = [null, [10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 64], [24, 2, 86], [16, 4, 108]];
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34]];

function rsMul(x, y) { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 0xFF; }
function rsDivisor(deg) {
  const r = new Array(deg).fill(0); r[deg - 1] = 1; let root = 1;
  for (let i = 0; i < deg; i++) { for (let j = 0; j < deg; j++) { r[j] = rsMul(r[j], root); if (j + 1 < deg) r[j] ^= r[j + 1]; } root = rsMul(root, 2); }
  return r;
}
function rsRemainder(data, div) {
  const r = div.map(() => 0);
  for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= rsMul(c, f); }); }
  return r;
}
function formatBits(mask) { // ระดับ M = 00
  const data = (0 << 3) | mask; let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}
const MASKS = [
  (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
  (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0,
];

function codewords(bytes, ver) {
  const [ecLen, nBlocks, nData] = M[ver], bits = [];
  const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  put(4, 4); put(bytes.length, 8); bytes.forEach(b => put(b, 8));
  const cap = nData * 8;
  put(0, Math.min(4, cap - bits.length)); while (bits.length % 8) bits.push(0);
  for (let p = 0xEC; bits.length < cap; p ^= 0xEC ^ 0x11) put(p, 8);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  const per = nData / nBlocks, div = rsDivisor(ecLen), blocks = [];
  for (let b = 0; b < nBlocks; b++) { const d = data.slice(b * per, (b + 1) * per); blocks.push([d, rsRemainder(d, div)]); }
  const out = [];
  for (let i = 0; i < per; i++) blocks.forEach(([d]) => out.push(d[i]));
  for (let i = 0; i < ecLen; i++) blocks.forEach(([, e]) => out.push(e[i]));
  return out;
}

function grid(ver) {
  const size = ver * 4 + 17, mod = [], fn = [];
  for (let y = 0; y < size; y++) { mod.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
  const set = (x, y, d) => { mod[y][x] = d; fn[y][x] = true; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]])
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
      if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4);
    }
  const A = ALIGN[ver];
  for (let i = 0; i < A.length; i++) for (let j = 0; j < A.length; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === A.length - 1) || (i === A.length - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(A[i] + dx, A[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  return { size, mod, fn, set };
}
function drawFormat(g, mask) {
  const b = formatBits(mask), bit = i => ((b >>> i) & 1) === 1, n = g.size;
  for (let i = 0; i <= 5; i++) g.set(8, i, bit(i));
  g.set(8, 7, bit(6)); g.set(8, 8, bit(7)); g.set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) g.set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) g.set(n - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) g.set(8, n - 15 + i, bit(i));
  g.set(8, n - 8, true); // จุดดำตายตัว
}
function zigzag(size, fn, each) { // ลำดับช่องข้อมูล: คู่คอลัมน์จากขวาไปซ้าย ขึ้นสลับลง ข้ามคอลัมน์ 6
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - v : v;
      if (!fn[y][x]) each(x, y);
    }
  }
}
function penalty(g) {
  const n = g.size, m = g.mod; let p = 0;
  for (let k = 0; k < 2; k++) for (let a = 0; a < n; a++) {
    let run = 1;
    for (let b = 1; b <= n; b++) {
      const cur = b < n ? (k ? m[b][a] : m[a][b]) : null, prev = k ? m[b - 1][a] : m[a][b - 1];
      if (cur === prev) run++; else { if (run >= 5) p += run - 2; run = 1; }
    }
  }
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3; }
  const pat = [true, false, true, true, true, false, true];
  for (let k = 0; k < 2; k++) for (let a = 0; a < n; a++) for (let b = 0; b + 7 <= n; b++) {
    const at = i => (k ? m[b + i][a] : m[a][b + i]);
    if (!pat.every((v, i) => at(i) === v)) continue;
    const light = (s, e) => { for (let i = s; i < e; i++) { if (i < 0 || i >= n) continue; if (k ? m[i][a] : m[a][i]) return false; } return true; };
    if (light(b - 4, b) || light(b + 7, b + 11)) p += 40;
  }
  let dark = 0; m.forEach(r => r.forEach(c => { if (c) dark++; }));
  p += Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
  return p;
}

function encode(text) {
  const bytes = [...Buffer.from(String(text), "utf8")];
  let ver = 1; while (ver <= 6 && 12 + bytes.length * 8 > M[ver][2] * 8) ver++;
  if (ver > 6) throw new Error("ข้อความยาวเกิน (ได้ถึง 106 ไบต์)");
  const cw = codewords(bytes, ver);
  let best = null;
  for (let mask = 0; mask < 8; mask++) {
    const g = grid(ver); drawFormat(g, 0);
    let i = 0; zigzag(g.size, g.fn, (x, y) => { if (i < cw.length * 8) { g.mod[y][x] = ((cw[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; } i++; });
    zigzag(g.size, g.fn, (x, y) => { if (MASKS[mask](x, y)) g.mod[y][x] = !g.mod[y][x]; });
    drawFormat(g, mask);
    const p = penalty(g);
    if (!best || p < best.p) best = { p, g, mask, ver };
  }
  return { size: best.g.size, modules: best.g.mod, mask: best.mask, version: best.ver };
}

// อ่านกลับ (ไว้ให้เทสต์เช็ก): ข้อมูลรูปแบบสองชุดตรงกัน · ถอดลาย · ช่องแก้ผิดถูก · ได้ข้อความเดิม
function decode(q) {
  const ver = (q.size - 17) / 4, g = grid(ver), m = q.modules, n = q.size;
  drawFormat(g, 0);
  const read = list => list.reduce((v, [x, y], i) => v | ((m[y][x] ? 1 : 0) << i), 0);
  const a = [], b = [];
  for (let i = 0; i <= 5; i++) a.push([8, i]); a.push([8, 7], [8, 8], [7, 8]); for (let i = 9; i < 15; i++) a.push([14 - i, 8]);
  for (let i = 0; i < 8; i++) b.push([n - 1 - i, 8]); for (let i = 8; i < 15; i++) b.push([8, n - 15 + i]);
  const f = read(a); if (f !== read(b)) throw new Error("ข้อมูลรูปแบบสองชุดไม่ตรงกัน");
  const mask = [...Array(8).keys()].find(k => formatBits(k) === f); if (mask === undefined) throw new Error("ข้อมูลรูปแบบผิด");
  const bits = []; zigzag(n, g.fn, (x, y) => bits.push(m[y][x] !== MASKS[mask](x, y)));
  const [ecLen, nBlocks, nData] = M[ver], per = nData / nBlocks, total = nData + ecLen * nBlocks, cw = [];
  for (let i = 0; i < total; i++) cw.push(bits.slice(i * 8, i * 8 + 8).reduce((v, x) => (v << 1) | (x ? 1 : 0), 0));
  const div = rsDivisor(ecLen), data = [];
  for (let blk = 0; blk < nBlocks; blk++) {
    const d = [], e = [];
    for (let i = 0; i < per; i++) d.push(cw[i * nBlocks + blk]);
    for (let i = 0; i < ecLen; i++) e.push(cw[nData + i * nBlocks + blk]);
    if (rsRemainder(d, div).some((v, i) => v !== e[i])) throw new Error("ช่องแก้ผิดไม่ตรง");
    data.push(...d);
  }
  const bs = data.flatMap(v => [7, 6, 5, 4, 3, 2, 1, 0].map(i => (v >>> i) & 1)), num = (s, l) => bs.slice(s, s + l).reduce((v, x) => (v << 1) | x, 0);
  if (num(0, 4) !== 4) throw new Error("ไม่ใช่แบบ byte");
  const len = num(4, 8), out = [];
  for (let i = 0; i < len; i++) out.push(num(12 + i * 8, 8));
  return Buffer.from(out).toString("utf8");
}

function svg(text) {
  const q = encode(text), Z = 4, W = q.size + Z * 2;
  let d = "";
  q.modules.forEach((row, y) => { for (let x = 0; x < q.size; x++) { if (!row[x]) continue; let e = x; while (e + 1 < q.size && row[e + 1]) e++; d += `M${x + Z} ${y + Z}h${e - x + 1}v1h-${e - x + 1}z`; x = e; } });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${W}" shape-rendering="crispEdges"><rect width="${W}" height="${W}" fill="#fff"/><path fill="#000" d="${d}"/></svg>\n`;
}

module.exports = { encode, decode, svg, rsRemainder, rsDivisor, formatBits };

if (require.main === module) {
  const [text, file] = process.argv.slice(2);
  if (!text || !file) { console.error('ใช้: node tools/make-qr.js "<ข้อความ>" <ไฟล์.svg>'); process.exit(1); }
  const q = encode(text);
  if (decode(q) !== text) throw new Error("อ่านกลับไม่ได้ข้อความเดิม");
  require("fs").writeFileSync(file, svg(text));
  console.log(`ok ${file} · version ${q.version} (${q.size}x${q.size}) · mask ${q.mask}`);
}
