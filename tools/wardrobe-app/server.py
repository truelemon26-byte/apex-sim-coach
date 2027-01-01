"""Apex Wardrobe. Local UI for fitting clothing to the driver.

Drop a model, review the fit, approve to save and push, or reject to refit.
"""
import json
import shutil
import subprocess
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
APP = Path(__file__).resolve().parent
UI = (APP / "index.html").read_bytes()
DROP = Path.home() / "Desktop" / "apex-wardrobe-drop"
WORK = DROP / "_work"
PREVIEW = WORK / "preview.png"
FITTED = DROP / "fitted"
DRIVER = ROOT / "src" / "renderer" / "src" / "assets" / "drivers3d" / "driver_158.glb"
ANALYSE = ROOT / "scripts" / "driver-analyse.py"
DRIVERS = ROOT / "src" / "renderer" / "src" / "assets" / "drivers3d"
BLENDER = Path(r"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe")
if not BLENDER.exists():
    BLENDER = Path("/usr/bin/blender")
SCRIPT = ROOT / "scripts" / "wardrobe-fit-one.py"
REPO_ASSETS = ROOT / "src" / "renderer" / "src" / "assets" / "attire3d-fitted"

state = {"file": None, "slot": None, "gap": 3.0, "attempt": 0, "out": None}


