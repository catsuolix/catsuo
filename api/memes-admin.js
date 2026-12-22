// The captain's approval desk. Needs the MEME_ADMIN_KEY environment variable (16+ characters), set in Vercel.
const { put, get, list, copy, del } = require('@vercel/blob');
const { createHash, timingSafeEqual } = require('crypto');
const NAME = /^[a-z0-9]{8,9}-[0-9a-f]{12}\.[A-Za-z0-9_]{0,15}$/;
const sha = s => createHash('sha256').update(String(s)).digest();
const fails = new Map();

async function names(dir) {
  const out = []; let cursor;
  do {
    const r = await list({ prefix: `memes/${dir}/`, cursor, limit: 1000 });
    r.blobs.forEach(b => { const n = b.pathname.slice(`memes/${dir}/`.length, -4); if (NAME.test(n)) out.push(n); });
    cursor = r.hasMore ? r.cursor : null;
  } while (cursor);
  return out.sort().reverse();
}
const show = n => ({ id: n, by: n.split('.')[1], t: parseInt(n.split('-')[0], 36) });
async function reindex() {
  const ok = (await names('ok')).slice(0, 300).map(show);
  await put('memes/index.json', JSON.stringify({ memes: ok }), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
}
async function purge(tags) {
  try { await require('@vercel/functions').invalidateByTag(tags); } catch (e) { console.error('purge', e && e.message); }
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Not allowed' });
  const key = process.env.MEME_ADMIN_KEY || '';
  if (key.length < 16) return res.status(503).json({ error: 'No password is set yet. Add MEME_ADMIN_KEY in Vercel (16 characters or more), then redeploy' });
  const ip = String(req.headers['x-real-ip'] || '');
  const f = fails.get(ip) || { n: 0, t: 0 };
  if (f.n >= 8 && Date.now() - f.t < 9e5) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes' });
  if (!timingSafeEqual(sha(req.headers['x-key'] || ''), sha(key))) {
    if (fails.size > 5000) fails.clear();
    fails.set(ip, { n: f.n >= 8 ? 1 : f.n + 1, t: Date.now() });
    await new Promise(r => setTimeout(r, 700));
    return res.status(401).json({ error: 'Wrong password' });
  }
  fails.delete(ip);
  const { action, id } = req.body || {};
  try {
    if (action === 'list') {
      const [waiting, wall] = await Promise.all([names('new'), names('ok')]);
      return res.status(200).json({ waiting: waiting.reverse().map(show), wall: wall.map(show) });
    }
    if (!NAME.test(String(id))) return res.status(400).json({ error: 'Unknown meme' });
    if (action === 'img') {
      for (const d of ['new', 'ok']) {
        const r = await get(`memes/${d}/${id}.jpg`, { access: 'private' }).catch(() => null);
        if (r && r.stream) { res.setHeader('Content-Type', 'image/jpeg'); return res.status(200).send(Buffer.from(await new Response(r.stream).arrayBuffer())); }
      }
      return res.status(404).json({ error: 'That meme is gone' });
    }
    if (action === 'approve') {
      await copy(`memes/new/${id}.jpg`, `memes/ok/${id}.jpg`, { access: 'private', contentType: 'image/jpeg', addRandomSuffix: false, allowOverwrite: true });
      await del(`memes/new/${id}.jpg`);
      await reindex(); await purge(['memes', 'meme-' + id.split('.')[0]]);
      return res.status(200).json({ ok: true });
    }
    if (action === 'reject') { await del(`memes/new/${id}.jpg`); return res.status(200).json({ ok: true }); }
    if (action === 'remove') {
      await del(`memes/ok/${id}.jpg`);
      await reindex(); await purge(['memes', 'meme-' + id.split('.')[0]]);
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: 'Unknown action' });
  } catch (e) {
    console.error('memes-admin', e && e.message);
    return res.status(503).json({ error: 'Storage did not answer. Try again' });
  }
};
