// Every seven-card deal, counted. node test/odds.mjs part of parts
import { score, category } from '../js/poker.js'; const [part, of] = process.argv.slice(2).map(Number), n = Array(10).fill(0), h = [0, 0, 0, 0, 0, 0, 0]; let k = 0
for (let a = 0; a < 46; a++) for (let b = a + 1; b < 47; b++) { if (k++ % of !== part) continue; h[0] = a; h[1] = b; for (let c = b + 1; c < 48; c++) { h[2] = c; for (let d = c + 1; d < 49; d++) { h[3] = d; for (let e = d + 1; e < 50; e++) { h[4] = e; for (let f = e + 1; f < 51; f++) { h[5] = f; for (let g = f + 1; g < 52; g++) { h[6] = g; n[category(score(h))]++ } } } } } }
console.log(JSON.stringify(n))
