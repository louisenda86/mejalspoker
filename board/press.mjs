// Shared by the tools here: a browser page that draws cards.
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; const { chromium } = createRequire(import.meta.url)('playwright')
export const here = fileURLToPath(new URL('.', import.meta.url)), { DECKS, card } = await import('./art/decks.js'), { DEFS } = await import('./art/draw.js')
export const css = readFileSync(here + 'fonts/fonts.css', 'utf8').replace(/url\((.*?)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(here + 'fonts/' + f).toString('base64')})`), defs = `<svg width="0" height="0" style="position:absolute;margin:0">${DEFS}</svg>`
export const find = id => { const d = DECKS.find(d => d.id === id); if (!d) throw Error('no deck called ' + id + '. Decks: ' + DECKS.map(d => d.id).join(' ')); return d }
export { chromium }
