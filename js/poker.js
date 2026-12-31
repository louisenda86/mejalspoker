// No-limit Texas hold'em: cards, hands, pots, opponents and a coach. No drawing here, so node can test it.
// A card is 0-51: rank (0 is a two, 12 an ace) + suit * 13. Suits: spade, heart, diamond, club.
export const NAMES = ['High card', 'One pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush', 'Royal flush']
const WORDS = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king', 'ace'], many = r => r === 4 ? 'sixes' : WORDS[r] + 's'
export const rank = c => c % 13, suit = c => Math.floor(c / 13)
const straight = m => { m = m << 1 | m >> 12 & 1; const q = m & m >> 1 & m >> 2 & m >> 3 & m >> 4; return q ? 31 - Math.clz32(q) + 3 : -1 } // top rank, or -1. The wheel (ace to five) tops at the five.
const cnt = new Uint8Array(13), sm = new Int32Array(4), sc = new Uint8Array(4)
// Any 5 to 7 cards to one number. Bigger wins, equal splits.
export function score(cards) {
  cnt.fill(0); sm.fill(0); sc.fill(0); let all = 0; for (let i = 0; i < cards.length; i++) { const c = cards[i], r = c % 13, s = c / 13 | 0; cnt[r]++; sm[s] |= 1 << r; sc[s]++; all |= 1 << r }
  let fl = -1; for (let s = 0; s < 4; s++) if (sc[s] > 4) fl = s; if (fl >= 0) { const t = straight(sm[fl]); if (t >= 0) return 8 << 20 | t << 16 }
  let four = -1, t1 = -1, t2 = -1, p1 = -1, p2 = -1; for (let r = 12; r >= 0; r--) { const n = cnt[r]; if (n === 4) { if (four < 0) four = r } else if (n === 3) { if (t1 < 0) t1 = r; else if (t2 < 0) t2 = r } else if (n === 2) { if (p1 < 0) p1 = r; else if (p2 < 0) p2 = r } }
  const top = (skip1, skip2, n, sh, m = all) => { let v = 0; for (let r = 12; r >= 0 && n; r--) if (m >> r & 1 && r !== skip1 && r !== skip2) { v |= r << sh; sh -= 4; n-- } return v }
  if (four >= 0) return 7 << 20 | four << 16 | top(four, -1, 1, 12); const pair = Math.max(t2, p1); if (t1 >= 0 && pair >= 0) return 6 << 20 | t1 << 16 | pair << 12; if (fl >= 0) return 5 << 20 | top(-1, -1, 5, 16, sm[fl]); const st = straight(all); if (st >= 0) return 4 << 20 | st << 16
  if (t1 >= 0) return 3 << 20 | t1 << 16 | top(t1, -1, 2, 12); if (p2 >= 0) return 2 << 20 | p1 << 16 | p2 << 12 | top(p1, p2, 1, 8); if (p1 >= 0) return 1 << 20 | p1 << 16 | top(p1, -1, 3, 12); return top(-1, -1, 5, 16)
}
export const category = v => { const c = v >> 20; return c === 8 && (v >> 16 & 15) === 12 ? 9 : c }
export function describe(v) { const c = v >> 20, a = v >> 16 & 15, b = v >> 12 & 15; return c === 8 ? a === 12 ? 'Royal flush' : `Straight flush to the ${WORDS[a]}` : c === 7 ? `Four ${many(a)}` : c === 6 ? `Full house, ${many(a)} over ${many(b)}` : c === 5 ? `Flush, ${WORDS[a]} high` : c === 4 ? `Straight to the ${WORDS[a]}` : c === 3 ? `Three ${many(a)}` : c === 2 ? `Two pair, ${many(a)} and ${many(b)}` : c === 1 ? `Pair of ${many(a)}` : `${WORDS[a][0].toUpperCase() + WORDS[a].slice(1)} high` }
export function best(cards) { if (cards.length <= 5) return cards.slice(); const want = score(cards), n = cards.length; for (let i = 0; i < n; i++) for (let j = i + 1; j < (n === 7 ? n : i + 2); j++) { const five = cards.filter((_, k) => k !== i && (n === 6 || k !== j)); if (score(five) === want) return five } return cards.slice(0, 5) }
export const shuffle = (rnd = Math.random) => { const d = Array.from({ length: 52 }, (_, i) => i); for (let i = 51; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[d[i], d[j]] = [d[j], d[i]] } return d }

