// v1.5.35: Authenticode signing hook for electron-builder (win.signtoolOptions.sign).
// Signs every Windows executable electron-builder produces (the app .exe, the NSIS uninstaller and the final
// installer) with osslsigncode, SHA-256 only, plus an RFC 3161 timestamp.
//
// The certificate is Liam's self-signed "Apex Career Sim" code-signing certificate. Nothing secret lives in this
// repo: the private key is read from APEX_CODESIGN_DIR at build time (never committed, logged or bundled).
//   APEX_CODESIGN_DIR        folder holding apex-codesign.pem (public) + apex-codesign.key (private, chmod 600)
//   APEX_REQUIRE_SIGN=1      fail the build if the key is missing (release builds)
//   APEX_REQUIRE_TIMESTAMP=1 fail if no timestamp server answers (otherwise sign untimestamped and warn)
const { execFileSync } = require('node:child_process')
const { existsSync, renameSync, rmSync, appendFileSync, mkdirSync } = require('node:fs')
const path = require('node:path')

// HTTPS first: some networks only allow outbound HTTPS. All of these are RFC 3161 servers Windows trusts.
const TIMESTAMP_SERVERS = ['https://timestamp.sectigo.com', 'https://timestamp.digicert.com', 'http://timestamp.digicert.com', 'http://timestamp.sectigo.com', 'http://timestamp.globalsign.com/tsa/r6advanced1']

function log(msg) { process.stdout.write('[sign-win] ' + msg + '\n') }

module.exports = async function sign(configuration) {
  const file = configuration.path
  const dir = process.env.APEX_CODESIGN_DIR
  const cert = dir && path.join(dir, 'apex-codesign.pem')
  const key = dir && path.join(dir, 'apex-codesign.key')
  if (!dir || !existsSync(cert) || !existsSync(key)) {
    if (process.env.APEX_REQUIRE_SIGN === '1') throw new Error('[sign-win] APEX_REQUIRE_SIGN=1 but no signing certificate/key in APEX_CODESIGN_DIR')
    log('no signing key configured, leaving unsigned: ' + path.basename(file))
    return
  }
  const tmp = file + '.signing.tmp'
  let usedTs = null
  for (const ts of TIMESTAMP_SERVERS) {
    rmSync(tmp, { force: true })
    try {
      execFileSync('osslsigncode', ['sign', '-certs', cert, '-key', key, '-h', 'sha256', '-n', 'Apex Career Sim', '-i', 'https://github.com/truelemon26-byte/apex-career-sim', '-ts', ts, '-in', file, '-out', tmp], { stdio: 'pipe', timeout: 600000 })
      usedTs = ts
      break
    } catch { log('timestamp server unavailable, trying the next one: ' + ts) }
  }
  if (!usedTs) {
    if (process.env.APEX_REQUIRE_TIMESTAMP === '1') throw new Error('[sign-win] no RFC 3161 timestamp server answered')
    rmSync(tmp, { force: true })
    execFileSync('osslsigncode', ['sign', '-certs', cert, '-key', key, '-h', 'sha256', '-n', 'Apex Career Sim', '-in', file, '-out', tmp], { stdio: 'pipe', timeout: 600000 })
    log('WARNING: signed WITHOUT a timestamp: ' + path.basename(file))
  }
  renameSync(tmp, file)
  // Verify straight away against the public certificate (exit code 0 = "Succeeded").
  execFileSync('osslsigncode', ['verify', '-CAfile', cert, '-TSA-CAfile', '/etc/ssl/certs/ca-certificates.crt', '-in', file], { stdio: 'pipe', timeout: 600000 })
  log('signed + verified ' + path.basename(file) + (usedTs ? ' (timestamp: ' + usedTs + ')' : ' (no timestamp)'))
  try {
    mkdirSync('release-artifacts', { recursive: true })
    appendFileSync('release-artifacts/signing-log.txt', new Date().toISOString() + '\t' + path.basename(file) + '\t' + (usedTs || 'no-timestamp') + '\n')
  } catch { /* the log is a convenience only */ }
}
