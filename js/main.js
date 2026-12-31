// Starts everything, turns the pages, and passes your mouse, keys and touches to whichever scene is on.
import { Press, U, inks } from './burin.js'
import { PALETTES, palette } from './palettes.js'
import { load } from './cast.js'
import { icon, lettering, thorns } from './sigil.js'
import { BOOKS, SOURCES } from './words.js'
import { TOOLS } from './tools.js'
import { Sound } from './sound.js'
import { Him, SHOTS as HIS } from './scene-him.js'
import { Her, SHOTS as HERS } from './scene-her.js'
import { TableScene, SEATS } from './scene-table.js'
import { Game } from './game.js'
import { LOOP } from './stage.js'
import { Desk } from './desk.js'
import { deck, picture, choices, another } from './decks.js'
const $ = s => document.querySelector(s), root = document.documentElement, body = document.body, clip = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, PAGES = BOOKS.flatMap((b, k) => b.pages.map((p, i) => ({ ...p, book: b, k, i }))), find = id => PAGES.find(p => p.id === id) || PAGES[0]
const sound = new Sound(), S = { page: null, time: 0, clock: 0, playing: !calm, wantSound: true, ink: 0, to: 1, swap: null, busy: false, bare: false, slow: 0, cuts: [0, 0, 0, 0], view: 'table' }
let press, scenes, stage, game, desk, saved = null

