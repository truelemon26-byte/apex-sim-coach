// @ts-nocheck
export /** Deterministic 8-part hyphenated ASCII key used by Assetto Corsa data.acd archives. */
function deriveAcdKey(folderName) {
  const c = [...folderName.toLowerCase()].map(ch => ch.charCodeAt(0));
  const n = c.length;
  let k1 = 0;
  for (let i = 0; i < n; i++) k1 = k1 + c[i] | 0;
  let k2 = 0;
  for (let i = 0; i < n - 1; i += 2) k2 = Math.imul(k2, c[i]) - c[i + 1] | 0;
  let k3 = 0;
  for (let i = 1; i < n - 3; i += 3) {
    k3 = Math.imul(k3, c[i]) / (c[i + 1] + 27) | 0;
    k3 = -27 - c[i - 1] + k3 | 0;
  }
  let k4 = 5763;
  for (let i = 1; i < n; i++) k4 = k4 - c[i] | 0;
  let k5 = 66;
  for (let i = 1; i < n - 4; i += 4) k5 = Math.imul(Math.imul(c[i] + 15, k5), c[i - 1] + 15) + 22 | 0;
  let k6 = 101;
  for (let i = 0; i < n - 2; i += 2) k6 = k6 - c[i] | 0;
  let k7 = 171;
  for (let i = 0; i < n - 2; i += 2) k7 = k7 % c[i] | 0;
  let k8 = 171;
  for (let i = 0; i < n - 1; i++) k8 = (k8 / c[i] | 0) + c[i + 1] | 0;
  return Buffer.from([k1, k2, k3, k4, k5, k6, k7, k8].map(v => v & 255).join("-"), "ascii");
}
/**
* Decode the entries of a data.acd whose lower-cased name passes 'want' (all entries when omitted), in one pass.
* Entries that aren't wanted are skipped without decoding. Returns lower-cased name → text.
*/
export function extractManyFromAcd(buf, folderName, want) {
  const out = /* @__PURE__ */new Map();
  if (!buf || buf.length < 12) return out;
  const key = deriveAcdKey(folderName);
  let pos = buf.readInt32LE(0) === -1111 ? 8 : 0;
  while (pos + 4 <= buf.length) {
    const nameLen = buf.readInt32LE(pos);
    pos += 4;
    if (nameLen <= 0 || nameLen > 256 || pos + nameLen + 4 > buf.length) break;
    const name = buf.subarray(pos, pos + nameLen).toString("utf8").toLowerCase();
    pos += nameLen;
    const dataLen = buf.readInt32LE(pos);
    pos += 4;
    if (dataLen < 0 || pos + dataLen * 4 > buf.length) break;
    if (!want || want(name)) {
      const dec = Buffer.alloc(dataLen);
      for (let i = 0; i < dataLen; i++) dec[i] = buf.readInt32LE(pos + i * 4) - key[i % key.length] & 255;
      if (!out.has(name)) out.set(name, dec.toString("utf8"));
    }
    pos += dataLen * 4;
  }
  return out;
}
/** Extract a single named text file (case-insensitive) from an AC data.acd archive. */
export function extractFromAcd(buf, folderName, targetFile) {
  if (!buf || buf.length < 12) return null;
  const want = targetFile.toLowerCase();
  return extractManyFromAcd(buf, folderName, n => n === want).get(want) ?? null;
}
