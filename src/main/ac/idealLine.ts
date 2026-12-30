// @ts-nocheck
import { IDEAL_LINE_PREF_FILE, planAssistsIdealLine, serialiseIdealLinePref, stampIdealLineState, unstampIdealLineState } from '../../shared/career/idealLine'
import { cspDamageStatePath } from './cspDamageApp'
export var assistsIniPath = docs => path.join(docs, "cfg", "assists.ini");
export var idealLinePrefPath = docs => path.join(docs, "cfg", IDEAL_LINE_PREF_FILE);
export var read = p => fs.promises.readFile(p, "utf8").catch(() => null);
export async function writeAtomic(file, data) {
  await fs.promises.mkdir(path.join(file, ".."), {
    recursive: true
  });
  await fs.promises.writeFile(file + ".apex.tmp", data, "utf8");
  await fs.promises.rename(file + ".apex.tmp", file);
}
export async function prepareIdealLine(docs, session) {
  const assistsFile = assistsIniPath(docs);
  const plan = planAssistsIdealLine(session, await read(assistsFile), await read(idealLinePrefPath(docs)));
  await writeAtomic(idealLinePrefPath(docs), serialiseIdealLinePref(plan.pref));
  if ((await read(assistsFile)) !== plan.assistsIni) await writeAtomic(assistsFile, plan.assistsIni);
  const stateFile = cspDamageStatePath(docs);
  await writeAtomic(stateFile, stampIdealLineState(await read(stateFile), session, plan.practicePref));
  return {
    idealLine: plan.idealLine,
    practicePref: plan.practicePref,
    assistsFile,
    stateFile
  };
}
/** Session over: drop the Apex session stamp from apex_damage.ini. */
export async function clearIdealLineSession(docs) {
  const stateFile = cspDamageStatePath(docs);
  const cur = await read(stateFile);
  if (cur == null || !/APEX_IDEAL_SESSION/i.test(cur)) return false;
  const next = unstampIdealLineState(cur);
  if (next == null || next === cur) return false;
  await writeAtomic(stateFile, next);
  return true;
}