// ---- Labels and thorns
const put = (id, name, label) => { const b = $(id); b.innerHTML = icon(name); if (label) { b.setAttribute('aria-label', label); b.title = label } }
$('#mark').innerHTML = lettering('MEJALISM CORP', { label: false }); for (const [id, n] of [['#share', 'link'], ['#hide', 'hide'], ['#tint', 'tint'], ['#film', 'record'], ['#info', 'info'], ['#prev', 'prev'], ['#next', 'next'], ['#browse', 'browse'], ['#up', 'up'], ['#down', 'down'], ['#deck', 'spade'], ['#desk-on', 'desk']]) put(id, n); $('#share').setAttribute('aria-label', 'Copy a link to this page'); $('#hide').setAttribute('aria-label', 'Hide controls'); $('#tint').setAttribute('aria-label', 'Colours'); $('#film').setAttribute('aria-label', 'Save a scene as a video'); for (const b of document.querySelectorAll('.shut')) b.innerHTML = icon('close')
const labels = () => { put('#sound', sound.on ? 'sound' : 'mute', sound.on ? 'Turn the sound off (M)' : 'Turn the sound on (M)'); $('#sound').setAttribute('aria-pressed', sound.on); put('#play', S.playing ? 'pause' : 'play', S.playing ? 'Pause (Space)' : 'Play (Space)'); const f = !!document.fullscreenElement; put('#full', f ? 'shrink' : 'full', f ? 'Leave full screen (F)' : 'Full screen (F)') }; labels()
// ---- Colours. The renderer and the page change together, and the choice is remembered.
const ARROW = thorns([[2, 2, 6, 11, 5, 24, 4, .35], [2, 2, 12, 5, 24, 6, 4, .35], [2, 2, 11, 10, 22, 23, 4.4, .4]]), arrow = (fill, line) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 26 26"><path d="${ARROW}" fill="${fill}" stroke="${line}" stroke-width="1.6" paint-order="stroke"/></svg>`)}") 2 2`
const swatch = p => `<svg viewBox="0 0 54 34" aria-hidden="true"><path d="M0 0H54V34H0Z" fill="${p.inks[0]}" stroke="none"/>${[1, 2, 4, 3, 5].map((k, i) => `<path d="${thorns([[9 + i * 9, 29, 5 + i * 9, 16, 11 + i * 9, 4, 3.4, .42]])}" fill="${p.inks[k]}" stroke="none"/>`).join('')}</svg>`
$('#tints').innerHTML = PALETTES.map(p => `<button data-tint="${p.id}">${swatch(p)}<span><b>${p.name}</b>${p.about}</span></button>`).join('')
function dye(id, quiet) {
  const p = palette(id), c = p.page, snap = quiet || calm || !press; S.tint = p.id; inks(p, snap); if (press) press.print.uniforms.uTurn.value = snap ? 1 : 0; for (const k in c) root.style.setProperty('--' + k, c[k]); root.style.colorScheme = p.light ? 'light' : 'dark'; $('meta[name=theme-color]').content = c.paper; root.style.setProperty('--cursor', arrow(c.ink, c.paper) + ', default'); root.style.setProperty('--press', arrow(c.gold, c.paper) + ', pointer')
  for (const b of $('#tints').children) b.setAttribute('aria-pressed', b.dataset.tint === p.id); root.classList.toggle('film-look', p.id === 'film'); if (scenes) scenes[2].paint.grey = p.id === 'film'; desk?.dye(p); if (quiet) return; sound.say('page'); try { localStorage.setItem('dead-mans-colours', p.id) } catch {}
}
{ let kept; try { kept = localStorage.getItem('dead-mans-colours') } catch {} dye(kept, true) }
// ---- The deck. It is one for both tables, the 3D one and the computer.
$('#decks').innerHTML = `<p><b></b><span></span></p><div class="row-of">${choices()}</div>`
function cards(id, quiet) {
  const d = deck(id); S.deck = d.id; $('#decks b').textContent = d.name; $('#decks p span').textContent = d.line; for (const b of document.querySelectorAll('#decks .deck')) b.setAttribute('aria-pressed', b.dataset.deck === d.id); if (scenes) wear(); if (quiet) return; sound.say('flip'); setTimeout(() => sound.say('flip', 1.15, .8), 90); try { localStorage.setItem('dead-mans-deck', d.id) } catch {}
}
function wear() { if (S.page?.k !== 2) return; const d = deck(S.deck); desk.use(d); new Image().src = `cast/${S.tint}.webp`; if (S.worn !== d.id) picture(d.id).then(i => { if (S.deck === d.id && S.worn !== d.id) { S.worn = d.id; scenes[2].paint.use(i) } }).catch(() => note('That deck did not load. Try again.')) }
try { cards(localStorage.getItem('dead-mans-deck'), true); S.view = localStorage.getItem('dead-mans-view') === 'desk' ? 'desk' : 'table' } catch { cards(null, true) }
const decks = on => { if (on === !$('#decks').hidden) return; $('#decks').hidden = !on; root.classList.toggle('choosing', on); $('#deck').setAttribute('aria-expanded', on); if (on) { const b = $('#decks [aria-pressed=true]'); b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest', inline: 'center' }) } else if ($('#decks').contains(document.activeElement) || document.activeElement === body) $('#deck').focus({ preventScroll: true }); layout() }
// Sit down at the computer, or get up again.
function sit(view, quiet) {
  if (!stage || S.page.k !== 2 || S.leaning) return; const on = view === 'desk', move = () => { S.leaning = false; cv.style.transform = cv.style.transition = ''; root.classList.remove('leaning'); S.view = view; if (on) { S.playing = true; labels() } desk.show(on); layout(); if (!quiet) { (on ? desk.q('[data-menu=game]') : $('#desk-on')).focus({ preventScroll: true }); try { localStorage.setItem('dead-mans-view', view) } catch {} } }; tints(false); decks(false); if (on === desk.on) return
  if (on && !quiet && !calm) { const [x, y] = scenes[2].spotAt(scenes[2].pc.localToWorld(scenes[2].pc.face.position.clone())); S.leaning = true; root.classList.add('leaning'); sound.say('key', 1.1, .6); cv.style.transformOrigin = `${x * 100}% ${y * 100}%`; cv.style.transition = 'transform .5s cubic-bezier(.6,0,.9,.4)'; cv.style.transform = `translate(${(.5 - x) * 100}%,${(.5 - y) * 100}%) scale(6)`; setTimeout(move, 480) } else { if (!quiet) sound.say(on ? 'key' : 'page'); move() }
}
const tints = on => { if (on === !$('#tints').hidden) return; $('#tints').hidden = !on; $('#tint').setAttribute('aria-expanded', on); if (on) $('#tints [aria-pressed=true]').focus({ preventScroll: true }); else if ($('#tints').contains(document.activeElement) || document.activeElement === body) $('#tint').focus({ preventScroll: true }) }
$('#contents').innerHTML = `<button class="shut" aria-label="Close">${icon('close')}</button><div class="cols">${BOOKS.map(b => `<section class="book"><span class="mark">${icon(b.sigil)}</span><h2><a href="#${b.id}">${lettering(b.name)}</a></h2><p>${b.about}</p><ol>${b.pages.map((p, i) => i || b.pages.length === 1 ? `<li><a href="#${p.id}">${p.year ? p.year + ' ' : ''}${b.pages.length === 1 ? 'Sit down and play' : p.title}</a></li>` : '').join('')}</ol>${b.pages.length === 1 ? `<p class="who">No-limit Texas hold'em, 500 chips each, with a coach if you want one. You play against:</p><dl class="who">${SEATS.slice(1).map(s => `<dt>${s.name}</dt><dd>${s.tag}</dd>`).join('')}</dl>` : ''}</section>`).join('')}</div>`
for (const [t, u] of SOURCES) { const li = document.createElement('li'), a = document.createElement('a'); a.href = u; a.textContent = t; li.append(a); $('#sources').append(li) }
let noteTimer; const note = s => { $('#note').textContent = s; $('#note').classList.add('on'); clearTimeout(noteTimer); noteTimer = setTimeout(() => $('#note').classList.remove('on'), 2600) }

// ---- Pages
const sheets = ['#contents', '#about', '#video'], open = () => sheets.find(s => !$(s).hidden); let back
const sheet = id => { tints(false); decks(false); const was = open(); for (const s of sheets) $(s).hidden = s !== id; $('#browse').setAttribute('aria-expanded', id === '#contents'); if (id && !was) back = document.activeElement; if (id) { $(id).scrollTop = 0; $(id).querySelector('.shut').focus({ preventScroll: true }) } else if (was) back?.focus?.({ preventScroll: true }); if (id === '#contents') for (const a of $(id).querySelectorAll('li a')) a.getAttribute('href') === '#' + S.page.id && S.page.i + (S.page.k === 2) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); sound.music(sound.bed, sound.level, !!id) }
const go = id => { const p = find(id); if (location.hash.slice(1) === p.id || (!location.hash && p === PAGES[0])) show(p); else location.hash = p.id }
const step = d => { const p = S.page, n = PAGES[PAGES.indexOf(p) + d]; if (n && n.k === p.k) go(n.id); else if (n && d > 0) go(n.id) }, section = d => go(BOOKS[(S.page.k + d + 3) % 3].id)
function show(p, first) {
  if (p === S.page) return; const was = S.page, page = $('#page'); S.page = p; sheet(null); clearTimeout(show.t); const turn = () => { words(S.page); page.classList.remove('gone') }
  for (const id of ['#deck', '#desk-on']) $(id).hidden = p.k !== 2; decks(false); if (p.k !== 2) desk.show(false)
  if (!was || was.k !== p.k) { if (calm) { S.playing = p.k === 2; labels() } page.classList.add('gone'); $('#game').hidden = true; S.to = 0; S.swap = () => { const q = S.page; stage?.lay([]); stage = scenes[q.k]; stage.now = null; stage.go(shotOf(q), true); S.to = 1; turn(); if (q.k === 2) { $('#game').hidden = false; $('#page').hidden = true; game.start(); wear() } layout(); if (q.k === 2) sit(S.view, true) }; if (first) { S.ink = 0; S.swap(); S.swap = null } sound.say('drain', 1, .6); sound.music(['night', 'study', 'night'][p.k], p.k === 2 ? .55 : .7) }
  else if (!S.swap) { page.classList.add('gone'); sound.say('page'); stage.go(shotOf(p)); show.t = setTimeout(turn, calm ? 0 : 200) }
  $('#name').textContent = p.book.name; $('#time').hidden = p.k === 2; document.title = p.i ? `${p.title} · Dead man's table` : p.k ? `${p.book.name} · Dead man's table` : "Dead man's table"
}
const shotOf = p => p.k === 2 ? scenes[2].home() : [HIS, HERS][p.k][p.shot]
function words(p) {
  const page = $('#page'), n = p.book.pages.length; page.hidden = p.k === 2; if (p.k === 2) return; page.className = `${p.book.side}${p.open ? ' open' : ''}${p.live === 'ranks' || p.live === 'starts' ? ' long' : ''}`; page.scrollTop = 0
  $('#text').innerHTML = `${p.year ? `<p class="year">${p.year}</p>` : ''}<h1>${p.open ? lettering(p.title) : p.title}</h1>${p.body}`; $('#tool').replaceChildren(); stage.lay(p.cards || [], p.gold || []); if (p.live) TOOLS[p.live]($('#tool'), stage, (...a) => sound.say(...a))
  const nx = p.book.pages[p.i + 1]; $('#up').hidden = !p.i; $('#down').hidden = !!p.open || !nx; $('#count').textContent = p.i ? `${p.i} of ${n - 1}` : ''; const a = $('#ahead'); a.textContent = p.go || nx.title; a.onclick = () => p.to ? go(p.to) : step(1); layout()
}
// ---- Sizes. The page says how much room the picture has left.
function layout() {
  if (!press) return; const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 3), px = Math.max(1, Math.round(Math.min(h * d / 540, w * d / 480))) + S.slow, tall = w < h * 1.12 || w < 820 && h > 520; root.classList.toggle('tall', tall); root.style.setProperty('--type', clip(11 * px / d, 14, 26).toFixed(3) + 'px'); if (!S.busy && (press.px !== px || press.W !== w * d || press.H !== h * d)) { press.size(w * d, h * d, px); press.W = w * d; press.H = h * d } S.d = d; S.tall = tall; const low = !tall && h <= 520; root.classList.toggle('low', low); if (scenes) scenes[2].low = low
  desk?.layout(w, h, tall); if (!stage) return; if (S.page?.k === 2 && stage === scenes[2] && S.wasTall !== tall + low * 2) stage.go(stage.home()); S.wasTall = tall + low * 2; const page = $('#page'); if (S.page?.k === 2 && !$('#decks').hidden) stage.room = [0, clip($('#decks').offsetHeight / h / 2, 0, .16)]; else if (page.hidden || S.page.open || S.bare) stage.room = tall && S.page?.k === 2 && !S.bare ? [0, game.help ? .19 : .13] : tall && S.page.open && !S.bare ? [0, .07] : low && S.page?.k === 2 && !S.bare ? [game.help ? .09 : 0, .05] : [0, 0]; else { const r = page.getBoundingClientRect(); stage.room = tall ? [0, clip((h - r.top) / h / 2, 0, .3)] : [S.page.book.side === 'left' ? r.right / w / 2 : -(w - r.left) / w / 2, 0] }
}
const pageSize = new ResizeObserver(() => layout()); pageSize.observe($('#page')); addEventListener('resize', layout)
// Clear the paper under the words.
function clearing(dt) { const k = S.d / press.px, H = press.h, list = [$('#page'), $('#coach')]; list.forEach((e, i) => { const seen = !e.hidden && !e.closest('[hidden]') && !e.classList.contains('gone') && !S.bare && !open() && $('#decks').hidden, r = seen ? e.getBoundingClientRect() : null; if (r) { const m = 10; press.cut[i].set((r.left - m) * k, H - (r.bottom + m) * k, (r.right + m) * k, H - (r.top - m) * k) } S.cuts[i] = clip(S.cuts[i] + (seen ? dt : -dt) * 4); press.cutOn[i] = calm ? +seen : S.cuts[i] }) }

