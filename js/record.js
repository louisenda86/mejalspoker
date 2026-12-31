// Makes an MP4 in the browser. Every frame is drawn by itself at full size, so a slow machine takes longer but never drops one.
import { Muxer, StreamTarget } from '../vendor/mp4-muxer.js'
export const SIZES = { 1080: [1920, 1080], 2160: [3840, 2160] }
const RATES = { '1080:30': 16e6, '1080:60': 24e6, '2160:30': 48e6, '2160:60': 72e6 }
export const megabytes = (size, fps, seconds) => Math.round((RATES[size + ':' + fps] + 192e3) * seconds / 8e6)
// H.264 first, because everything plays it.
const codecs = (size, fps) => { const big = size > 1080, fast = fps > 30; return [['avc', 'avc1.6400' + (big ? (fast ? '34' : '33') : fast ? '2a' : '28')], ['hevc', 'hvc1.1.6.L' + (big ? (fast ? 156 : 153) : 123) + '.B0'], ['av1', `av01.0.${big ? (fast ? 13 : 12) : fast ? '09' : '08'}M.08`], ['vp9', `vp09.00.${big ? (fast ? 52 : 51) : fast ? 41 : 40}.08`]] }
const setup = (kind, codec, size, fps) => ({ codec, width: SIZES[size][0], height: SIZES[size][1], bitrate: RATES[size + ':' + fps], framerate: fps, bitrateMode: 'variable', latencyMode: 'quality', ...(kind === 'avc' ? { avc: { format: 'avc' } } : kind === 'hevc' ? { hevc: { format: 'hevc' } } : {}) })
const supported = {}
// What this browser says it can write at a size and frame rate, best first.
export const choices = (size, fps) => supported[size + ':' + fps] ||= (async () => { if (typeof VideoEncoder === 'undefined') return []; const ok = []; for (const [kind, codec] of codecs(size, fps)) try { const config = setup(kind, codec, size, fps); if ((await VideoEncoder.isConfigSupported(config)).supported) ok.push([kind, config]) } catch {} return ok })()
export const voices = (() => { let found; return () => found ||= (async () => { if (typeof AudioEncoder === 'undefined' || typeof OfflineAudioContext === 'undefined') return null; for (const [kind, codec] of [['aac', 'mp4a.40.2'], ['opus', 'opus']]) try { const config = { codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 }; if ((await AudioEncoder.isConfigSupported(config)).supported) return [kind, config] } catch {} return null })() })()

// The colour of every frame is settled before the encoder sees it, so a file looks the same whichever browser made it.
const still = (bytes, w, h, timestamp, duration) => new VideoFrame(bytes, { format: 'I420', codedWidth: w, codedHeight: h, timestamp, duration, colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false } })
// A browser can claim a format and then fail, so each one has to write a blank frame first.
async function proven(list) {
  for (const [kind, config] of list) {
    const { width: w, height: h } = config; let got = false, enc
    try { enc = new VideoEncoder({ output: () => { got = true }, error: () => {} }); enc.configure(config); const f = still(new Uint8Array(w * h * 1.5).fill(128), w, h, 0); enc.encode(f, { keyFrame: true }); f.close(); await Promise.race([enc.flush(), new Promise((_, no) => setTimeout(no, 12000, new Error('slow')))]) } catch {} finally { try { enc.close() } catch {} }
    if (got) return [kind, config]
  }
  throw new Error('codec')
}
async function speak(buffer, [, config]) {
  const chunks = []; let bad; const enc = new AudioEncoder({ output: (chunk, meta) => chunks.push([chunk, meta]), error: e => { bad = e } }); enc.configure(config)
  const L = buffer.getChannelData(0), R = buffer.getChannelData(1), n = 4800; for (let i = 0; i < L.length && !bad; i += n) { const k = Math.min(n, L.length - i), data = new Float32Array(k * 2); data.set(L.subarray(i, i + k)); data.set(R.subarray(i, i + k), k); const a = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: k, numberOfChannels: 2, timestamp: Math.round(i / 48000 * 1e6), data }); enc.encode(a); a.close() }
  await enc.flush(); enc.close(); if (bad) throw bad; return chunks
}
// Gives the page a turn without a timer, because timers crawl in a tab you are not looking at.
const { port1, port2 } = new MessageChannel(), waiting = []; port1.onmessage = () => waiting.shift()?.(); export const breathe = () => new Promise(r => { waiting.push(r); port2.postMessage(0) })

// job: { size, fps, seconds, music(): AudioBuffer or null, begin(w, h), draw(n): I420 bytes, step(done), stopped(): boolean }
export async function make(job) {
  const [w, h] = SIZES[job.size], total = Math.round(job.seconds * job.fps), [kind, config] = await proven(await choices(job.size, job.fps)), voice = job.music ? await voices() : null, heard = voice ? await speak(await job.music(), voice) : []
  if (job.stopped()) return null
  const parts = []; let end = 0, bad = null
  const muxer = new Muxer({ target: new StreamTarget({ chunked: true, chunkSize: 2 ** 24, onData(data, at) { if (at !== end) bad = new Error('order'); end = at + data.byteLength; parts.push(new Blob([data])) } }), fastStart: 'in-memory', firstTimestampBehavior: 'offset', video: { codec: kind, width: w, height: h, frameRate: job.fps }, ...(voice ? { audio: { codec: voice[0], numberOfChannels: 2, sampleRate: 48000 } } : {}) })
  const enc = new VideoEncoder({ output: (chunk, meta) => { try { muxer.addVideoChunk(chunk, meta) } catch (e) { bad = e } }, error: e => { bad = e } }); enc.configure(config)
  try {
    await job.begin(w, h); let a = 0
    for (let n = 0; n < total; n++) {
      if (job.stopped()) return null; if (bad) throw bad
      const f = still(job.draw(n), w, h, Math.round(n / job.fps * 1e6), Math.round(1e6 / job.fps)); enc.encode(f, { keyFrame: n % (job.fps * 2) === 0 }); f.close()
      while (a < heard.length && heard[a][0].timestamp <= n / job.fps * 1e6) muxer.addAudioChunk(...heard[a++])
      job.step((n + 1) / total); await breathe(); while (enc.encodeQueueSize > 3 && !bad) await new Promise(r => { const go = () => { clearTimeout(t); enc.removeEventListener('dequeue', go); r() }, t = setTimeout(go, 250); enc.addEventListener('dequeue', go) })
    }
    await enc.flush(); if (bad) throw bad; while (a < heard.length) muxer.addAudioChunk(...heard[a++]); muxer.finalize(); if (bad) throw bad
    return { blob: new Blob(parts, { type: 'video/mp4' }), kind, voice: voice?.[0] ?? null }
  } finally { try { enc.close() } catch {} }
}

// claude.ai hands files over through its own dialog. Anywhere else this is an ordinary download.
export const canSave = async () => window.claude?.use ? !!await claude.use('downloads') : true
export async function save(blob, filename) {
  if (window.claude?.use) { const d = await claude.use('downloads'); if (!d) throw { code: 'unavailable' }; return d.save({ filename, data: blob }) }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