// Chance to win against n unknown hands, by dealing the rest many times. A split counts as a share.
export function equity(hole, board, n, runs = 600, rnd = Math.random) {
  const used = new Set([...hole, ...board]), rest = []; for (let i = 0; i < 52; i++) if (!used.has(i)) rest.push(i); const need = 5 - board.length, take = need + n * 2, mine = [...hole, ...board, 0, 0, 0, 0, 0].slice(0, 7), his = mine.slice(); for (let i = 0; i < board.length; i++) his[2 + i] = board[i]; let won = 0
  for (let k = 0; k < runs; k++) { for (let i = 0; i < take; i++) { const j = i + Math.floor(rnd() * (rest.length - i)), t = rest[i]; rest[i] = rest[j]; rest[j] = t } for (let i = 0; i < need; i++) mine[2 + board.length + i] = his[2 + board.length + i] = rest[i]; const v = score(mine); let ties = 1, lost = false; for (let o = 0; o < n; o++) { his[0] = rest[need + o * 2]; his[1] = rest[need + o * 2 + 1]; const h = score(his); if (h > v) { lost = true; break } if (h === v) ties++ } if (!lost) won += 1 / ties } return won / runs
}
// Two cards before the flop, 0 to 1.
export function starting([a, b]) { let x = rank(a), y = rank(b); if (x < y) [x, y] = [y, x]; const same = suit(a) === suit(b), gap = x - y; if (!gap) return Math.min(1, .5 + x * .0417); let v = (x + 2) * .031 + (y + 2) * .019 + (same ? .07 : 0) + (gap === 1 ? .05 : gap === 2 ? .03 : gap === 3 ? .01 : -.03); if (x >= 8 && y >= 8) v += .06; return Math.max(0, Math.min(1, v)) }
// Cards that would lift the hand to a better kind by the next card, against what the board gives everyone.
export function outs(hole, board) { if (board.length < 3 || board.length > 4) return []; const used = new Set([...hole, ...board]), now = category(score([...hole, ...board])), L = []; for (let c = 0; c < 52; c++) if (!used.has(c)) { const v = category(score([...hole, ...board, c])), b = board.length === 4 ? category(score([...board, c])) : boardKind([...board, c]); if (v > now && v > b && v >= 1 && !(v === 1 && !hole.some(h => rank(h) === rank(c)))) L.push(c) } return L }
const boardKind = b => { const k = {}; let m = 0, p = 0; for (const c of b) { k[rank(c)] = (k[rank(c)] || 0) + 1 } for (const n of Object.values(k)) { m = Math.max(m, n); if (n > 1) p++ } return m === 4 ? 7 : m === 3 ? 3 : p > 1 ? 2 : p }

