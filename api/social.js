// The captain's latest Instagram posts, read with the official Instagram API.
// Needs one secret in Vercel: IG_TOKEN (App Dashboard > Instagram > API setup with Instagram login > Generate token).
// Without it the site keeps showing the posts written in index.html.
const { createHash } = require('crypto');
const API = 'https://graph.instagram.com/';
const KEEP = 'social/token-v1.json'; // the renewed token, private, so nobody has to replace it every 60 days
const WEEK = 7 * 864e5;
let kept = null, last = null;

async function call(path, params) {
  const r = await fetch(API + path + '?' + new URLSearchParams(params), { signal: AbortSignal.timeout(8000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(path + ': ' + ((j.error && j.error.message) || 'HTTP ' + r.status));
  return j;
}

async function token() {
  const first = process.env.IG_TOKEN.trim(), from = createHash('sha256').update(first).digest('hex');
  if (!process.env.BLOB_READ_WRITE_TOKEN) return first;
  const { get, put } = require('@vercel/blob');
  const save = t => { kept = t; return put(KEEP, JSON.stringify(t), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' }); };
  try {
    if (!kept) {
      const r = await get(KEEP, { access: 'private', useCache: false }).catch(() => null);
      if (r && r.stream) kept = JSON.parse(await new Response(r.stream).text());
    }
    if (!kept || kept.from !== from) await save({ from, token: first, at: Date.now() }); // a new token was set in Vercel
    else if (Date.now() - kept.at > WEEK) {
      const n = await call('refresh_access_token', { grant_type: 'ig_refresh_token', access_token: kept.token });
      await save({ from, token: n.access_token, at: Date.now() });
    }
  } catch (e) { console.error('social token', String(e.message || e)); }
  return kept && kept.from === from ? kept.token : first;
}

function tidy(m) {
  const lines = (m.caption || '').split('\n').map(l => l.replace(/[#][\p{L}\p{N}_]+/gu, '').replace(/\s+/g, ' ').trim()).filter(l => /[\p{L}\p{N}]/u.test(l));
  const cut = (s, n) => s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s;
  const part = /\bpart\s*(\d+)/i.exec(lines[0] || '');
  return { id: m.id, link: m.permalink, time: Date.parse(m.timestamp), video: m.media_type === 'VIDEO' ? m.media_url || null : null, moving: m.media_type === 'VIDEO',
    title: cut(lines[0] || 'New from the captain', 80), text: cut(lines.slice(1).join(' '), 150), part: part ? Number(part[1]) : null };
}

// Test links only: a few stand-in cards, so the row can be tried before Instagram is connected.
const examples = () => [1, 2, 3, 4].map(n => ({ id: 'example' + n, tag: 'Example', link: 'https://www.instagram.com/captain.catsuo/', img: '/a/cine/k' + n + '.webp', time: Date.UTC(2026, 11, 24 - n),
  video: null, moving: false, title: 'Your caption shows up here', text: 'This is only an example card. Your real posts take its place.', part: null }));

module.exports = async (req, res) => {
  const cover = String((req.query && req.query.cover) || '');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!process.env.IG_TOKEN) {
    res.setHeader('Cache-Control', 'public, s-maxage=60');
    if (cover) return res.status(404).end();
    return res.status(200).json({ on: false, posts: process.env.VERCEL_ENV === 'preview' ? examples() : [] });
  }
  try {
    const access_token = await token();
    if (cover) { // covers go through the site, because Instagram's own picture links expire
      if (!/^\d{5,30}$/.test(cover)) return res.status(400).end();
      const m = await call(cover, { fields: 'media_type,media_url,thumbnail_url', access_token });
      const r = await fetch(m.media_type === 'VIDEO' ? m.thumbnail_url : m.media_url, { signal: AbortSignal.timeout(8000) });
      const type = r.headers.get('content-type') || '';
      if (!r.ok || !/^image\/(jpeg|png|webp|avif)/.test(type)) throw new Error('cover: ' + r.status + ' ' + type);
      res.setHeader('Content-Type', type);
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000');
      return res.status(200).send(Buffer.from(await r.arrayBuffer()));
    }
    const j = await call('me/media', { fields: 'id,caption,media_type,media_url,permalink,timestamp', limit: '12', access_token });
    last = { on: true, posts: j.data.map(tidy) };
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600'); // a new post shows within about 5 minutes
    return res.status(200).json(last);
  } catch (e) {
    console.error('social', String(e.message || e));
    if (cover) { res.setHeader('Cache-Control', 'no-store'); return res.status(502).end(); }
    res.setHeader('Cache-Control', 'public, s-maxage=60');
    return res.status(200).json(last || { on: true, posts: [] });
  }
};
