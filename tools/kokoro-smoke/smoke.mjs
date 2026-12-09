// Smoke test: load Kokoro q8 via kokoro-js and synthesise one line per British voice.
import { env } from '@huggingface/transformers'
import { KokoroTTS } from 'kokoro-js'
import { writeFileSync, mkdirSync } from 'fs'
const cache = process.argv[2] || '/tmp/kokoro-cache'
env.cacheDir = cache
mkdirSync('/tmp/kokoro-out', { recursive: true })
const t0 = Date.now()
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' })
console.log('load ms', Date.now() - t0)
for (const v of ['bf_emma', 'bf_isabella', 'bm_george', 'bm_lewis']) {
  const t = Date.now()
  const a = await tts.generate("Right, nice one. You've braked about ten metres early into Paddock Hill — try the hundred board next lap.", { voice: v, speed: 1.2 })
  a.save(`/tmp/kokoro-out/${v}.wav`)
  console.log(v, 'ms', Date.now() - t, 'samples', a.audio.length, 'rate', a.sampling_rate)
}
