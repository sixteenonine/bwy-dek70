// เอฟเฟกต์หน้ารวมลิงก์ แบบเดียวกับหน้า /vocab500 (เจ้าของขอ 6 ธ.ค. 69: "อยากให้หน้าแรก หน้ารวมลิงก์สวยแบบนี้ด้วย")
// tools/make-links.js ใส่ฟังก์ชันนี้ลงในหน้าทั้งก้อน (linksFx.toString()) · หน้าตา (CSS) อยู่ที่ FX_CSS ใน make-links.js
//   แถบสีด้านบน ดำ → เขียวน้ำทะเล → จาง (body::after) อยู่หลังรูปโปรไฟล์ · CSS ล้วน
//   intro  = เปิดหน้าแล้ว รูป ชื่อ ปุ่ม ค่อยๆ จางขึ้นจากข้างล่างทีละก้อน (CSS) · สคริปต์เอา class "intro" ออกเมื่อเล่นจบ
//   leds   = พื้นจุดไฟ LED สีเขียวน้ำทะเล (เดิมส้ม เปลี่ยน 21 ธ.ค. 69) ติดเป็นกลุ่ม ค่อยๆ เปลี่ยนรูปและเลื่อน ไม่ติดหลังตัวหนังสือ (โค้ดชุดเดียวกับ /vocab500)
//   sparks = เม็ดแสงเขียวน้ำทะเลขาวเล็กจิ๋ว ลอยขึ้นช้าๆ รอบรูปโปรไฟล์ (โค้ดชุดเดียวกับแสงรอบปกเล่มใน /vocab500)
// FORCE_MOTION = true: ทุกเครื่องเคลื่อนไหว รวมเครื่องที่ตั้ง "ลดการเคลื่อนไหว" (แบบเดียวกับ /vocab500)
//   แก้เป็น false = เคารพค่านั้น สคริปต์ใส่ html.calm แล้ว CSS ปิดการเคลื่อนไหวเอง · ไฟ LED กับแสงเป็นภาพนิ่ง
// เบราว์เซอร์ที่ไม่มี canvas = ไม่มีไฟ/แสง หน้าอื่นใช้ได้ปกติ (สคริปต์นับสถิติอยู่คนละก้อน ก้อนนี้พังก็ไม่กระทบ)
function linksFx() {
  var FORCE_MOTION = true;
  var REDUCE = FORCE_MOTION ? { matches: false } : matchMedia("(prefers-reduced-motion: reduce)");
  var root = document.documentElement, still = REDUCE.matches;
  var $ = function (s) { return document.querySelector(s); };
  root.classList.toggle("calm", REDUCE.matches);
  setTimeout(function () { root.classList.remove("intro"); }, 2000); // ก้อนสุดท้ายจางขึ้นจบราว 1.7 วินาที

  // ---------- พื้นจุดไฟ LED ----------
  // ทุกจุดในตาราง 13px (ตรงกับจุดพื้น body::before) ดูค่าจาก noise 2 ชั้นที่เลื่อนตามเวลา: เกิน LV[0] = จุดสว่าง, LV[1] = วงแหวน, LV[2] = วงแหวนสว่างจัด
  // ยิ่ง LV สูงไฟยิ่งติดน้อย (ตอนนี้ราว 20% ของจุด) · AL = ความสว่างรวม · วาด 12 ครั้ง/วินาที ให้กระพริบแบบไฟ LED
  // ไม่ติดหลังตัวหนังสือที่วางบนพื้นตรงๆ (ชื่อ ผู้ทำ bio หัวข้อ) เจาะไฟออกตรงบรรทัด ขอบนุ่ม PAD + SOFT · ปุ่ม/การ์ดมีพื้นของตัวเองอยู่แล้ว
  // ไฟเฟรมล่าสุดเก็บใน buf (ยังไม่เจาะ) เลื่อนหน้าแค่แปะ buf กลับแล้วเจาะใหม่ ไม่ต้องคำนวณไฟทั้งจอใหม่
  (function () {
    var cv = $("#leds");
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext("2d"), darkQ = matchMedia("(prefers-color-scheme: dark)");
    var G = 13, FPS = 12, LV = [.62, .68, .74], S = 34, PAD = 7, SOFT = 12;
    var W = 0, H = 0, dpr = 1, oy = 0, AL = 1, spr = [], t0 = performance.now(), last = 0;
    var main = $("main"), TXT = null, rg = document.createRange();
    var buf = document.createElement("canvas"), bx = buf.getContext("2d");
    function bare(e) {
      for (; e && e !== document.body; e = e.parentElement) {
        var cs = getComputedStyle(e);
        if (cs.backgroundImage !== "none" || (cs.backgroundColor !== "transparent" && cs.backgroundColor !== "rgba(0, 0, 0, 0)")) return false;
      }
      return true;
    }
    function texts() {
      var out = [], w = document.createTreeWalker(main, NodeFilter.SHOW_TEXT), n, p;
      while ((n = w.nextNode())) {
        p = n.parentElement;
        if (!n.textContent.trim() || out.indexOf(p) >= 0 || !p.getClientRects().length || !bare(p)) continue;
        out.push(p);
      }
      return out.filter(function (e) { return !out.some(function (o) { return o !== e && o.contains(e); }); });
    }
    function cut() {
      if (!main) return;
      if (!TXT) TXT = texts();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = ctx.shadowColor = "#000"; ctx.shadowBlur = SOFT * dpr;
      TXT.forEach(function (e) {
        rg.selectNodeContents(e);
        [].forEach.call(rg.getClientRects(), function (r) {
          if (!r.width || r.bottom < -PAD - SOFT || r.top > H + PAD + SOFT) return;
          ctx.fillRect(r.left - PAD, r.top - PAD, r.width + PAD * 2, r.height + PAD * 2);
        });
      });
      ctx.globalCompositeOperation = "source-over"; ctx.shadowBlur = 0;
    }
    function hash(x, y, z) {
      var h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683);
      h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }
    function noise(x, y, z) {
      var xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = x - xi, v = y - yi, w = z - zi;
      u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
      var a0 = hash(xi, yi, zi), b0 = hash(xi + 1, yi, zi), c0 = hash(xi, yi + 1, zi), d0 = hash(xi + 1, yi + 1, zi);
      var a1 = hash(xi, yi, zi + 1), b1 = hash(xi + 1, yi, zi + 1), c1 = hash(xi, yi + 1, zi + 1), d1 = hash(xi + 1, yi + 1, zi + 1);
      a0 += (b0 - a0) * u; c0 += (d0 - c0) * u; a1 += (b1 - a1) * u; c1 += (d1 - c1) * u;
      a0 += (c0 - a0) * v; a1 += (c1 - a1) * v;
      return a0 + (a1 - a0) * w;
    }
    function mk(paint) {
      var c = document.createElement("canvas"), x; c.width = c.height = Math.ceil(S * dpr); x = c.getContext("2d");
      x.scale(dpr, dpr); x.translate(S / 2, S / 2); paint(x); return c;
    }
    function ring(x, col, lw, glow, blur, fill) {
      x.shadowColor = glow; x.shadowBlur = blur * dpr;
      x.beginPath(); x.arc(0, 0, 4.4, 0, 6.283); x.lineWidth = lw; x.strokeStyle = col; x.stroke();
      x.shadowBlur = 0; x.fillStyle = fill; x.beginPath(); x.arc(0, 0, 3, 0, 6.283); x.fill();
    }
    function sprites() {
      var dk = darkQ.matches; AL = dk ? .9 : .7;
      spr = [
        mk(function (x) { x.shadowColor = dk ? "rgba(45,212,191,.9)" : "rgba(13,148,136,.4)"; x.shadowBlur = 4 * dpr; x.fillStyle = dk ? "#56DCCF" : "#14B8A6"; x.beginPath(); x.arc(0, 0, 1.7, 0, 6.283); x.fill(); }),
        mk(function (x) { ring(x, dk ? "#2DD4BF" : "#0D9488", 1.3, dk ? "rgba(45,212,191,.95)" : "rgba(13,148,136,.4)", 6, dk ? "rgba(45,212,191,.22)" : "rgba(13,148,136,.1)"); }),
        mk(function (x) { ring(x, dk ? "#CCFBF1" : "#0F766E", 1.6, dk ? "rgba(94,234,212,1)" : "rgba(13,148,136,.5)", 9, dk ? "rgba(153,246,228,.34)" : "rgba(13,148,136,.16)"); })
      ];
    }
    function size() {
      var r = cv.getBoundingClientRect(), top = parseFloat(getComputedStyle(document.body, "::before").top) || 0;
      W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2); oy = ((top % G) + G) % G;
      cv.width = buf.width = Math.round(W * dpr); cv.height = buf.height = Math.round(H * dpr);
      sprites(); draw(performance.now());
    }
    function draw(now) {
      var t = still ? 4 : (now - t0) / 1000, cols = Math.ceil(W / G) + 1, rows = Math.ceil(H / G) + 1;
      bx.setTransform(1, 0, 0, 1, 0, 0); bx.clearRect(0, 0, buf.width, buf.height); bx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (var j = -1; j < rows; j++) for (var i = 0; i < cols; i++) {
        var X = i + t * .35, Y = j + t * .55, n = .62 * noise(X / 5.5, Y / 5.5, t * .22) + .38 * noise(X / 2.3, Y / 2.3, t * .5 + 7.3);
        if (n < LV[0]) continue;
        var k = n >= LV[2] ? 2 : n >= LV[1] ? 1 : 0;
        bx.globalAlpha = AL * Math.min(1, .3 + (n - LV[k]) / .05);
        bx.drawImage(spr[k], 6.5 + i * G - S / 2, oy + 6.5 + j * G - S / 2, S, S);
      }
      show();
    }
    function show() {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(buf, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cut();
    }
    function loop(now) {
      requestAnimationFrame(loop);
      if (now - last < 1000 / FPS - 4) return;
      last = now; draw(now);
    }
    size();
    addEventListener("resize", function () { TXT = null; size(); });
    if (darkQ.addEventListener) darkQ.addEventListener("change", size);
    var pend = 0;
    addEventListener("scroll", function () { if (!pend) pend = requestAnimationFrame(function () { pend = 0; show(); }); }, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { show(); }); // ฟอนต์มาแล้วบรรทัดเลื่อน เจาะใหม่
    if (!still) requestAnimationFrame(loop);
  })();

  // ---------- เม็ดแสงรอบรูปโปรไฟล์ ----------
  // 3 แบบ: far = จุดเล็กคม กะพริบถี่ · mid = ดาวแกนขาวรัศมีเขียวน้ำทะเล · near = วงกลมเบลอสีเขียวน้ำทะเล · จำนวนตั้งที่ COUNT ขนาดที่ p.d
  // เกิดรอบรูป (ยิ่งใกล้ขอบรูปยิ่งเยอะ ตั้งที่ FALL) ลอยขึ้นช้าๆ เฉียงซ้ายนิดๆ ส่ายไปมา จางเข้า-จางออกแล้วไปเกิดที่ใหม่
  // กรอบแสง: กว้างเท่าส่วนหัว สูงจากเหนือรูป UP px ถึงใต้รูป 16px (ไม่ลงไปทับชื่อ) · ใกล้ขอบกรอบค่อยๆ จาง
  // วาดเฉพาะตอนรูปอยู่บนจอ · สลับแท็บแล้วหยุดเอง
  (function () {
    var me = $(".me"), pic = me && me.querySelector("img"), cv = document.createElement("canvas");
    if (!pic || !cv.getContext) return;
    cv.className = "sparks"; cv.setAttribute("aria-hidden", "true"); me.appendChild(cv);
    var ctx = cv.getContext("2d");
    var COUNT = { far: 14, mid: 7, near: 5 }, FALL = 40, EDGE = 20, UP = 30;
    function sprite(stops) {
      var c = document.createElement("canvas"), x, g; c.width = c.height = 64; x = c.getContext("2d");
      g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      stops.forEach(function (st) { g.addColorStop(st[0], st[1]); });
      x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c;
    }
    var SPR = {
      far: sprite([[0, "rgba(255,255,255,1)"], [.3, "rgba(238,251,251,.95)"], [.55, "rgba(151,234,234,.38)"], [1, "rgba(77,218,207,0)"]]),
      mid: sprite([[0, "rgba(255,255,255,1)"], [.14, "rgba(255,255,255,1)"], [.26, "rgba(218,246,247,.88)"], [.45, "rgba(118,227,224,.4)"], [.72, "rgba(63,215,199,.12)"], [1, "rgba(43,211,190,0)"]]),
      near: sprite([[0, "rgba(101,224,215,.55)"], [.7, "rgba(91,222,209,.48)"], [.86, "rgba(143,232,228,.6)"], [1, "rgba(51,213,193,0)"]])
    };
    var W = 0, H = 0, B = { l: 0, t: 0, r: 0, b: 0 }, dpr = 1, P = [], raf = 0, last = 0, seen = true;
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function place(p) {
      var x = 0, y = 0;
      for (var n = 0; n < 30; n++) {
        x = Math.random() * W; y = Math.random() * H;
        var dx = Math.max(B.l - x, 0, x - B.r), dy = Math.max(B.t - y, 0, y - B.b), d = Math.sqrt(dx * dx + dy * dy);
        if (d > 3 && Math.random() < Math.exp(-d / FALL)) break;
      }
      p.x0 = x; p.y0 = y;
    }
    function spawn(p, k) {
      p.k = k;
      p.d = k === "far" ? rnd(3, 5) : k === "mid" ? rnd(10, 16) : rnd(5, 9);
      p.a = k === "far" ? rnd(.7, 1) : k === "mid" ? rnd(.85, 1) : rnd(.3, .55);
      p.vy = -(k === "far" ? rnd(4, 9) : k === "mid" ? rnd(6, 13) : rnd(10, 20));
      p.vx = rnd(-4, 1.5);
      p.wa = rnd(3, 10); p.wf = 6.283 / rnd(4, 9); p.wp = rnd(0, 6.283);
      p.tf = k === "far" ? rnd(2.2, 5) : rnd(.7, 1.8); p.tp = rnd(0, 6.283);
      p.life = rnd(5, 11); p.age = 0;
      place(p); return p;
    }
    function measure() {
      var s = me.getBoundingClientRect(), b = pic.getBoundingClientRect();
      if (!b.width) return;
      W = s.width; H = b.bottom + 16 - s.top + UP;
      B = { l: b.left - s.left, t: b.top - s.top + UP, r: b.right - s.left, b: b.bottom - s.top + UP };
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.style.top = -UP + "px"; cv.style.width = W + "px"; cv.style.height = H + "px";
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      if (!P.length) Object.keys(COUNT).forEach(function (k) { for (var i = 0; i < COUNT[k]; i++) { var p = spawn({}, k); p.age = still ? p.life / 2 : rnd(0, p.life); P.push(p); } });
      draw(0);
    }
    function draw(dt) {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalCompositeOperation = "lighter";
      P.forEach(function (p) {
        p.age += dt; if (p.age > p.life) spawn(p, p.k);
        var t = p.age, x = p.x0 + p.vx * t + p.wa * Math.sin(t * p.wf + p.wp), y = p.y0 + p.vy * t;
        var env = Math.min(1, t / 1.4, (p.life - t) / 1.8), tw = .5 + .5 * Math.sin(t * p.tf * 6.283 / 3 + p.tp);
        tw = p.k === "far" ? .3 + .7 * tw * tw : p.k === "mid" ? .68 + .32 * tw : .85 + .15 * tw;
        var edge = Math.max(0, Math.min(1, x / EDGE, (W - x) / EDGE, y / EDGE, (H - y) / EDGE));
        var al = p.a * env * env * (3 - 2 * env) * tw * edge;
        if (al <= .01) return;
        ctx.globalAlpha = al; ctx.drawImage(SPR[p.k], x - p.d / 2, y - p.d / 2, p.d, p.d);
      });
    }
    function loop(now) {
      raf = 0; if (!seen || document.hidden) return;
      draw(last ? Math.min(.05, (now - last) / 1000) : 0); last = now;
      raf = requestAnimationFrame(loop);
    }
    function go() { if (!still && !raf && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } }
    measure();
    addEventListener("resize", measure);
    if ("ResizeObserver" in window) new ResizeObserver(function () { measure(); }).observe(me);
    setTimeout(measure, 1200); // รูปจางขึ้นตอนเปิดหน้า (intro) จบแล้ว วัดตำแหน่งใหม่
    if (still) return;
    if ("IntersectionObserver" in window) new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; go(); }).observe(cv);
    document.addEventListener("visibilitychange", go);
    go();
  })();
}
module.exports = linksFx;
