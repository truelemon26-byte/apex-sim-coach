// @ts-nocheck
import { alloyEligibility } from '../../shared/career/alloyEligibility'
export function field(text, key) {
  const m = text.match(new RegExp("\"" + key + "\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.)*)\""));
  return m ? m[1] : "";
}
export function parseUiCarText(text) {
  const tagsMatch = text.match(/"tags"\s*:\s*\[([^\]]*)\]/);
  const tags = tagsMatch ? [...tagsMatch[1].matchAll(/"([^"]*)"/g)].map(m => m[1]) : [];
  return {
    name: field(text, "name"),
    carClass: field(text, "class"),
    tags,
    parent: field(text, "parent")
  };
}
export async function readUi(carRoot) {
  try {
    return parseUiCarText((await fs.promises.readFile(path.join(carRoot, "ui", "ui_car.json"))).toString("latin1"));
  } catch {
    return null;
  }
}
export async function alloyCarInfoForFolder(carRoot) {
  const folder = path.basename(carRoot);
  const ui = await readUi(carRoot);
  let parentUi = null;
  if (ui?.parent && !ui.carClass && !ui.tags.length) parentUi = await readUi(path.join(carRoot, "..", ui.parent));
  const use = parentUi ?? ui;
  return {
    folder,
    name: ui?.name || folder,
    uiName: ui?.name || parentUi?.name || "",
    uiClass: use?.carClass || "",
    uiTags: use?.tags || []
  };
}
export async function alloyEligibilityForFolder(carRoot) {
  return alloyEligibility(await alloyCarInfoForFolder(carRoot));
}
export async function carAllowsAlloyCustomisation(carRoot) {
  try {
    return (await alloyEligibilityForFolder(carRoot)).allowed;
  } catch {
    return true;
  }
}
