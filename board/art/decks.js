import a from './a.js'
import b from './b.js'
import c from './c.js'
import d from './d.js'
import e from './e.js'
export const DECKS = [...a, ...b, ...c, ...d, ...e].sort((x, y) => x.ref - y.ref)
// One card of a deck as SVG. what: 'Kh', '10s', 'Ad', 'back', or 'court' for the figure that was approved first.
export const card = (d, what) => { if (what === 'back') return d.back(); if (what === 'court') return d.court(); if (what === 'number') return d.number(); const [, r, s] = what.match(/^(10|[2-9JQKA])([shdc])$/); return r === 'A' ? d.ace(s) : 'JQK'.includes(r) ? d.court(r, s) : d.number(+r, s) }
