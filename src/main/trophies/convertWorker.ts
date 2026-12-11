// Utility-process entry: builds one full-detail GLB (FBX + PNG maps) away from the app's main process, so the window stays
// responsive and the big FBX parse has its own heap. One model per process; killed on Cancel.
import { convertFbxToGlb, type ConvertInput } from './fbxToGlb'

const port = (process as unknown as { parentPort: { on: (e: string, f: (m: { data: { input: ConvertInput } }) => void) => void; postMessage: (m: unknown) => void } }).parentPort
port.on('message', async (e) => {
  try {
    const r = await convertFbxToGlb(e.data.input, (m) => port.postMessage({ type: 'step', message: m }))
    port.postMessage({ type: 'done', result: r })
  } catch (err) { port.postMessage({ type: 'error', message: (err as Error)?.message ?? String(err) }) }
})
