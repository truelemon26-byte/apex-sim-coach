// @ts-nocheck
import { parseCustomKit } from '../shared/career/customKit'
export var MODEL_EXT = /* @__PURE__ */new Set([".glb", ".gltf", ".fbx", ".obj"]);
export var SAFE_NAME = /^[a-z0-9][a-z0-9._-]{0,120}$/i;
export function catalogFile(wardrobeDir) {
  return path.join(wardrobeDir, "catalog.json");
}
export function importRoot(wardrobeDir) {
  return path.join(wardrobeDir, "imports");
}
export function sevenZip() {
  return _7zip_bin.path7za.replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`);
}
export function run(cmd, args) {
  return new Promise((resolvePromise, reject) => {
    const child = child_process.spawn(cmd, args, {
      windowsHide: true
    });
    let err = "";
    child.stderr.on("data", d => {
      err += String(d);
    });
    child.on("error", reject);
    child.on("close", code => code === 0 ? resolvePromise() : reject(new Error(err.slice(-400) || `extract failed (${code})`)));
  });
}
export async function walk(dir) {
  const out = [];
  const entries = await fs.promises.readdir(dir, {
    withFileTypes: true
  }).catch(() => []);
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));else out.push(p);
  }
  return out;
}
export function mapUrls(files, root, id, modelFile) {
  const dir = modelFile.replace(/\\/g, "/").split("/").slice(0, -1).join("/");
  const stem = path.basename(modelFile, path.extname(modelFile)).toLowerCase();
  const pick = test => {
    const hit = files.find(f => {
      const rel = path.relative(root, f).replace(/\\/g, "/");
      const name = path.basename(f).toLowerCase();
      return rel.startsWith(dir) && /\.(png|jpg|jpeg|webp)$/i.test(name) && test(name);
    });
    return hit ? `apexwardrobe://m/import/${id}/${path.relative(root, hit).replace(/\\/g, "/")}` : void 0;
  };
  return {
    base: pick(n => n.startsWith(stem) && !/normal|rough|metal|ao|opacity/.test(n)),
    normal: pick(n => n.includes("normal")),
    roughness: pick(n => n.includes("rough")),
    metallic: pick(n => n.includes("metal"))
  };
}
export async function readCatalog(wardrobeDir) {
  try {
    return parseCustomKit(JSON.parse(await fs.promises.readFile(catalogFile(wardrobeDir), "utf8")));
  } catch {
    return parseCustomKit(null);
  }
}
export async function writeCatalog(wardrobeDir, catalog) {
  await fs.promises.mkdir(wardrobeDir, {
    recursive: true
  });
  await fs.promises.writeFile(catalogFile(wardrobeDir), JSON.stringify(catalog, null, 2));
}
export async function listSavedModels(wardrobeDir) {
  const dir = wardrobeDir;
  try {
    return (await fs.promises.readdir(dir)).filter(n => /^(suit|gloves|boots|helmet|driver)_[a-z0-9][a-z0-9_-]{0,60}\.glb$/i.test(n)).map(name => ({
      name,
      url: "apexwardrobe://m/" + name
    }));
  } catch {
    return [];
  }
}
export function resolveWardrobeUrl(wardrobeDir, urlPath) {
  const clean = decodeURIComponent(urlPath).replace(/^\/+/, "");
  if (/^(suit|gloves|boots|helmet|driver)_[a-z0-9][a-z0-9_-]{0,60}\.glb$/i.test(clean)) {
    const file = path.join(wardrobeDir, clean);
    return fs.existsSync(file) ? file : null;
  }
  const m = /^import\/([a-z0-9-]{8,40})\/(.+)$/i.exec(clean);
  if (!m) return null;
  const root = path.resolve(importRoot(wardrobeDir), m[1]);
  const file = path.resolve(root, m[2]);
  if (!file.startsWith(root + path.sep) && file !== root) return null;
  return fs.existsSync(file) ? file : null;
}
export async function importWardrobeSource(wardrobeDir, sourcePath) {
  if (!sourcePath || !fs.existsSync(sourcePath)) return {
    ok: false,
    error: "That file is not on disk."
  };
  const id = crypto.randomUUID().slice(0, 12);
  const dest = path.join(importRoot(wardrobeDir), id);
  await fs.promises.mkdir(dest, {
    recursive: true
  });
  const ext = path.extname(sourcePath).toLowerCase();
  try {
    if (ext === ".zip" || ext === ".7z") await run(sevenZip(), ["x", "-y", `-o${dest}`, sourcePath]);else if (MODEL_EXT.has(ext) || [".png", ".jpg", ".jpeg", ".webp"].includes(ext)) await fs.promises.copyFile(sourcePath, path.join(dest, path.basename(sourcePath)));else return {
      ok: false,
      error: "Drop a Meshy zip, or a GLB, FBX, GLTF or OBJ model."
    };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Could not unpack that file."
    };
  }
  const files = await walk(dest);
  const models = files.filter(f => MODEL_EXT.has(path.extname(f).toLowerCase())).map(file => {
    const rel = path.relative(dest, file).replace(/\\/g, "/");
    const folder = rel.split("/").slice(0, -1).join("/");
    return {
      id: `${id}:${rel}`,
      name: path.basename(file),
      file: rel,
      url: `apexwardrobe://m/import/${id}/${rel}`,
      folderUrl: `apexwardrobe://m/import/${id}/${folder ? folder + "/" : ""}`,
      maps: mapUrls(files, dest, id, rel)
    };
  });
  if (!models.length) return {
    ok: false,
    error: "No 3D model was found in that drop. Meshy zips should contain an FBX or GLB."
  };
  return {
    ok: true,
    id,
    models
  };
}
export async function saveWardrobePiece(wardrobeDir, name, bytes, catalog) {
  if (!SAFE_NAME.test(name) || !name.toLowerCase().endsWith(".glb")) throw new Error("Bad wardrobe file name.");
  await fs.promises.mkdir(wardrobeDir, {
    recursive: true
  });
  await fs.promises.writeFile(path.join(wardrobeDir, name), Buffer.from(bytes));
  await writeCatalog(wardrobeDir, catalog);
  return {
    name,
    url: "apexwardrobe://m/" + name
  };
}
export async function listLibraryZips(folder) {
  if (!fs.existsSync(folder)) return [];
  const out = [];
  const entries = await fs.promises.readdir(folder, {
    withFileTypes: true
  }).catch(() => []);
  for (const e of entries) {
    const p = path.join(folder, e.name);
    if (e.isDirectory()) out.push(...(await listLibraryZips(p)));else if (/\.(zip|glb|fbx|gltf|obj)$/i.test(e.name)) out.push({
      name: e.name,
      path: p,
      kind: path.basename(folder)
    });
  }
  return out.slice(0, 400);
}
