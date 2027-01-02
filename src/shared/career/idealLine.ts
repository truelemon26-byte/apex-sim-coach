// @ts-nocheck
export /** The ideal line may only be on in practice (and Free Roam, which is a free practice drive: AC session TYPE 1 from the pits). */
var idealLineAllowedFor = session => session === "practice" || session === "freeroam";
export var IDEAL_LINE_PREF_FILE = "apex_ideal_line.ini";
export var IDEAL_LINE_PREF_SECTION = "APEX_IDEAL_LINE";
export var bit$1 = v => v === "0" ? 0 : v === "1" ? 1 : null;
/** Reads KEY=VALUE from [section] (case-insensitive names). Null when the file, section or key is missing. */
export function iniValue(text, section, key) {
  if (!text) return null;
  let inSection = false;
  for (const raw of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith(";") || line.startsWith("#")) continue;
    const sec = /^\[(.+)\]$/.exec(line);
    if (sec) {
      inSection = sec[1].trim().toUpperCase() === section.toUpperCase();
      continue;
    }
    if (!inSection) continue;
    const i = line.indexOf("=");
    if (i > 0 && line.slice(0, i).trim().toUpperCase() === key.toUpperCase()) return line.slice(i + 1).trim();
  }
  return null;
}
/** Sets KEY=VALUE inside [section], keeping every other line, comment and the file's line endings. Adds the key or section if missing. */
export function setIniValue$1(text, section, key, value) {
  const src = text ?? "";
  const nl = src.includes("\r\n") || !src ? "\r\n" : "\n";
  const lines = src === "" ? [] : src.split(/\r?\n/);
  let inSection = false,
    sectionSeen = false,
    insertAt = -1;
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n].trim();
    const sec = /^\[(.+)\]$/.exec(line);
    if (sec) {
      if (inSection && insertAt < 0) insertAt = n;
      inSection = sec[1].trim().toUpperCase() === section.toUpperCase();
      if (inSection) sectionSeen = true;
      continue;
    }
    if (!inSection) continue;
    const i = line.indexOf("=");
    if (i > 0 && line.slice(0, i).trim().toUpperCase() === key.toUpperCase()) {
      lines[n] = `${key}=${value}`;
      return lines.join(nl);
    }
  }
  if (sectionSeen) {
    let at = insertAt < 0 ? lines.length : insertAt;
    while (at > 0 && lines[at - 1].trim() === "") at--;
    lines.splice(at, 0, `${key}=${value}`);
    return lines.join(nl);
  }
  const out = [...lines];
  while (out.length && out[out.length - 1].trim() === "") out.pop();
  if (out.length) out.push("");
  out.push(`[${section}]`, `${key}=${value}`, "");
  return out.join(nl);
}
export function parseIdealLinePref(text) {
  const p = bit$1(iniValue(text, "APEX_IDEAL_LINE", "PRACTICE") ?? void 0);
  if (p == null) return null;
  return {
    practice: p,
    forcedOff: iniValue(text, IDEAL_LINE_PREF_SECTION, "FORCED_OFF") === "1"
  };
}
export var serialiseIdealLinePref = p => ["; Written by Apex Career Sim: the ideal line is practice-only. PRACTICE is your practice ideal-line choice.", `[${IDEAL_LINE_PREF_SECTION}]`, `PRACTICE=${p.practice}`, `FORCED_OFF=${p.forcedOff ? 1 : 0}`, ""].join("\r\n");
/**
* What assists.ini and the saved preference become before a launch.
* Practice / Free Roam: assists.ini IDEAL_LINE = saved practice choice (default 1).
* Anything else: remember the practice choice (unless the current 0 is one Apex forced), then assists.ini IDEAL_LINE = 0.
*/
export function planAssistsIdealLine(session, assistsIni, prefText) {
  const current = bit$1(iniValue(assistsIni, "ASSISTS", "IDEAL_LINE") ?? void 0);
  const saved = parseIdealLinePref(prefText);
  let pref;
  let idealLine;
  if (idealLineAllowedFor(session)) {
    const practice = saved ? saved.practice : 1;
    pref = {
      practice,
      forcedOff: false
    };
    idealLine = practice;
  } else {
    let practice;
    if (saved?.forcedOff) practice = saved.practice;else if (current != null) practice = current;else practice = saved ? saved.practice : 1;
    pref = {
      practice,
      forcedOff: true
    };
    idealLine = 0;
  }
  return {
    assistsIni: setIniValue$1(assistsIni && assistsIni.trim() ? assistsIni : "[ASSISTS]\r\n", "ASSISTS", "IDEAL_LINE", idealLine),
    pref,
    idealLine,
    practicePref: pref.practice
  };
}
/** Keys stamped into apex_damage.ini (cfg\extension) for the ApexDamagePersist CSP app. */
export var IDEAL_LINE_STATE_KEYS = ["APEX_IDEAL_SESSION", "IDEAL_LINE", "PRACTICE_IDEAL_LINE", "SESSION"];
export function stampIdealLineState(stateIni, session, practicePref) {
  let out = stateIni && stateIni.trim() ? stateIni : "[APEX_DAMAGE]\r\nENABLED=0\r\n";
  out = setIniValue$1(out, "APEX_DAMAGE", "APEX_IDEAL_SESSION", 1);
  out = setIniValue$1(out, "APEX_DAMAGE", "IDEAL_LINE", idealLineAllowedFor(session) ? 1 : 0);
  out = setIniValue$1(out, "APEX_DAMAGE", "PRACTICE_IDEAL_LINE", practicePref);
  out = setIniValue$1(out, "APEX_DAMAGE", "SESSION", session);
  return out;
}
/** Removes the stamp so a session started outside Apex is never touched. */
export function unstampIdealLineState(stateIni) {
  if (!stateIni) return stateIni;
  const drop = new Set(IDEAL_LINE_STATE_KEYS);
  let inSection = false;
  const nl = stateIni.includes("\r\n") ? "\r\n" : "\n";
  return stateIni.split(/\r?\n/).filter(raw => {
    const line = raw.trim();
    const sec = /^\[(.+)\]$/.exec(line);
    if (sec) {
      inSection = sec[1].trim().toUpperCase() === "APEX_DAMAGE";
      return true;
    }
    const i = line.indexOf("=");
    return !(inSection && i > 0 && drop.has(line.slice(0, i).trim().toUpperCase()));
  }).join(nl);
}