def analyse(path):
    cmd = [str(BLENDER), "--background", "--python", str(ANALYSE), "--", "--file", str(path)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    report = {}
    for line in (r.stdout or "").splitlines():
        if line.startswith("REPORT:"):
            report = json.loads(line[7:])
    return r, report

def blender(*args, background=True):
    cmd = [str(BLENDER)]
    if background:
        cmd.append("--background")
    cmd += ["--python", str(SCRIPT), "--", *args]
    return subprocess.run(cmd, capture_output=True, text=True)

def fit(slot, src, gap, tint=""):
    WORK.mkdir(parents=True, exist_ok=True)
    FITTED.mkdir(parents=True, exist_ok=True)
    state.update(slot=slot, file=str(src), gap=gap, attempt=state.get("attempt", 0) + 1)
    args = ["--slot", slot, "--file", str(src), "--driver", str(DRIVER), "--out", str(FITTED), "--gap", f"{gap/1000:.4f}", "--preview", str(PREVIEW)]
    if tint:
        args += ["--tint", tint]
    r = blender(*args)
    report = {}
    for line in (r.stdout or "").splitlines():
        if line.startswith("REPORT:"):
            report = json.loads(line[7:])
    state["out"] = report.get("out")
    state["report"] = report
    return r, report

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def send(self, code, body, ctype="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/":
            return self.send(200, UI, "text/html")
        if path == "/preview" and PREVIEW.exists():
            return self.send(200, PREVIEW.read_bytes(), "image/png")
        if path == "/model/driver" and DRIVER.exists():
            return self.send(200, DRIVER.read_bytes(), "model/gltf-binary")
        if path == "/model/fitted":
            out = Path(state.get("out") or "")
            if out.exists():
                return self.send(200, out.read_bytes(), "model/gltf-binary")
        return self.send(404, {"ok": False})

    def do_POST(self):
        path = urlparse(self.path).path
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length) if length else b""
        if path == "/fit":
            return self.handle_fit(raw)
        if path == "/intake":
            return self.intake(raw)
        if path == "/slot":
            state["slot"] = (json.loads(raw or b"{}").get("slot") or "suit"); return self.send(200, {"ok": True})
        if path == "/ship":
            return self.ship(raw)
        if path == "/driver":
            return self.handle_driver(raw)
        try:
            body = json.loads(raw or b"{}")
        except json.JSONDecodeError:
            body = {}
        if path == "/reject":
            gap = min(state["gap"] + 1.5, 12)
            r, report = fit(state["slot"], Path(state["file"]), gap, body.get("tint", ""))
            return self.send(200, {**report, "ok": r.returncode == 0 and report.get("ok"), "error": (r.stderr or "")[-500:]})
        if path == "/approve":
            return self.approve()
        if path == "/send":
            return self.send_to_wardrobe()
        if path == "/open":
            blender("--slot", state["slot"], "--file", state["file"], "--driver", str(DRIVER), "--out", str(FITTED), "--gap", f"{state['gap']/1000:.4f}", background=False)
            return self.send(200, {"ok": True})
        return self.send(404, {"ok": False})


    def handle_driver(self, raw):
        boundary = self.headers.get("Content-Type", "").split("boundary=")[-1].encode()
        filename, blob = "driver.glb", b""
        for part in raw.split(b"--" + boundary):
            if b'name="file"' in part and b"\r\n\r\n" in part:
                disp = part.split(b"\r\n\r\n", 1)[0].decode("latin1", "replace")
                for bit in disp.split(";"):
                    if "filename=" in bit:
                        filename = bit.split("=", 1)[1].strip().strip('"')
                blob = part.split(b"\r\n\r\n", 1)[1].rsplit(b"\r\n", 1)[0]
        DRIVERS.mkdir(parents=True, exist_ok=True)
        dest = DRIVERS / Path(filename).name
        dest.write_bytes(blob)
        r, report = analyse(dest)
        if report.get("ok"):
            global DRIVER
            DRIVER = dest
        return self.send(200, {**report, "ok": bool(report.get("ok")), "path": str(dest), "error": (r.stderr or "")[-400:]})

    def handle_fit(self, raw):
        # Minimal multipart: pull the slot field and the file bytes.
        head = raw.split(b"\r\n\r\n", 1)[0].decode("latin1", "replace")
        slot = "suit"
        for line in head.split("\r\n"):
            if 'name="slot"' in line:
                pass
        # The browser sends multipart; extract slot and file with a small parser.
        boundary = self.headers.get("Content-Type", "").split("boundary=")[-1].encode()
        slot, filename, blob = "suit", "item.glb", b""
        for part in raw.split(b"--" + boundary):
            if b'name="slot"' in part and b"\r\n\r\n" in part:
                slot = part.split(b"\r\n\r\n", 1)[1].strip().strip(b"\r\n-").decode()
            if b'name="file"' in part and b"\r\n\r\n" in part:
                disp = part.split(b"\r\n\r\n", 1)[0].decode("latin1", "replace")
                filename = "item.glb"
                for bit in disp.split(";"):
                    if "filename=" in bit:
                        filename = bit.split("=", 1)[1].strip().strip('"')
                blob = part.split(b"\r\n\r\n", 1)[1].rsplit(b"\r\n", 1)[0]
        WORK.mkdir(parents=True, exist_ok=True)
        src = WORK / Path(filename).name
        src.write_bytes(blob)
        state["attempt"] = 0
        tint = ""
        for part in raw.split(b"--" + boundary):
            if b'name="tint"' in part and b"\r\n\r\n" in part:
                tint = part.split(b"\r\n\r\n", 1)[1].strip().strip(b"\r\n-").decode()
        r, report = fit(slot, src, 3.0, tint)
        return self.send(200, {**report, "ok": r.returncode == 0 and report.get("ok"), "error": (r.stderr or "")[-500:]})



    def intake(self, raw):
        """Accept a Meshy zip or a GLB. Zip is unpacked and the GLB is kept."""
        import zipfile, io
        WORK.mkdir(parents=True, exist_ok=True)
        name = "piece.glb"
        blob = raw
        ctype = self.headers.get("Content-Type", "")
        if "multipart" in ctype:
            boundary = ctype.split("boundary=")[-1].encode()
            for part in raw.split(b"--" + boundary):
                if b"filename=" not in part:
                    continue
                head, _, body = part.partition(b"\r\n\r\n")
                fn = head.split(b"filename=")[-1].split(b"\r\n")[0].strip(b'"').decode(errors="ignore")
                name, blob = fn or name, body.rstrip(b"\r\n-")
                break
        dest = WORK / "piece.glb"
        if name.lower().endswith(".zip") or blob[:2] == b"PK":
            z = zipfile.ZipFile(io.BytesIO(blob))
            glbs = [n for n in z.namelist() if n.lower().endswith(".glb")]
            if not glbs:
                return self.send(200, {"ok": False, "error": "no GLB in that zip"})
            glbs.sort(key=lambda n: z.getinfo(n).file_size, reverse=True)
            dest.write_bytes(z.read(glbs[0]))
            name = Path(glbs[0]).name
        else:
            dest.write_bytes(blob)
        state["file"] = str(dest)
        state["out"] = str(dest)
        return self.send(200, {"ok": True, "name": name, "url": "/model/piece"})

    def ship(self, raw):
        """Save the bound piece and send it to the Apex wardrobe."""
        import os
        if not raw:
            return self.send(200, {"ok": False, "error": "empty"})
        slot = state.get("slot") or "suit"
        name = f"{slot}_{Path(state.get('file') or 'piece').stem}.glb"
        name = "".join(c if c.isalnum() or c in "-_." else "-" for c in name)
        out = WORK / name
        out.write_bytes(raw)
        state["out"] = str(out)
        written = [str(out)]
        REPO_ASSETS.mkdir(parents=True, exist_ok=True)
        (REPO_ASSETS / name).write_bytes(raw)
        written.append(str(REPO_ASSETS / name))
        appdata = os.environ.get("APPDATA", "")
        for folder in ("apex-sim-coach", "Apex Sim Coach"):
            if not appdata:
                break
            ward = Path(appdata) / folder / "wardrobe"
            ward.mkdir(parents=True, exist_ok=True)
            (ward / name).write_bytes(raw)
            written.append(str(ward / name))
        return self.send(200, {"ok": True, "file": name, "written": written})

    def send_to_wardrobe(self):
        """Copy the approved piece into Apex Sim Coach's Driver and kit wardrobe."""
        import os
        src = Path(state.get("out") or state.get("file") or "")
        if not src.exists():
            return self.send(200, {"ok": False, "error": "nothing fitted yet"})
        name = src.name
        if not name.lower().endswith('.glb'):
            name += '.glb'
        data = normalize_bones(src.read_bytes())
        written = []
        # 1. source of truth in the repo, so the next installer ships it
        REPO_ASSETS.mkdir(parents=True, exist_ok=True)
        dest = REPO_ASSETS / name
        dest.write_bytes(data)
        written.append(str(dest))
        # 2. the running app's user wardrobe (overrides the bundled piece)
        appdata = os.environ.get('APPDATA', '')
        for folder in ('apex-sim-coach', 'Apex Sim Coach'):
            if not appdata:
                break
            ward = Path(appdata) / folder / 'wardrobe'
            ward.mkdir(parents=True, exist_ok=True)
            (ward / name).write_bytes(data)
            written.append(str(ward / name))
        return self.send(200, {"ok": True, "file": name, "written": written,
                               "note": "In Driver and kit, wear the matching suit, gloves or boots. Restart Apex Sim Coach if it was already open."})

    def approve(self):
        out = Path(state["out"] or "")
        if not out.exists():
            return self.send(200, {"ok": False, "error": "nothing to approve"})
        REPO_ASSETS.mkdir(parents=True, exist_ok=True)
        dest = REPO_ASSETS / out.name
        shutil.copy2(out, dest)
        local = FITTED / out.name
        if local.resolve() != out.resolve():
            shutil.copy2(out, local)
        subprocess.run(["git", "-C", str(ROOT), "add", str(dest.relative_to(ROOT))], check=False)
        c = subprocess.run(["git", "-C", str(ROOT), "commit", "-m", f"wardrobe: approve {out.name}"], capture_output=True, text=True)
        p = subprocess.run(["git", "-C", str(ROOT), "push"], capture_output=True, text=True)
        ok = c.returncode == 0 and p.returncode == 0
        return self.send(200, {"ok": ok, "saved": str(dest), "error": (c.stderr or p.stderr or "")[-400:]})

def normalize_bones(blob: bytes) -> bytes:
    """Strip the _1 suffix Meshy adds (mixamorigHips_1 -> mixamorig:Hips) so the piece binds."""
    if len(blob) < 20 or blob[:4] != b'glTF':
        return blob
    import json as _json, struct
    jlen = struct.unpack_from('<I', blob, 12)[0]
    j = _json.loads(blob[20:20 + jlen])
    changed = False
    for node in j.get('nodes', []):
        n = node.get('name', '')
        if n.endswith('_1') and 'mixamo' in n.lower():
            node['name'] = n[:-2].replace('mixamorig', 'mixamorig:')
            if not node['name'].startswith('mixamorig:'):
                node['name'] = 'mixamorig:' + node['name'].split('mixamorig')[-1].lstrip(':_')
            changed = True
    if not changed:
        return blob
    raw = _json.dumps(j, separators=(',', ':')).encode()
    raw += b' ' * ((4 - len(raw) % 4) % 4)
    bin_chunk = blob[20 + jlen:]
    out = bytearray(b'glTF')
    total = 12 + 8 + len(raw) + len(bin_chunk)
    out += struct.pack('<II', 2, total)
    out += struct.pack('<I', len(raw)) + b'JSON' + raw
    out += bin_chunk
    return bytes(out)

def main():
    for slot in ["suit", "gloves-left", "gloves-right", "boots-left", "boots-right", "helmet", "fitted"]:
        (DROP / slot).mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 8765), Handler)
    webbrowser.open("http://127.0.0.1:8765")
    print("Apex Wardrobe at http://127.0.0.1:8765")
    server.serve_forever()

if __name__ == "__main__":
    main()
