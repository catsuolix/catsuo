// Shared Solana reader: patient with the public RPC, and never returns a partial list.
const RPC = process.env.SOLANA_RPC || 'https://api.mainnet-beta.solana.com';
const wait = ms => new Promise(r => setTimeout(r, ms));
const txs = new Map(); // confirmed transactions never change, so each is only fetched once per server

async function rpc(method, params, ok = r => r != null) {
  let why = 'no answer';
  for (let i = 0; i < 6; i++) {
    if (i) await wait(350 * 2 ** (i - 1) + Math.random() * 250);
    try {
      const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(8000) });
      if (!r.ok) { why = 'HTTP ' + r.status; continue; }
      const j = await r.json();
      if (j.error) { why = j.error.message; continue; }
      if (ok(j.result)) return j.result;
      why = 'empty result';
    } catch (e) { why = String(e.message || e); }
  }
  throw new Error(method + ': ' + why);
}

// Throws if any transaction can't be read, so callers show the last good list instead of a short one.
async function transactions(sigs) {
  const todo = sigs.filter(s => !txs.has(s));
  const worker = async () => {
    while (todo.length) {
      const s = todo.shift();
      txs.set(s, await rpc('getTransaction', [s, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 1, commitment: 'confirmed' }], r => r && r.meta));
    }
  };
  await Promise.all([worker(), worker()]);
  const out = sigs.map(s => txs.get(s));
  if (txs.size > 400) txs.clear();
  return out;
}

// Serve the fresh answer, or this server's last good one if the chain can't be read right now.
function live(build) {
  let last = null;
  return async (req, res) => {
    try {
      last = await build();
      res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=600');
      res.status(200).json(last);
    } catch (e) {
      console.error('chain', String(e.message || e));
      if (last && Date.now() - last.updated < 36e5) {
        res.setHeader('Cache-Control', 's-maxage=15');
        return res.status(200).json(last);
      }
      res.setHeader('Cache-Control', 'no-store');
      res.status(502).json({ error: String(e.message || e) });
    }
  };
}
module.exports = { rpc, transactions, live };
