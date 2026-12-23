// Our own $CATSUO wallets: what each one holds, and every buyback, sale and transfer they ever made.
// Add a wallet by adding a line here. The section on the site stays hidden while this list is empty.
const WALLETS = process.env.BUYBACK_TEST ? JSON.parse(process.env.BUYBACK_TEST) : [
  { name: 'Wallet 1', role: 'Buys back $CATSUO', address: '7xW5ZCtrG3XymrJrBD75aczbuh2DhDcPK3y1qmXqYA2C' },
  { name: 'Wallet 2', role: 'Buys back $CATSUO', address: '86eifFsKypDqW8xv8zmymauwf1xygS8TJ1DLg6DAp65v' },
  { name: 'Wallet 3', role: 'Buys back $CATSUO', address: 'AmccBDCozTvtvjXu3ozj8YBAiDSaScHuuTCK6nB8Gj7u' },
];
const { rpc, transactions, live } = require('../lib/chain');
const MINT = 'PdLWWoGtoATNptyjCKuWn38PByaaJPvZ3pzx8aZpump';
const WSOL = 'So11111111111111111111111111111111111111112';
const BOOK = 'buybacks/ledger-v1.json'; // read transactions are kept here, so the full history survives restarts
const PER_RUN = 30;                     // new transactions read per visit; the rest follow on the next one
const NAMES = { FtVq2huUhU33TNmEbmEQb4kwDEfZeU9tFvBgk7mwWnBx: 'tetsuo' }; // everyone else shows as a short address
const own = new Map(WALLETS.map(w => [w.address, w.name]));

let memory = null;
async function open() {
  if (memory) return memory;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { get } = require('@vercel/blob');
    const r = await get(BOOK, { access: 'private', useCache: false });
    if (r && r.stream) return (memory = JSON.parse(await new Response(r.stream).text()));
  }
  return (memory = { accounts: {}, moves: {} });
}
async function save(book) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return;
  const { put } = require('@vercel/blob');
  await put(BOOK, JSON.stringify(book), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' })
    .catch(e => console.error('ledger', String(e.message || e)));
}

// What one transaction did for one wallet: bought, sold, sent or received.
function readMove(tx, wallet) {
  const pre = tx.meta.preTokenBalances || [], post = tx.meta.postTokenBalances || [];
  const sum = (l, o, m) => l.filter(b => b.owner === o && b.mint === m).reduce((t, b) => t + Number(b.uiTokenAmount.uiAmountString || 0), 0);
  const diff = (o, m) => sum(post, o, m) - sum(pre, o, m);
  const d = diff(wallet, MINT);
  if (Math.abs(d) < 1e-6) return null;
  const keys = tx.transaction.message.accountKeys.map(a => a.pubkey || a), i = keys.indexOf(wallet);
  let sol = diff(wallet, WSOL);
  if (i >= 0) sol += (tx.meta.postBalances[i] - tx.meta.preBalances[i] + (i === 0 ? tx.meta.fee : 0)) / 1e9;
  const other = [...new Set([...pre, ...post].filter(b => b.owner === wallet && b.mint !== MINT && b.mint !== WSOL).map(b => b.mint))]
    .map(m => ({ mint: m, amount: diff(wallet, m) })).filter(c => c.amount * d < 0).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))[0];
  // opening a token account costs about 0.002 SOL, so anything that small is not a payment
  const pay = sol * d < 0 && Math.abs(sol) >= 0.003 ? { mint: WSOL, amount: Math.abs(sol) } : other ? { mint: other.mint, amount: Math.abs(other.amount) } : null;
  if (pay) return { kind: d > 0 ? 'buy' : 'sell', amount: Math.abs(d), pay };
  let peer = null, best = 0;
  new Set([...pre, ...post].filter(b => b.mint === MINT && b.owner && b.owner !== wallet).map(b => b.owner))
    .forEach(o => { const x = diff(o, MINT) * -Math.sign(d); if (x > best) { best = x; peer = o; } });
  return { kind: d > 0 ? 'in' : 'out', amount: Math.abs(d), peer };
}

