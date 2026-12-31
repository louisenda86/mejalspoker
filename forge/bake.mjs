// node forge/bake.mjs [cast|guests] - sculpts one pack of meshes on every core and writes models/<pack>.txt and .json
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { writeFileSync, mkdirSync } from 'node:fs'
import { cpus } from 'node:os'
import { gzipSync } from 'node:zlib'
import { pack } from './sdf.mjs'
const name = isMainThread ? process.argv[2] || 'cast' : workerData, { jobs } = await import(`./${name}.mjs`)
if (isMainThread) {
  const n = Math.min(4, cpus().length), out = []; let next = 0, live = n
  for (let i = 0; i < n; i++) { const w = new Worker(new URL(import.meta.url), { workerData: name }); const feed = () => next < jobs.length ? w.postMessage(next++) : w.terminate().then(() => { if (!--live) end() }); w.on('message', m => { out[m.i] = m.mesh; feed() }); w.on('error', e => { console.error(e); process.exit(1) }); feed() }
  // The meshes travel as gzip in base64 text, because some hosts hand a .bin over as a download.
  const end = () => { const { head, bin } = pack(out), text = gzipSync(bin, { level: 9 }).toString('base64'); head.at(-1).text = text.length; mkdirSync('models', { recursive: true }); writeFileSync(`models/${name}.json`, '[\n' + head.map(h => JSON.stringify(h)).join(',\n') + '\n]'); writeFileSync(`models/${name}.txt`, text); console.log((text.length / 1e6).toFixed(2), 'MB') }
} else parentPort.on('message', i => parentPort.postMessage({ i, mesh: jobs[i]() }))
