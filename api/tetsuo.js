// Live $CATSUO holdings + incoming transfers for tetsuo's wallet.
const RPC = process.env.SOLANA_RPC || 'https://api.mainnet-beta.solana.com';
const WALLET = 'FtVq2huUhU33TNmEbmEQb4kwDEfZeU9tFvBgk7mwWnBx';
const MINT = 'PdLWWoGtoATNptyjCKuWn38PByaaJPvZ3pzx8aZpump';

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

const held = (list) => (list || [])
  .filter(b => b.mint === MINT && b.owner === WALLET)
  .reduce((t, b) => t + Number(b.uiTokenAmount.uiAmountString || 0), 0);

module.exports = async (req, res) => {
  try {
    const [accs, sup] = await Promise.all([
      rpc('getTokenAccountsByOwner', [WALLET, { mint: MINT }, { encoding: 'jsonParsed' }]),
      rpc('getTokenSupply', [MINT]),
    ]);
    let balance = 0;
    const accounts = accs.value.map(a => { balance += Number(a.account.data.parsed.info.tokenAmount.uiAmountString); return a.pubkey; });
    const supply = Number(sup.value.uiAmountString);

    let sigs = [];
    for (const a of accounts) sigs.push(...(await rpc('getSignaturesForAddress', [a, { limit: 40 }])).filter(s => !s.err));
    const seen = new Set();
    sigs = sigs.filter(s => !seen.has(s.signature) && seen.add(s.signature))
      .sort((x, y) => (y.blockTime || 0) - (x.blockTime || 0)).slice(0, 25);

    const incoming = [];
    for (let i = 0; i < sigs.length; i += 4) {
      const txs = await Promise.all(sigs.slice(i, i + 4).map(s =>
        rpc('getTransaction', [s.signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 1, commitment: 'confirmed' }]).catch(() => null)));
      txs.forEach((tx, k) => {
        if (!tx || !tx.meta) return;
        const d = held(tx.meta.postTokenBalances) - held(tx.meta.preTokenBalances);
        if (d > 0) incoming.push({ sig: sigs[i + k].signature, amount: d, time: tx.blockTime || sigs[i + k].blockTime });
      });
    }

    res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=600');
    res.status(200).json({ wallet: WALLET, balance, supply, incoming, updated: Date.now() });
  } catch (e) {
    res.setHeader('Cache-Control', 's-maxage=10');
    res.status(502).json({ error: String(e.message || e) });
  }
};
