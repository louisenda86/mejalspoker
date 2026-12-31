// The thirteen decks. Each one is a picture, cards/<id>.webp: 8 across, 7 down. A card's number is its place, the back is number 52.
export const COLS = 8, ROWS = 7, BACK = 52
export const DECKS = [
  ['red-lacquer', 'Red Lacquer', 'Lacquer red, black blossom, gold leaf', '#5b0f12'],
  ['lap-dog', 'Lap Dog', 'Vienna parlour silk, spaniel included', '#6d2419'],
  ['loose-register', 'Loose Register', 'A Paris wood block, three inks that miss', '#27346b'],
  ['rapier', 'Rapier', 'Poster black, bottle green, one red curl', '#1f5a3d'],
  ['dead-draw', 'Dead Draw', 'Wanted poster ink on canvas card', '#5a3a22'],
  ['spin-cycle', 'Spin Cycle', 'Launderette, 2 a.m., off a worn tape', '#2c4a45'],
  ['lights-out', 'Lights Out', 'Moon through the blind, one hard shadow', '#1c2f4d'],
  ['high-tide', 'High Tide', 'Seaside comic, thick line, flat colour', '#1f8f8a'],
  ['sitting-pretty', 'Sitting Pretty', 'Gouache glamour from a 1950s back room', '#2f6a55'],
  ['lion-gate', 'Lion Gate', 'Babylon in brick red, lapis and gold', '#243577'],
  ['dot-gain', 'Dot Gain', 'Fat brush, coarse dots, roadside America', '#06795d'],
  ['the-regular', 'The Regular', 'The deck every table already knows', '#0f5c36'],
  ['koi-silk', 'Koi Silk', 'Enamel blue and peony pink, koi in the sleeve', '#0f3f9a'],
].map(([id, name, line, felt], i) => ({ id, name, line, felt, i }))
export const deck = id => DECKS.find(d => d.id === id) || DECKS[0]
export const another = id => { const L = DECKS.filter(d => d.id !== id); return L[Math.floor(Math.random() * L.length)] }
const kept = new Map()
// The picture of a deck, fetched once.
export const picture = id => { if (!kept.has(id)) { const i = new Image(); i.src = `cards/${id}.webp`; kept.set(id, i.decode().then(() => i).catch(e => { kept.delete(id); throw e })) } return kept.get(id) }
// Where a card sits in its picture, as a style. small.webp holds the 13 courts over the 13 backs.
export const place = n => { const c = n < 0 ? BACK : n; return `${c % COLS / (COLS - 1) * 100}% ${Math.floor(c / COLS) / (ROWS - 1) * 100}%` }
export const small = (d, back = 0) => `background-position:${d.i / (DECKS.length - 1) * 100}% ${back * 100}%`
// The buttons to choose from: thirteen courts, then a fan of backs for luck.
export const choices = () => DECKS.map(d => `<button class="deck" data-deck="${d.id}" title="${d.name}"><i style="${small(d)}"></i><span>${d.name}</span></button>`).join('') + `<button class="deck luck" data-deck="" title="Surprise me"><i>${['dot-gain', 'koi-silk', 'rapier'].map(id => `<i style="${small(deck(id), 1)}"></i>`).join('')}</i><span>Surprise me</span></button>`
