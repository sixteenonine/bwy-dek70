// API เว็บฝึก Vocab 500 (Cloudflare Pages Functions ของโปรเจกต์ bearwithyou)
//   GET  /api/me        → { bought, progress, rev }   สิทธิ์ + ความคืบหน้า
//   GET  /api/items     → [ข้อสอบทุกบทที่มีสิทธิ์]       มี ETag ไม่เปลี่ยนตอบ 304
//   PUT  /api/progress  ← { rev, data:{ans,hint} }     เขียนได้เมื่อ rev ตรงเท่านั้น ไม่ตรงตอบ 409 + ของล่าสุด
// ทุกคำขอส่งรหัสใน header  Authorization: Bearer <รหัส 8 ตัว>
//
// ที่เก็บ (ผูกใน links/wrangler.toml: เว็บทดสอบใช้ตัว -test)
//   DB    = D1 bwy-practice  ตาราง members(user_id, code, bought, updated, progress, rev)
//           บอท LINE (line-exam-shop) เขียนรหัสและ bought ทุกครั้งที่ส่งลิงก์ Drive
//   ITEMS = KV bwy-practice-items  คีย์ละสินค้า full / ch1…ch6 / ch7-8 ค่า = JSON array ของข้อสอบ
//           metadata {v} = เวอร์ชัน อัปด้วยสคริปต์ในเครื่องเจ้าของ (ข้อสอบไม่อยู่ใน repo นี้)

// รหัส: 31 ตัวอักษร ไม่มี 0 O 1 I L (ตรงกับตัวที่บอทสุ่ม)
const CODE_RE = /^[A-HJKMNP-Z2-9]{8}$/;
const MAX_PROGRESS = 32 * 1024;
const ITEM_ID = /^[A-Za-z0-9_-]{1,24}$/;

const HEAD = { 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-store' };

const json = (body, status = 200, headers = {}) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...HEAD, ...headers },
  });

export function readCode(request) {
  const m = /^Bearer\s+(.+)$/i.exec(request.headers.get('Authorization') || '');
  const code = (m ? m[1] : '').toUpperCase().replace(/[\s-]/g, '');
  return CODE_RE.test(code) ? code : null;
}

// สินค้าที่ซื้อ → คีย์ข้อสอบใน KV (มีชุดเต็มแล้วอ่านแค่ full)
export function itemKeys(bought) {
  if (!Array.isArray(bought)) return [];
  if (bought.includes('full')) return ['full'];
  return [...new Set(bought.filter((id) => /^ch\d+(-\d+)?$/.test(id)))];
}

export async function onRequest({ request, env, params }) {
  const path = [].concat(params?.path ?? []).join('/');
  const route = `${request.method} ${path}`;
  try {
    if (!env.DB || !env.ITEMS) return json({ error: 'not_ready' }, 503);
    if (route === 'GET me') return await me(request, env);
    if (route === 'GET items') return await items(request, env);
    if (route === 'PUT progress') return await saveProgress(request, env);
    if (['me', 'items', 'progress'].includes(path)) return json({ error: 'method' }, 405);
    return json({ error: 'not_found' }, 404);
  } catch (err) {
    console.error('practice api', route, err);
    return json({ error: 'server' }, 500);
  }
}

async function me(request, env) {
  const code = readCode(request);
  if (!code) return json({ error: 'code' }, 401);
  const row = await env.DB.prepare('SELECT bought, progress, rev FROM members WHERE code = ?1').bind(code).first();
  if (!row) return json({ error: 'code' }, 401);
  // ค่าที่เก็บเป็น JSON ที่ระบบเขียนเองอยู่แล้ว ต่อเป็นข้อความตรงๆ ไม่ต้องแปลงไปมา
  return json(`{"bought":${row.bought},"progress":${row.progress || 'null'},"rev":${Number(row.rev) || 0}}`);
}

async function items(request, env) {
  const code = readCode(request);
  if (!code) return json({ error: 'code' }, 401);
  const row = await env.DB.prepare('SELECT bought FROM members WHERE code = ?1').bind(code).first();
  if (!row) return json({ error: 'code' }, 401);
  const keys = itemKeys(JSON.parse(row.bought));
  if (!keys.length) return json('[]');

  const got = await Promise.all(keys.map((k) => env.ITEMS.getWithMetadata(k, 'text')));
  const found = got.filter((g) => g && g.value);
  if (!found.length) return json({ error: 'not_ready' }, 503);
  const etag = `"${keys.map((k, i) => `${k}:${got[i]?.metadata?.v ?? 'none'}`).join('.')}"`;
  const headers = { ETag: etag, 'Cache-Control': 'private, no-cache', Vary: 'Authorization' };
  // Cloudflare อาจเปลี่ยน ETag เป็นแบบ W/"..." ตอนบีบอัด ต้องเทียบแบบไม่สนคำนำหน้า
  const sent = (request.headers.get('If-None-Match') || '').split(',').map((t) => t.trim().replace(/^W\//, ''));
  if (sent.includes(etag)) return new Response(null, { status: 304, headers: { ...HEAD, ...headers } });

  // แต่ละคีย์เป็น JSON array อยู่แล้ว ตัดวงเล็บแล้วต่อกันเป็น array เดียว (ไม่ parse ทั้งก้อน ประหยัด CPU)
  const body = `[${found.map((g) => g.value.trim().slice(1, -1).trim()).filter(Boolean).join(',')}]`;
  return json(body, 200, headers);
}

async function saveProgress(request, env) {
  const code = readCode(request);
  if (!code) return json({ error: 'code' }, 401);
  const text = await request.text();
  if (text.length > MAX_PROGRESS + 1024) return json({ error: 'too_big' }, 413);
  let input;
  try {
    input = JSON.parse(text);
  } catch {
    return json({ error: 'bad_json' }, 400);
  }
  const rev = input?.rev;
  const data = cleanProgress(input?.data);
  if (!Number.isInteger(rev) || rev < 0 || !data) return json({ error: 'bad_input' }, 400);
  const stored = JSON.stringify(data);
  if (stored.length > MAX_PROGRESS) return json({ error: 'too_big' }, 413);

  const done = await env.DB.prepare('UPDATE members SET progress = ?1, rev = rev + 1 WHERE code = ?2 AND rev = ?3 RETURNING rev')
    .bind(stored, code, rev)
    .first();
  if (done) return json({ rev: done.rev });
  // ไม่ได้เขียน: รหัสผิด หรืออีกเครื่องเขียนไปก่อน (rev ไม่ตรง) ส่งของล่าสุดให้หน้าเว็บรวมแล้วส่งใหม่
  const cur = await env.DB.prepare('SELECT progress, rev FROM members WHERE code = ?1').bind(code).first();
  if (!cur) return json({ error: 'code' }, 401);
  return json(`{"error":"conflict","progress":${cur.progress || 'null'},"rev":${Number(cur.rev) || 0}}`, 409);
}

// รับเฉพาะ { ans: {ข้อ: 0-3}, hint: {ข้อ: 1} } ทิ้งอย่างอื่น
export function cleanProgress(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const out = { ans: {}, hint: {} };
  for (const [id, v] of Object.entries(data.ans ?? {})) {
    if (ITEM_ID.test(id) && Number.isInteger(v) && v >= 0 && v <= 3) out.ans[id] = v;
  }
  for (const [id, v] of Object.entries(data.hint ?? {})) {
    if (ITEM_ID.test(id) && v) out.hint[id] = 1;
  }
  return out;
}