export const STREETS = ['Pre-flop', 'Flop', 'Turn', 'River', 'Showdown']
export class Table {
  constructor(seats, { small = 5, big = 10, unit = 1, rnd = Math.random } = {}) { this.unit = unit; // the smallest chip: split pots are cut in whole chips
    this.seats = seats.map((s, i) => ({ i, name: s.name, style: s.style, stack: s.stack, cards: [], bet: 0, total: 0, folded: true, allin: false, acted: false, open: true })); this.small = small; this.big = big; this.rnd = rnd; this.button = seats.length - 1; this.hand = 0; this.log = []; this.over = true; this.board = [] }
  get pot() { return this.seats.reduce((s, p) => s + p.total, 0) }
  alive() { return this.seats.filter(p => !p.folded) } able() { return this.seats.filter(p => !p.folded && !p.allin) } inGame() { return this.seats.filter(p => p.stack > 0) }
  after(i, ok) { const n = this.seats.length; for (let k = 1; k <= n; k++) { const p = this.seats[(i + k) % n]; if (ok(p)) return p } return null }
  note(type, data) { const e = { type, ...data }; this.log.push(e); return e }
  put(p, n) { const a = Math.min(n, p.stack); p.stack -= a; p.bet += a; p.total += a; if (!p.stack) p.allin = true; return a }
  // Deal a new hand. Returns false when only one player has chips.
  deal(deck) {
    if (this.inGame().length < 2) return false; this.log = []; this.hand++; this.deck = deck ? deck.slice() : shuffle(this.rnd); this.board = []; this.street = 0; this.over = false; this.result = null; for (const p of this.seats) Object.assign(p, { cards: [], bet: 0, total: 0, folded: p.stack <= 0, allin: false, acted: false, open: true, shown: false })
    this.button = this.after(this.button, p => !p.folded).i; const two = this.alive().length === 2, sb = two ? this.seats[this.button] : this.after(this.button, p => !p.folded), bb = this.after(sb.i, p => !p.folded); this.note('hand', { n: this.hand, button: this.button })
    for (let k = 0, p = sb; k < this.alive().length * 2; k++) { p.cards.push(this.deck.pop()); this.note('card', { seat: p.i, n: p.cards.length - 1 }); p = this.after(p.i, q => !q.folded) }
    this.note('blind', { seat: sb.i, amount: this.put(sb, this.small), which: 'small' }); this.note('blind', { seat: bb.i, amount: this.put(bb, this.big), which: 'big' }); this.high = this.big; this.step = this.big; this.turn = this.next(bb.i); if (!this.turn) this.advance(); return true
  }
  next(i) { const waiting = p => !p.folded && !p.allin && (!p.acted || p.bet < this.high); if (this.able().length === 1) { const p = this.able()[0]; return p.bet < this.high ? p : null } return this.after(i, waiting) }
  legal(p = this.turn) { const call = Math.min(this.high - p.bet, p.stack), max = p.bet + p.stack, min = Math.min(this.high + this.step, max), rivals = this.alive().some(q => q !== p && !q.allin); return { call, check: call === 0, min, max, raise: p.open && max > this.high && rivals } }
  // what: 'fold', 'check', 'call', or 'raise' with the total to raise to.
  act(what, to = 0) {
    const p = this.turn, L = this.legal(p); if (!p) throw new Error('no turn'); if (what === 'fold') { p.folded = true; this.note('fold', { seat: p.i }) } else if (what === 'raise' && L.raise) {
      to = Math.max(L.min, Math.min(L.max, Math.round(to))); const up = to - this.high, first = this.high === 0, amount = this.put(p, to - p.bet); if (up >= this.step) { this.step = up; for (const q of this.seats) if (q !== p) { q.acted = false; q.open = true } } else for (const q of this.seats) if (q !== p && q.acted) q.open = false; this.high = to; this.note(p.allin ? 'allin' : first ? 'bet' : 'raise', { seat: p.i, amount, to })
    } else { const amount = this.put(p, L.call); this.note(amount ? p.allin ? 'allin' : 'call' : 'check', { seat: p.i, amount, to: p.bet }) }
    p.acted = true; if (this.alive().length === 1) return this.finish(); this.turn = this.next(p.i); if (!this.turn) this.advance()
  }
  advance() {
    // Money nobody could match goes back.
    const s = this.seats.map(p => p.bet).sort((a, b) => b - a), top = this.seats.find(p => p.bet === s[0]); if (s[0] > s[1]) { const back = s[0] - s[1]; top.bet -= back; top.total -= back; top.stack += back; top.allin = false; this.note('return', { seat: top.i, amount: back }) }
    for (const p of this.seats) { p.bet = 0; p.acted = false; p.open = true } this.high = 0; this.step = this.big; this.note('collect', { pot: this.pot }); if (this.street === 3) return this.finish(); this.street++; this.deck.pop(); const n = this.street === 1 ? 3 : 1, cards = []; for (let i = 0; i < n; i++) cards.push(this.deck.pop()); this.board.push(...cards); this.note('street', { street: this.street, cards }); this.turn = this.able().length > 1 ? this.next(this.button) : null; if (!this.turn) this.advance()
  }
  pots() { const L = [], levels = [...new Set(this.alive().map(p => p.total))].sort((a, b) => a - b); let low = 0; for (const v of levels) { const amount = this.seats.reduce((s, p) => s + Math.max(0, Math.min(p.total, v) - low), 0); if (amount) L.push({ amount, seats: this.alive().filter(p => p.total >= v) }); low = v } const extra = this.pot - L.reduce((s, p) => s + p.amount, 0); if (extra && L.length) L.at(-1).amount += extra; return L }
  finish() {
    this.turn = null; this.over = true; const live = this.alive(), won = new Map(), pot = this.pot, give = (p, n) => { won.set(p, (won.get(p) || 0) + n); p.stack += n }
    if (live.length === 1) { const p = live[0], others = Math.max(0, ...this.seats.filter(q => q !== p).map(q => q.total)); if (p.total > others) { const back = p.total - others; p.total -= back; p.stack += back; this.note('return', { seat: p.i, amount: back }) } const amount = this.pot; give(p, amount); this.result = { shown: false, pot: amount, wins: [{ seat: p.i, amount }] } }
    else { this.street = 4; for (const p of live) { p.score = score([...p.cards, ...this.board]); p.shown = true } this.note('show', { seats: live.map(p => p.i) }); const lines = []; for (const { amount, seats } of this.pots()) { const top = Math.max(...seats.map(p => p.score)), w = seats.filter(p => p.score === top).sort((a, b) => (a.i - this.button - 1 + 2 * this.seats.length) % this.seats.length - (b.i - this.button - 1 + 2 * this.seats.length) % this.seats.length), u = this.unit, each = Math.floor(amount / w.length / u) * u; let odd = amount - each * w.length; for (const p of w) { const more = Math.min(u, odd); odd -= more; give(p, each + more) }; lines.push({ amount, seats: w.map(p => p.i) }) } this.result = { shown: true, pot, pots: lines, wins: [...won].map(([p, amount]) => ({ seat: p.i, amount, hand: describe(p.score), cards: best([...p.cards, ...this.board]) })) } }
    for (const p of this.seats) { p.total = 0; p.bet = 0 } this.note('win', this.result); for (const p of this.seats) if (p.stack <= 0 && p.cards.length) this.note('bust', { seat: p.i })
  }
}
// ---- Opponents. tight: how good a hand must be. bold: how often they raise. bluff: how often they lie.
export function decide(t, p = t.turn, rnd = t.rnd) {
  const L = t.legal(p), n = t.alive().length - 1, pot = t.pot, S = p.style, odds = L.call / (pot + L.call || 1), noise = (rnd() - .5) * .1; let v
  if (t.street === 0) { const s = starting(p.cards) + noise * .6; v = s; const price = L.call / t.big, need = S.tight + Math.min(.32, Math.max(0, price - 1) * .035); if (s < need && L.call > 0) return rnd() < S.bluff * .3 && price <= 3 && L.raise ? ['raise', t.high * 3] : ['fold']; if (s > .72 - S.bold * .12 && L.raise && rnd() < .55 + S.bold * .4) return t.high > t.big * 7 ? s > .85 ? ['raise', L.max] : ['call'] : ['raise', Math.round((t.high * (2.5 + rnd()) + pot * .2) / 5) * 5]; return [L.check ? 'check' : 'call'] }
  v = equity(p.cards, t.board, n, 160, rnd) + noise; const fair = 1 / (n + 1), strong = v > fair + (1 - fair) * (.42 - S.bold * .12); const size = k => Math.max(L.min, Math.round((t.high + pot * k) / 5) * 5)
  if (strong && L.raise && rnd() < .5 + S.bold * .4) return v > .86 && rnd() < .3 ? ['raise', L.max] : ['raise', size(.45 + rnd() * .4)]
  if (L.check) return L.raise && rnd() < S.bluff * (n === 1 ? 1 : .5) ? ['raise', size(.5 + rnd() * .25)] : ['check']; if (v > odds + .03 + S.tight * .1) return ['call']; return ['fold']
}
// ---- The coach: what you hold, how often it wins, what the call costs, and one plain suggestion.
export function coach(t, p, runs = 900) {
  const L = t.legal(p), n = t.alive().length - 1, pot = t.pot, win = equity(p.cards, t.board, n, runs, Math.random), need = L.call ? L.call / (pot + L.call) : 0, hand = t.board.length ? describe(score([...p.cards, ...t.board])) : pocket(p.cards), o = outs(p.cards, t.board).length, fair = 1 / (n + 1); let move, why
  if (t.street === 0) { const s = starting(p.cards); if (s >= .74) [move, why] = [L.raise ? 'Raise' : 'Call', 'One of the best starts there is. Make it cost them.']; else if (s >= .56) [move, why] = L.call > t.big * 4 ? ['Fold', 'A decent start, but the price is too high.'] : [L.check ? 'Check' : 'Call', 'Good enough to see three cards.']; else [move, why] = L.check ? ['Check', 'It is free. Look at the flop.'] : win > need + .1 && L.call <= t.big ? ['Call', 'Cheap enough to look, once.'] : ['Fold', 'Most starting hands are like this one. Let it go.'] }
  else if (L.check) [move, why] = win > fair + (1 - fair) * .38 && L.raise ? ['Bet', `You are ahead more often than not. Bet about half the pot, ${Math.max(t.big, Math.round(pot / 10) * 5)}.`] : ['Check', o >= 8 ? 'Free card, and many of them help you.' : 'Nothing to defend yet. Take the free card.']
  else if (win > .72 && L.raise) [move, why] = ['Raise', 'You are well ahead. Do not let them draw for cheap.']; else if (win > need + .02) [move, why] = ['Call', `You need to win ${Math.round(need * 100)}% of the time to break even, and you should do better.`]; else [move, why] = ['Fold', `The call needs ${Math.round(need * 100)}%, and you have about ${Math.round(win * 100)}%. Save the chips.`]
  return { win, need, hand, outs: o, move, why, pot, call: L.call }
}
const CAP = s => s[0].toUpperCase() + s.slice(1)
export const called = c => `${WORDS[rank(c)]} of ${['spades', 'hearts', 'diamonds', 'clubs'][suit(c)]}`
export const pocket = ([a, b]) => { let x = rank(a), y = rank(b); if (x < y) [x, y] = [y, x]; return x === y ? `Pocket ${many(x)}` : `${CAP(WORDS[x])} ${WORDS[y]} ${suit(a) === suit(b) ? 'suited' : 'offsuit'}` }
