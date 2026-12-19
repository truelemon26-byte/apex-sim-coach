// v1.5.35: Authenticode signing is wired into electron-builder without any secret in the repo, and the one-time
// Windows trust helper only ever touches the public certificate.
import { readFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '..')
const read = (p: string) => readFileSync(resolve(root, p), 'utf8')

describe('v1.5.35 code signing', () => {
  it('electron-builder signs Windows executables through the osslsigncode hook, SHA-256 only', () => {
    const yml = read('electron-builder.yml')
    expect(yml).toMatch(/signtoolOptions:\s*\n\s+sign: \.\/scripts\/sign-win\.cjs/)
    expect(yml).toMatch(/signingHashAlgorithms: \[sha256\]/)
    expect(yml).toContain('artifactName: Apex-Career-Sim-1.5.42.')
    expect(yml).not.toMatch(/certificatePassword|CSC_LINK|\.pfx|\.p12/)
  })

  it('the sign hook reads the key from APEX_CODESIGN_DIR, timestamps over RFC 3161 and verifies', async () => {
    const src = read('scripts/sign-win.cjs')
    expect(src).toContain('process.env.APEX_CODESIGN_DIR')
    expect(src).toContain("'-h', 'sha256'")
    expect(src).toContain("'-ts', ts")
    expect(src).toContain("'verify'")
    expect(src).not.toMatch(/-----BEGIN|\/home\/box|\.secrets/)
    // @ts-expect-error untyped CommonJS electron-builder hook
    const hook = (await import('../scripts/sign-win.cjs')).default as (c: { path: string }) => Promise<void>
    const prev = process.env.APEX_CODESIGN_DIR
    delete process.env.APEX_CODESIGN_DIR
    try { await expect(hook({ path: '/nonexistent/FIXTURE.exe' })).resolves.toBeUndefined() } finally { if (prev !== undefined) process.env.APEX_CODESIGN_DIR = prev }
  })

  it('secrets can never be committed', () => {
    const gi = read('.gitignore')
    for (const p of ['*.key', '*.pfx', '*.p12']) expect(gi).toContain(p)
  })

  it('the trust helper imports only the public .cer into the user (and, elevated, machine) Root + TrustedPublisher stores', () => {
    const f = 'tools/codesign/Trust-Apex-Career-Sim-Cert.ps1'
    expect(existsSync(resolve(root, f))).toBe(true)
    const ps = read(f)
    for (const s of ['Cert:\\CurrentUser\\Root', 'Cert:\\CurrentUser\\TrustedPublisher', 'Cert:\\LocalMachine\\Root', 'Cert:\\LocalMachine\\TrustedPublisher']) expect(ps).toContain(s)
    expect(ps).toContain('Apex-Career-Sim-CodeSign.cer')
    expect(ps).toContain('Get-AuthenticodeSignature')
    expect(ps).toContain('Apex-Career-Sim-1.5.42.exe')
    expect(ps).toContain('HasPrivateKey')
    expect(ps).toContain('1.3.6.1.5.5.7.3.3')
    expect(ps).not.toMatch(/\.pfx|\.key\b|BEGIN .*PRIVATE/)
    expect(ps).toContain('new self-signed')
  })

  it('ships only the public 1.5.42 certificate, with the Apex Career Sim code-signing subject', () => {
    const cer = resolve(root, 'tools/codesign/Apex-Career-Sim-CodeSign.cer')
    expect(existsSync(cer)).toBe(true)
    const text = execFileSync('openssl', ['x509', '-inform', 'DER', '-in', cer, '-noout', '-subject', '-nameopt', 'RFC2253'], { encoding: 'utf8' })
    expect(text).toContain('CN=Apex Career Sim')
    const full = execFileSync('openssl', ['x509', '-inform', 'DER', '-in', cer, '-noout', '-text'], { encoding: 'utf8' })
    expect(full).toContain('Code Signing')
    expect(full).toContain('Public-Key: (3072 bit)')
    expect(readFileSync(cer).includes(Buffer.from('PRIVATE KEY'))).toBe(false)
  })
})
