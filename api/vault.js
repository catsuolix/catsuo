// Live holdings + moves of the CATSUO community vault.
const RPC = process.env.SOLANA_RPC || 'https://api.mainnet-beta.solana.com';
const VAULT = 'Da6zGSQQExndb7JCgrDy783QV3PZbK4ukDFp78iKCTE4';
const SOL_MINT = 'So11111111111111111111111111111111111111112';
const PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'];
const NAMES = { FtVq2huUhU33TNmEbmEQb4kwDEfZeU9tFvBgk7mwWnBx: 'tetsuo' };
// Purpose per transaction signature: 'rewards' | 'marketing' | 'other', or { label, stamp }
const TAGS = {
  '3h4H8hN5ShtgF9YPVzjaXZ5CNoi2FTFM29x4EzZ8DbL53QxP9CpqnZM7AJsjUM5cie8Wr3TSAgmKyxc1VtNeMBi5': { label: 'Creative content department', stamp: '作' },
};

async function rpc(method, params) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
    if (r.status === 429) { await new Promise(s => setTimeout(s, 600 * (i + 1))); continue; }
    const j = await r.json();
    if (j.error) throw new Error(method + ': ' + j.error.message);
    return j.result;
  }
  throw new Error(method + ': rate limited');
}

async function prices(mints) {
  const out = {};
  for (let i = 0; i < mints.length; i += 30) {
    try {
      const r = await fetch('https://api.dexscreener.com/tokens/v1/solana/' + mints.slice(i, i + 30).join(','));
      const pairs = await r.json();
      for (const p of pairs || []) {
        const m = p.baseToken && p.baseToken.address; if (!m) continue;
        const liq = (p.liquidity && p.liquidity.usd) || 0;
        if (!out[m] || liq > out[m].liq) out[m] = { symbol: p.baseToken.symbol, price: Number(p.priceUsd) || 0, liq };
      }
    } catch (e) {}
  }
  return out;
}

module.exports = async (req, res) => {
  try {
    const [bal, ...accs] = await Promise.all([rpc('getBalance', [VAULT]),
      ...PROGRAMS.map(p => rpc('getTokenAccountsByOwner', [VAULT, { programId: p }, { encoding: 'jsonParsed' }]))]);
    const held = {};
    accs.forEach(a => a.value.forEach(x => { const i = x.account.data.parsed.info; const amt = Number(i.tokenAmount.uiAmountString);
      if (amt > 0) held[i.mint] = (held[i.mint] || 0) + amt; }));

    const sigs = (await rpc('getSignaturesForAddress', [VAULT, { limit: 25 }])).filter(s => !s.err);
    const moves = [];
    for (let i = 0; i < sigs.length; i += 4) {
      const txs = await Promise.all(sigs.slice(i, i + 4).map(s =>
        rpc('getTransaction', [s.signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 1, commitment: 'confirmed' }]).catch(() => null)));
      txs.forEach((tx, k) => {
        if (!tx || !tx.meta) return;
        const sig = sigs[i + k].signature, keys = tx.transaction.message.accountKeys.map(a => a.pubkey || a);
        const changes = [];
        const vi = keys.indexOf(VAULT);
        if (vi >= 0) {
          let d = (tx.meta.postBalances[vi] - tx.meta.preBalances[vi]) / 1e9;
          if (keys[0] === VAULT) d += tx.meta.fee / 1e9; // ignore the network fee
          if (Math.abs(d) >= 0.001) {
            let peer = null, best = 0;
            keys.forEach((kk, j) => { if (j === vi) return; const dd = (tx.meta.postBalances[j] - tx.meta.preBalances[j]) / 1e9;
              if (d < 0 ? dd > best : -dd > best) { best = Math.abs(dd); peer = kk; } });
            changes.push({ mint: SOL_MINT, amount: d, peer });
          }
        }
        const sum = (list, owner, mint) => (list || []).filter(b => b.owner === owner && b.mint === mint)
          .reduce((t, b) => t + Number(b.uiTokenAmount.uiAmountString || 0), 0);
        const mints = new Set([...(tx.meta.preTokenBalances || []), ...(tx.meta.postTokenBalances || [])].map(b => b.mint));
        mints.forEach(m => {
          const d = sum(tx.meta.postTokenBalances, VAULT, m) - sum(tx.meta.preTokenBalances, VAULT, m);
          if (Math.abs(d) < 1e-9) return;
          let peer = null, best = 0;
          const owners = new Set([...(tx.meta.preTokenBalances || []), ...(tx.meta.postTokenBalances || [])].filter(b => b.mint === m && b.owner !== VAULT).map(b => b.owner));
          owners.forEach(o => { const dd = sum(tx.meta.postTokenBalances, o, m) - sum(tx.meta.preTokenBalances, o, m);
            if (d < 0 ? dd > best : -dd > best) { best = Math.abs(dd); peer = o; } });
          changes.push({ mint: m, amount: d, peer });
        });
        if (changes.length) moves.push({ sig, time: tx.blockTime, tag: TAGS[sig] || null, changes });
      });
    }

    const mintSet = [...new Set([SOL_MINT, ...Object.keys(held), ...moves.flatMap(m => m.changes.map(c => c.mint))])];
    const px = await prices(mintSet);
    const sym = m => m === SOL_MINT ? 'SOL' : (px[m] && px[m].symbol) || m.slice(0, 4) + '…';
    const assets = [{ mint: SOL_MINT, symbol: 'SOL', amount: bal.value / 1e9 + (held[SOL_MINT] || 0) }, ...Object.entries(held).filter(([m]) => m !== SOL_MINT)
      .map(([m, amount]) => ({ mint: m, symbol: sym(m), amount }))]
      .map(a => ({ ...a, usd: px[a.mint] ? a.amount * px[a.mint].price : null }))
      .sort((a, b) => (b.usd || 0) - (a.usd || 0));
    moves.forEach(m => m.changes.forEach(c => { c.symbol = sym(c.mint); c.name = c.peer && NAMES[c.peer] || null; }));

    res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=600');
    res.status(200).json({ vault: VAULT, totalUsd: assets.reduce((t, a) => t + (a.usd || 0), 0), assets, moves, updated: Date.now() });
  } catch (e) {
    res.setHeader('Cache-Control', 's-maxage=10');
    res.status(502).json({ error: String(e.message || e) });
  }
};