// ---- Every frame
let last = 0, ms = 16
function frame(now) {
  requestAnimationFrame(frame); if (S.busy || !stage) { last = now; return } const raw = (now - last) / 1000, dt = clip(raw, 0, .1); last = now; if (open()) return
  ms += (Math.min(raw, .2) * 1000 - ms) * .03; const p = S.page, run = S.playing ? dt : 0; S.clock += dt; const was = S.time; S.time = (S.time + run) % LOOP
  S.ink += clip(S.to - S.ink, -dt * 2.9, dt * 1.25); if (calm) S.ink = S.to; if (S.swap && S.ink <= 0) { const f = S.swap; S.swap = null; f() }
  stage.film(dt, false, S.time); stage.update(S.time, run, true, S.clock); if (S.playing && p.k < 2 && S.to) for (const [at, name] of [Him, Her][p.k].cues) if (was <= at && S.time > at || S.time < was && at < S.time) sound.say(name, 1, .8)
  U.uTime.value = S.clock; U.uInk.value = p.k === 2 ? 1 : U.uInk.value; const v = S.ink; U.uInk.value *= Math.min(v, 1 - stage.hush); const g = press.print.uniforms; g.uBoardInk.value = v * (1 - stage.hush * .75); if (g.uTurn.value < 1) g.uTurn.value = Math.min(1, g.uTurn.value + dt * 1.15); if (calm) g.uGlitch.value = 0; else if (v < .12) g.uGlitch.value = .8
  if (desk.on) { desk.frame(dt); return }
  if (p.k === 2 && !$('#game').hidden) game.frame(innerWidth, innerHeight); clearing(dt); hover(); stage.draw({ shadow: S.half && (S.odd = !S.odd) ? 'keep' : true })
  const s = Math.floor(S.time), t = `0:${String(s).padStart(2, '0')} / 0:30`; if ($('#time').textContent !== t) $('#time').textContent = t; pace(dt)
}
// A slow machine first gets fewer shadows, then bigger dots.
let since = 0; function pace(dt) { since += dt; if (since < 4 || document.hidden) return; if (ms > 27 && !S.half) { S.half = true; since = 1 } else if (ms > 40 && !S.slow) { S.slow = 1; layout(); since = 0 } }