async function market(mints) {
  const out = {};
  try {
    const r = await fetch('https://api.dexscreener.com/tokens/v1/solana/' + mints.slice(0, 30).join(','), { signal: AbortSignal.timeout(6000) });
    for (const p of await r.json()) {
      const m = p.baseToken.address, liq = (p.liquidity && p.liquidity.usd) || 0;
      if (!out[m] || liq > out[m].liq) out[m] = { symbol: p.baseToken.symbol, price: Number(p.priceUsd) || 0, liq };
    }
  } catch (e) {}
  return out;
}

const read = live(async () => {
  const [sup, ...accs] = await Promise.all([rpc('getTokenSupply', [MINT]),
    ...WALLETS.map(w => rpc('getTokenAccountsByOwner', [w.address, { mint: MINT }, { encoding: 'jsonParsed' }]))]);
  const supply = Number(sup.value.uiAmountString), book = await open();
  WALLETS.forEach((w, k) => accs[k].value.forEach(a => { book.accounts[a.pubkey] = book.accounts[a.pubkey] || { owner: w.address, last: null }; }));

  // everything newer than the last transaction we have read, oldest first
  let todo = [];
  for (const [acc, a] of Object.entries(book.accounts)) {
    if (!own.has(a.owner)) continue;
    let before, list = [];
    for (let page = 0; page < 5; page++) {
      const o = { limit: 1000 }; if (a.last) o.until = a.last; if (before) o.before = before;
      const l = await rpc('getSignaturesForAddress', [acc, o]);
      list.push(...l); if (l.length < 1000) break; before = l[l.length - 1].signature;
    }
    todo.push(...list.reverse().map(s => ({ acc, owner: a.owner, sig: s.signature, time: s.blockTime, err: !!s.err })));
  }
  todo.sort((x, y) => (x.time || 0) - (y.time || 0));
  const now = todo.slice(0, PER_RUN), good = now.filter(t => !t.err);
  (await transactions(good.map(t => t.sig))).forEach((tx, k) => {
    const t = good[k], m = readMove(tx, t.owner);
    if (m) book.moves[t.sig + ':' + t.owner] = { ...m, sig: t.sig, owner: t.owner, time: tx.blockTime || t.time };
  });
  now.forEach(t => { book.accounts[t.acc].last = t.sig; });
  if (now.length) await save(book);

  // moving coins between our own wallets is neither a buy nor a payout
  const moves = Object.values(book.moves).filter(m => own.has(m.owner) && !(m.peer && own.has(m.peer))).sort((x, y) => y.time - x.time);
  const px = await market([...new Set([MINT, WSOL, ...moves.filter(m => m.pay).map(m => m.pay.mint)])]);
  const sym = m => m === WSOL ? 'SOL' : (px[m] && px[m].symbol) || m.slice(0, 4) + '…';
  const add = (l, k) => l.filter(m => m.kind === k).reduce((t, m) => t + m.amount, 0);
  const wallets = WALLETS.map((w, k) => {
    const balance = accs[k].value.reduce((t, a) => t + Number(a.account.data.parsed.info.tokenAmount.uiAmountString), 0), mine = moves.filter(m => m.owner === w.address);
    return { name: w.name, role: w.role, address: w.address, balance, bought: add(mine, 'buy'), sent: add(mine, 'out'), sold: add(mine, 'sell') };
  });
  const buys = moves.filter(m => m.kind === 'buy'), spent = {};
  buys.forEach(m => { const s = sym(m.pay.mint); spent[s] = (spent[s] || 0) + m.pay.amount; });
  return { supply, price: px[MINT] ? px[MINT].price : null, wallets, held: wallets.reduce((t, w) => t + w.balance, 0),
    bought: add(moves, 'buy'), buys: buys.length, spent, sold: add(moves, 'sell'), sent: add(moves, 'out'),
    moves: moves.slice(0, 80).map(m => ({ kind: m.kind, amount: m.amount, sig: m.sig, time: m.time, wallet: own.get(m.owner), peer: m.peer ? NAMES[m.peer] || m.peer.slice(0, 4) + '…' + m.peer.slice(-4) : null, pay: m.pay ? { amount: m.pay.amount, symbol: sym(m.pay.mint) } : null })),
    more: Math.max(0, moves.length - 80), reading: todo.length - now.length, updated: Date.now() };
});
module.exports = (req, res) => {
  if (WALLETS.length) return read(req, res);
  res.setHeader('Cache-Control', 's-maxage=60'); res.status(200).json({ wallets: [] });
};
