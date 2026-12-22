// Live $CATSUO holdings + incoming transfers for tetsuo's wallet.
const { rpc, transactions, live } = require('../lib/chain');
const WALLET = 'FtVq2huUhU33TNmEbmEQb4kwDEfZeU9tFvBgk7mwWnBx';
const MINT = 'PdLWWoGtoATNptyjCKuWn38PByaaJPvZ3pzx8aZpump';

const held = (list) => (list || [])
  .filter(b => b.mint === MINT && b.owner === WALLET)
  .reduce((t, b) => t + Number(b.uiTokenAmount.uiAmountString || 0), 0);

module.exports = live(async () => {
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
    (await transactions(sigs.map(s => s.signature))).forEach((tx, k) => {
      const d = held(tx.meta.postTokenBalances) - held(tx.meta.preTokenBalances);
      if (d > 0) incoming.push({ sig: sigs[k].signature, amount: d, time: tx.blockTime || sigs[k].blockTime });
    });

    return { wallet: WALLET, balance, supply, incoming, updated: Date.now() };
});
