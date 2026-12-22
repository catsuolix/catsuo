// The meme wall: public list + approved images (GET), and new memes for the captain to check (POST).
// Everything lives in a private Vercel Blob store: memes/new/<id>.<handle>.jpg waits, memes/ok/<...>.jpg is on the wall.
const { put, get, list } = require('@vercel/blob');
const { randomBytes } = require('crypto');
const NAME = /^[a-z0-9]{8,9}-[0-9a-f]{12}\.[A-Za-z0-9_]{0,15}$/;
const MAX = 3 * 1024 * 1024, QUEUE = 100;
const hits = new Map();

function tooMany(ip) {
  const now = Date.now(), l = (hits.get(ip) || []).filter(t => now - t < 36e5);
  if (hits.size > 5000) hits.clear();
  l.push(now); hits.set(ip, l);
  return l.length > 6;
}
async function body(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  const parts = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > MAX) return null; parts.push(c); }
  return Buffer.concat(parts);
}
async function read(pathname) {
  const r = await get(pathname, { access: 'private', useCache: false });
  if (!r || !r.stream) return null;
  return Buffer.from(await new Response(r.stream).arrayBuffer());
}

module.exports = async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    if (req.method === 'GET') {
      if (req.query.img !== undefined) {
        const n = String(req.query.img);
        const buf = NAME.test(n) ? await read(`memes/ok/${n}.jpg`) : null;
        if (!buf) { res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60'); return res.status(404).end(); }
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000');
        res.setHeader('Vercel-Cache-Tag', 'meme-' + n.split('.')[0]);
        return res.status(200).send(buf);
      }
      const idx = await read('memes/index.json');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
      res.setHeader('Vercel-Cache-Tag', 'memes');
      return res.status(200).json(idx ? JSON.parse(idx.toString()) : { memes: [] });
    }
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ error: 'Not allowed' }); }

    res.setHeader('Cache-Control', 'no-store');
    let from = ''; try { from = new URL(req.headers.origin || '').host; } catch (e) {}
    if (from !== req.headers.host) return res.status(403).json({ error: 'Send it from catsuo.fun' });
    if (Number(req.headers['content-length'] || 0) > MAX) return res.status(413).json({ error: 'That picture is too big' });
    const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (tooMany(ip)) return res.status(429).json({ error: 'That is a lot of memes. Try again in an hour' });
    const b = await body(req);
    if (!b || b.length > MAX) return res.status(413).json({ error: 'That picture is too big' });
    if (b.length < 1000 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return res.status(415).json({ error: 'That is not a picture we can use' });
    const by = String(req.query.by || '').replace(/^@/, '');
    if (!/^[A-Za-z0-9_]{0,15}$/.test(by)) return res.status(400).json({ error: 'That X handle does not look right' });
    const q = await list({ prefix: 'memes/new/', limit: QUEUE });
    if (q.blobs.length >= QUEUE) return res.status(429).json({ error: 'The captain has a full inbox. Try again tomorrow' });
    const id = Date.now().toString(36) + '-' + randomBytes(6).toString('hex');
    await put(`memes/new/${id}.${by}.jpg`, b, { access: 'private', contentType: 'image/jpeg', addRandomSuffix: false });
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('memes', e && e.message);
    res.setHeader('Cache-Control', 'no-store');
    return req.method === 'GET' ? res.status(200).json({ memes: [] }) : res.status(503).json({ error: 'The mailbox is stuck. Try again in a bit' });
  }
};