// ---- Mouse and touch
const HINTS = { C: 'make him laugh', B: 'make him laugh', L: 'make him laugh', R: 'make him laugh', lamp: 'push the lamp', desk: 'play on the computer', pc: 'press a key', pot: 'toss in a chip', cards: 'turn the cards', lady: 'say hello', roses: 'shake the roses', gown: 'brush the silk', chips: 'raise a little', felt: 'check or call' }
const cv = $('#stage'); let drag = null, fine = matchMedia('(hover: hover)').matches
const point = e => { const q = stage.pointer; q.x = e.clientX / innerWidth * 2 - 1; q.y = 1 - e.clientY / innerHeight * 2; S.at = [e.clientX, e.clientY] }
const spot = () => { if (stage.close_) return { name: 'back', act: () => { stage.closeUntil = 0 } }; const q = stage.pointer, s = stage.under(q.x, q.y); return s && (s.name !== 'chips' && s.name !== 'felt' || game.ask) && !(s.name === 'chips' && !game.L?.raise) ? s : null }
function hover() {
  const tip = $('#tip'), met = S.page.k === 2 && stage.close_ || 0; if (met !== S.met) { S.met = met; $('#game').classList.toggle('near', !!met); game.tags.forEach((t, i) => t.classList.toggle('met', i === met)) }
  if (met) { tip.classList.add('on'); tip.textContent = SEATS[met].tag; cv.style.cursor = ''; const r = game.tags[met].getBoundingClientRect(), w = tip.offsetWidth; tip.style.transform = `translate(${Math.round(clip(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8))}px,${Math.round(Math.min(r.bottom + 6, innerHeight - 150))}px)`; return }
  const s = fine && S.at && !drag?.far && S.over ? spot() : null; stage.pointer.over = s; cv.style.cursor = s ? 'var(--press)' : ''; tip.classList.toggle('on', !!s); if (s) { const t = s.name.startsWith('seat') ? stage.players[+s.name[4]].fell ? '' : game.tags[+s.name[4]].title : HINTS[s.name] || s.name; if (tip.textContent !== t) tip.textContent = t; const w = tip.offsetWidth; tip.style.transform = `translate(${Math.round(clip(S.at[0] + 22, 8, innerWidth - w - 8))}px,${Math.round(clip(S.at[1] + 20, 8, innerHeight - 40))}px)` } }
cv.addEventListener('pointerenter', () => { S.over = true }); cv.addEventListener('pointerleave', () => { S.over = false })
addEventListener('pointermove', e => { if (!stage || S.busy) return; point(e); if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 9) drag.far = true; if (drag.far && e.pointerType !== 'touch') { stage.orbit.tx = clip(drag.ox - dx * .0032, -.55, .55); stage.orbit.ty = clip(drag.oy - dy * .0024, -.28, .2) } } wake() })
cv.addEventListener('pointerdown', e => { if (!stage || S.busy) return; point(e); cv.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, t: performance.now(), ox: stage.orbit.tx, oy: stage.orbit.ty } })
cv.addEventListener('pointerup', e => { if (!drag || !stage) return; const d = drag, dx = e.clientX - d.x, dy = e.clientY - d.y; drag = null; if (!d.far) { const s = spot(); s?.act(S.clock); return } if (e.pointerType !== 'touch') return; if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) section(dx < 0 ? 1 : -1); else if (Math.abs(dy) > 55 && S.page.k < 2) step(dy < 0 ? 1 : -1) }); cv.addEventListener('pointercancel', () => { drag = null })
let turned = 0; addEventListener('wheel', e => { if (!stage || open() || S.page.k === 2 || S.busy) return; const pg = $('#page'); if (pg.contains(e.target) && pg.scrollHeight > pg.clientHeight + 4) { const end = e.deltaY > 0 ? pg.scrollTop + pg.clientHeight >= pg.scrollHeight - 3 : pg.scrollTop <= 2; if (!end) { turned = performance.now(); return } } const now = performance.now(); if (now - turned < 620 || Math.abs(e.deltaY) < 12) return; turned = now; step(e.deltaY > 0 ? 1 : -1) }, { passive: true })
let sleep; const wake = () => { if (!S.bare) return; root.classList.add('awake'); clearTimeout(sleep); sleep = setTimeout(() => root.classList.remove('awake'), 1800) }

// ---- Buttons and keys
const ready = fn => () => { if (stage && !S.busy) fn() }
const setSound = async on => { S.wantSound = on; if (on) await sound.start(S.time).catch(() => {}); else sound.stop(); labels() }, toggle = () => { S.playing = !S.playing; labels() }, bare = on => { S.bare = on; root.classList.toggle('bare', on); $('#show').hidden = !on; if (on) { sheet(null); wake() } layout() }, next = () => { const i = PALETTES.findIndex(p => p.id === S.tint), p = PALETTES[(i + 1) % PALETTES.length]; dye(p.id); note(p.name) }
const full = async () => { try { document.fullscreenElement ? await document.exitFullscreen() : await root.requestFullscreen() } catch { note('Full screen is not available here') } }; document.addEventListener('fullscreenchange', labels)
const share = async () => { const home = document.querySelector('link[rel=canonical]')?.href, inside = window.claude?.use || self !== top, url = (inside && home ? home : location.href.split('#')[0]) + '#' + S.page.id; try { await navigator.clipboard.writeText(url); put('#share', 'tick'); note('Link copied'); setTimeout(() => put('#share', 'link'), 1600) } catch { note(url) } }
for (const [id, fn] of [['#sound', () => setSound(!sound.on)], ['#play', toggle], ['#share', share], ['#full', full], ['#hide', () => bare(true)], ['#show', () => bare(false)], ['#prev', () => section(-1)], ['#next', () => section(1)], ['#up', () => step(-1)], ['#down', () => step(1)], ['#mark', () => sheet('#contents')], ['#browse', () => sheet('#contents')], ['#info', () => sheet('#about')], ['#tint', () => { decks(false); tints($('#tints').hidden) }], ['#deck', () => decks($('#decks').hidden)], ['#desk-on', () => sit('desk')], ['#film', () => { $(S.page.k === 1 ? '#which-her' : '#which-his').checked = true; sheet('#video') }]]) $(id).addEventListener('click', ready(fn))
for (const b of $('#tints').children) b.addEventListener('click', ready(() => dye(b.dataset.tint))); addEventListener('pointerdown', e => { if (!e.target.closest('#tints, #tint')) tints(false); if (!e.target.closest('#decks, #deck')) decks(false) }, true)
for (const b of document.querySelectorAll('#decks .deck')) b.addEventListener('click', ready(() => cards(b.dataset.deck || another(S.deck).id)))
for (const b of document.querySelectorAll('.shut')) b.addEventListener('click', ready(() => sheet(null))); for (const a of $('#contents').querySelectorAll('a')) a.addEventListener('click', e => { e.preventDefault(); const id = a.hash.slice(1); if (find(id) === S.page) sheet(null); else go(id) }); $('#fresh').addEventListener('click', () => { sheet(null); go('your-hand') })
addEventListener('keydown', e => {
  if (!stage || S.busy || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key, on = document.activeElement, field = on?.matches?.('input'), press1 = on?.matches?.('button, a') && (k === 'Enter' || k === ' '); if (k === 'Escape') { if (open()) sheet(null); else if (!$('#tints').hidden) tints(false); else if (!$('#decks').hidden) decks(false); else if (desk.busy) desk.shut(); else if (S.bare) bare(false); return } if (open()) return; if (field && /^(Arrow|Home|End|Page)/.test(k)) return; if (press1) return; if ($('#tints').contains(on) && /^Arrow(Up|Down)$/.test(k)) { e.preventDefault(); const l = [...$('#tints').children]; l[(l.indexOf(on) + (k === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus(); return }
  if ($('#decks').contains(on) && /^Arrow/.test(k)) { e.preventDefault(); const l = [...document.querySelectorAll('#decks .deck')], b = l[(l.indexOf(on) + (/Right|Down/.test(k) ? 1 : l.length - 1)) % l.length]; b.focus(); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (b.dataset.deck) cards(b.dataset.deck); return }
  if (S.page.k === 2 && !S.bare && /^[dt]$/i.test(k)) { e.preventDefault(); if (/t/i.test(k)) sit(desk.on ? 'table' : 'desk'); else if (desk.on) { desk.menu(null); desk.window(desk.open === 'deck' ? null : 'deck') } else decks($('#decks').hidden); return } if (desk.on && (/^[h ]$/i.test(k) || desk.busy && !/^[mpf]$/i.test(k))) return
  if (!$('#decks').hidden && /^([1-3]|Enter|Arrow.*|[ch ])$/i.test(k)) return
  if (S.page.k === 2 && !S.bare && game.key(k)) { e.preventDefault(); return } const f = { ArrowLeft: () => section(-1), ArrowRight: () => section(1), ArrowUp: () => S.page.k < 2 && step(-1), ArrowDown: () => S.page.k < 2 && step(1), PageUp: () => S.page.k < 2 && step(-1), PageDown: () => S.page.k < 2 && step(1), ' ': toggle, m: () => setSound(!sound.on), f: full, p: next, h: () => bare(!S.bare) }[k.length === 1 ? k.toLowerCase() : k]; if (f) { e.preventDefault(); f() }
})
// Browsers only allow sound after a press, so the first one anywhere starts it.
const first = e => { if (e.target.closest?.('#sound') || e.key === 'm' || e.key === 'M' || e.key === 'Tab') return; removeEventListener('pointerup', first); removeEventListener('keyup', first); if (S.wantSound && !sound.on) setSound(true) }; addEventListener('pointerup', first); addEventListener('keyup', first); $('#sound').addEventListener('click', () => { removeEventListener('pointerup', first); removeEventListener('keyup', first) })
addEventListener('hashchange', () => stage && show(find(location.hash.slice(1)))); document.addEventListener('visibilitychange', () => { if (!sound.c) return; document.hidden ? sound.c.suspend() : sound.on && sound.c.resume() })

// ---- Save a video
{ let stop = false; $('#cancel').onclick = () => { stop = true }; $('#make').onclick = async () => {
  const said = $('#said'), her = $('#which-her').checked, k = her ? 1 : 0, s = scenes[k], bar = $('#done'), keep = { stage, now: s.now, room: s.room, x: s.pointer }; const { make, choices, canSave, save } = await import('./record.js'); if (!(await choices(1080, 30)).length) { said.textContent = 'This browser cannot write video files. A recent Chrome, Edge or Safari can.'; return } if (!await canSave()) { said.textContent = 'Saving files is not available in this view.'; return }
  stop = false; S.busy = true; $('#make').disabled = true; $('#cancel').hidden = false; said.textContent = 'Drawing 900 frames.'; const { soundtrack } = await import('./sound.js'), shot = [HIS, HERS][k].hero
  try { s.lay([]); s.held.forEach(h => s.glass.remove(h.card.group)); s.held = []; s.hush = s.quiet = 0; s.room = [0, 0]; s.pokes = {}; const live = s.pointer; s.pointer = { x: 0, y: 0, sx: 0, sy: 0, over: null }; s.go(shot, true); press.cutOn.fill(0); press.print.uniforms.uBoardInk.value = press.print.uniforms.uTurn.value = 1
    const out = await make({ size: 1080, fps: 30, seconds: LOOP, music: () => soundtrack(her ? 'study' : 'night', [Him, Her][k].cues), begin: () => press.size(1920, 1080, 2), draw: n => { const t = n / 30; s.film(1 / 30, true, t); s.update(t, 1 / 30, false, t); U.uTime.value = t; s.draw({ show: n % 10 === 0 }); return press.bytes(1920, 1080) }, step: v => { bar.style.setProperty('--p', v * 100 + '%'); said.textContent = `${Math.round(v * 100)}% drawn` }, stopped: () => stop }); s.pointer = live
    if (!out) said.textContent = 'Stopped.'; else { said.textContent = `Ready, ${(out.blob.size / 1e6).toFixed(0)} MB.${out.voice ? '' : ' This browser could not add the sound.'}`; const b = document.createElement('button'); b.className = 'link'; b.textContent = 'Save it'; const go = () => save(out.blob, `dead-mans-table-${her ? 'her' : 'his'}-hand.mp4`).then(() => { said.textContent = 'Saved.' }).catch(e => { said.textContent = e?.code === 'denied' || e?.name === 'AbortError' ? 'Not saved. ' : 'It could not be saved. '; said.append(b) }); b.onclick = go; said.append(' ', b) }
  } catch (e) { console.error(e); said.textContent = 'The video could not be made in this browser.' } finally { S.busy = false; s.now = keep.now; s.room = keep.room; press.W = 0; layout(); bar.style.setProperty('--p', '0%'); $('#make').disabled = false; $('#cancel').hidden = true; if (stage === s) stage.go(shotOf(S.page)) }
} }

// ---- Begin
async function begin() {
  const pct = v => { $('#hold-n').textContent = Math.round(v * 100) + '%' }, turn = () => new Promise(r => setTimeout(r)); $('#retry').hidden = true; $('#hold').classList.remove('gone')
  try {
    layout(); await document.fonts.load('22px "Departure Mono"'); press ||= new Press(cv); press.r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('The picture was lost.') }, { once: true }); layout(); await load(v => pct(v * .7)); await turn(); const list = []; for (const [K, v] of [[Him, .8], [Her, .9], [TableScene, .97]]) { list.push(new K(press)); pct(v); await turn() }
    for (const s of list) s.say = (...a) => sound.say(...a); scenes = list; layout(); game = new Game(list[2], { saved, say: (...a) => sound.say(...a) }); desk = new Desk({ game, stage: list[2], sound: (...a) => sound.say(...a), act: { state: () => ({ tint: S.tint, sound: sound.on }), fresh: () => game.fresh(), dye: id => dye(id), next, sound: () => setSound(!sound.on), full, leave: () => sit('table'), deck: id => cards(id), help: () => desk.window('help'), go } }); game.hold = () => desk.raise(); list[2].onDesk = () => sit('desk'); list[2].paint.grey = S.tint === 'film'; desk.dye(palette(S.tint)); cards(S.deck, true); sound.fetch(); show(find(location.hash.slice(1)), true); layout(); pct(1); requestAnimationFrame(t => { last = t; frame(t); $('#hold').classList.add('gone') })
  } catch (e) { console.error(e); fail(e.message === 'webgl' ? 'This browser has 3D graphics turned off.' : 'Something did not load.') }
}
const fail = s => { stage = null; $('#hold').classList.remove('gone'); $('#hold-text').textContent = s; $('#hold-n').textContent = ''; $('#retry').hidden = false; $('#retry').onclick = () => location.reload() }
// The page may be replaced while you play; the game carries over.
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ game: game?.state(), sound: S.wantSound, tint: S.tint, deck: S.deck, view: S.view })); const boot = d => { saved = d?.game?.v === 1 && d.game.stacks ? d.game : null; if (d?.sound === false) S.wantSound = false; if (d?.tint) dye(d.tint, true); if (d?.deck) cards(d.deck, true); if (d?.view) S.view = d.view; begin() }; hot?.ready ? hot.ready(boot) : boot(hot?.data)
