// Apex Career Sim 1.0.56 dealership patch updater.
// Patches resources\app.asar of an installed 1.0.56 with the embedded renderer files.
package main

import (
	"bufio"
	"bytes"
	"crypto/sha256"
	"embed"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

//go:embed patch
var patchFS embed.FS

const (
	wantVersion = "1.0.56"
	exeName     = "Apex Career Sim.exe"
	uninstallID = "6c6e9b75-8eb4-54b3-8e56-b1cc1a379f04" // uuid v5 of com.liamgate.apexsimcoach (electron-builder)
	blockSize   = 4 * 1024 * 1024
)

type manifest struct {
	Version string   `json:"version"`
	Base    string   `json:"base"`
	Replace []string `json:"replace"`
	Delete  []string `json:"delete"`
}

var (
	flagDir     = flag.String("dir", "", "install folder (the folder containing "+exeName+"); skips auto-detection")
	flagRestore = flag.Bool("restore", false, "restore the app.asar saved by the last patch")
	flagYes     = flag.Bool("yes", false, "do not wait for Enter at the end")
	stdin       = bufio.NewReader(os.Stdin)
)

func main() {
	flag.Parse()
	code := 0
	if err := run(); err != nil {
		fmt.Println()
		fmt.Println("NOT CHANGED / ERROR:", err)
		code = 1
	}
	if !*flagYes {
		fmt.Println()
		fmt.Print("Press Enter to close...")
		stdin.ReadString('\n')
	}
	os.Exit(code)
}

func run() error {
	fmt.Println("Apex Career Sim 1.0.56 - realism & storyline patch updater (2027-01-01)")
	fmt.Println("------------------------------------------------")
	m, files, err := loadPatch()
	if err != nil {
		return err
	}
	dir, err := findInstall(*flagDir)
	if err != nil {
		return err
	}
	fmt.Println("Installed app:", dir)
	asarPath := filepath.Join(dir, "resources", "app.asar")
	if _, err := os.Stat(asarPath); err != nil {
		return fmt.Errorf("resources\\app.asar not found in %s", dir)
	}
	if *flagRestore {
		return restore(dir, asarPath)
	}
	return patch(dir, asarPath, m, files)
}

func loadPatch() (*manifest, map[string][]byte, error) {
	b, err := patchFS.ReadFile("patch/manifest.json")
	if err != nil {
		return nil, nil, err
	}
	var m manifest
	if err := json.Unmarshal(b, &m); err != nil {
		return nil, nil, err
	}
	files := map[string][]byte{}
	for _, p := range m.Replace {
		data, err := patchFS.ReadFile("patch/files/" + p)
		if err != nil {
			return nil, nil, fmt.Errorf("embedded patch file missing: %s", p)
		}
		files[p] = data
	}
	return &m, files, nil
}

// ---------- finding the install ----------

func regInstallLocation(hive string) string {
	key := hive + `\Software\Microsoft\Windows\CurrentVersion\Uninstall\` + uninstallID
	out, err := exec.Command("reg", "query", key, "/v", "InstallLocation").Output()
	if err != nil {
		return ""
	}
	for _, line := range strings.Split(string(out), "\n") {
		if i := strings.Index(line, "REG_SZ"); i >= 0 && strings.Contains(line, "InstallLocation") {
			return strings.Trim(strings.TrimSpace(line[i+len("REG_SZ"):]), "\"")
		}
	}
	return ""
}

func isInstall(dir string) bool {
	if dir == "" {
		return false
	}
	_, e1 := os.Stat(filepath.Join(dir, exeName))
	_, e2 := os.Stat(filepath.Join(dir, "resources", "app.asar"))
	return e1 == nil && e2 == nil
}

func findInstall(override string) (string, error) {
	if override != "" {
		if isInstall(override) {
			return override, nil
		}
		return "", fmt.Errorf("%s is not an Apex Career Sim install folder", override)
	}
	var cands []string
	if la := os.Getenv("LOCALAPPDATA"); la != "" {
		cands = append(cands,
			filepath.Join(la, "Programs", "Apex Sim Coach", "Apex Career Sim"),
			filepath.Join(la, "Programs", "Apex Career Sim"),
		)
	}
	cands = append(cands, regInstallLocation("HKCU"), regInstallLocation("HKLM"))
	for _, pf := range []string{os.Getenv("ProgramFiles"), os.Getenv("ProgramFiles(x86)")} {
		if pf != "" {
			cands = append(cands,
				filepath.Join(pf, "Apex Sim Coach", "Apex Career Sim"),
				filepath.Join(pf, "Apex Career Sim"),
			)
		}
	}
	for _, c := range cands {
		if isInstall(c) {
			return c, nil
		}
	}
	fmt.Println("Could not find Apex Career Sim automatically. Checked:")
	for _, c := range cands {
		if c != "" {
			fmt.Println("  ", c)
		}
	}
	fmt.Print("Type the folder where Apex Career Sim is installed (or press Enter to cancel): ")
	line, _ := stdin.ReadString('\n')
	line = strings.Trim(strings.TrimSpace(line), "\"")
	if isInstall(line) {
		return line, nil
	}
	return "", errors.New("Apex Career Sim installation not found. Nothing was changed")
}

func appRunning() bool {
	out, err := exec.Command("tasklist", "/FI", "IMAGENAME eq "+exeName, "/FO", "CSV", "/NH").Output()
	if err != nil {
		return false
	}
	return strings.Contains(strings.ToLower(string(out)), strings.ToLower(exeName))
}

// ---------- asar format ----------

type archive struct {
	header     map[string]any
	headerSize uint32
	dataStart  int64
}

func readHeader(path string) (*archive, error) {
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	var pre [16]byte
	if _, err := io.ReadFull(f, pre[:]); err != nil {
		return nil, fmt.Errorf("cannot read asar header: %v", err)
	}
	if binary.LittleEndian.Uint32(pre[0:]) != 4 {
		return nil, errors.New("not an asar archive (bad size pickle)")
	}
	hs := binary.LittleEndian.Uint32(pre[4:])
	strLen := binary.LittleEndian.Uint32(pre[12:])
	if strLen > hs || hs > 512*1024*1024 {
		return nil, errors.New("not an asar archive (bad header size)")
	}
	buf := make([]byte, strLen)
	if _, err := f.ReadAt(buf, 16); err != nil {
		return nil, err
	}
	dec := json.NewDecoder(bytes.NewReader(buf))
	dec.UseNumber()
	var h map[string]any
	if err := dec.Decode(&h); err != nil {
		return nil, fmt.Errorf("cannot parse asar header: %v", err)
	}
	return &archive{header: h, headerSize: hs, dataStart: 8 + int64(hs)}, nil
}

func encodeHeader(h map[string]any) ([]byte, error) {
	var sb bytes.Buffer
	enc := json.NewEncoder(&sb)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(h); err != nil {
		return nil, err
	}
	js := bytes.TrimRight(sb.Bytes(), "\n")
	payload := 4 + len(js)
	padded := (payload + 3) &^ 3
	hp := make([]byte, 4+padded)
	binary.LittleEndian.PutUint32(hp[0:], uint32(padded))
	binary.LittleEndian.PutUint32(hp[4:], uint32(len(js)))
	copy(hp[8:], js)
	out := make([]byte, 8+len(hp))
	binary.LittleEndian.PutUint32(out[0:], 4)
	binary.LittleEndian.PutUint32(out[4:], uint32(len(hp)))
	copy(out[8:], hp)
	return out, nil
}

func splitPath(p string) []string {
	return strings.Split(strings.Trim(strings.ReplaceAll(p, "\\", "/"), "/"), "/")
}

func lookup(h map[string]any, p string) (map[string]any, bool) {
	node := h
	parts := splitPath(p)
	for i, part := range parts {
		files, _ := node["files"].(map[string]any)
		next, ok := files[part].(map[string]any)
		if !ok {
			return nil, false
		}
		if i == len(parts)-1 {
			return next, true
		}
		node = next
	}
	return nil, false
}

func ensureParent(h map[string]any, p string) (map[string]any, string) {
	parts := splitPath(p)
	node := h
	for _, part := range parts[:len(parts)-1] {
		files, _ := node["files"].(map[string]any)
		if files == nil {
			files = map[string]any{}
			node["files"] = files
		}
		next, ok := files[part].(map[string]any)
		if !ok {
			next = map[string]any{"files": map[string]any{}}
			files[part] = next
		}
		node = next
	}
	files, _ := node["files"].(map[string]any)
	if files == nil {
		files = map[string]any{}
		node["files"] = files
	}
	return files, parts[len(parts)-1]
}

func removeEntry(h map[string]any, p string) bool {
	parts := splitPath(p)
	node := h
	for _, part := range parts[:len(parts)-1] {
		files, _ := node["files"].(map[string]any)
		next, ok := files[part].(map[string]any)
		if !ok {
			return false
		}
		node = next
	}
	files, _ := node["files"].(map[string]any)
	last := parts[len(parts)-1]
	if _, ok := files[last]; !ok {
		return false
	}
	delete(files, last)
	return true
}

func walkFiles(node map[string]any, prefix string, fn func(path string, n map[string]any)) {
	files, _ := node["files"].(map[string]any)
	for name, v := range files {
		n, ok := v.(map[string]any)
		if !ok {
			continue
		}
		p := name
		if prefix != "" {
			p = prefix + "/" + name
		}
		if _, dir := n["files"]; dir {
			walkFiles(n, p, fn)
		} else {
			fn(p, n)
		}
	}
}

func toInt64(v any) int64 {
	switch x := v.(type) {
	case json.Number:
		n, _ := x.Int64()
		return n
	case string:
		var n int64
		fmt.Sscan(x, &n)
		return n
	case float64:
		return int64(x)
	}
	return 0
}

func readEntry(asarPath, unpackedDir string, p string, n map[string]any) ([]byte, error) {
	size := toInt64(n["size"])
	if u, _ := n["unpacked"].(bool); u {
		return os.ReadFile(filepath.Join(unpackedDir, filepath.FromSlash(p)))
	}
	f, err := os.Open(asarPath)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	a, err := readHeader(asarPath)
	if err != nil {
		return nil, err
	}
	buf := make([]byte, size)
	if _, err := f.ReadAt(buf, a.dataStart+toInt64(n["offset"])); err != nil && size > 0 {
		return nil, err
	}
	return buf, nil
}

func integrityOf(data []byte) map[string]any {
	blocks := []string{}
	for off := 0; off < len(data); off += blockSize {
		end := off + blockSize
		if end > len(data) {
			end = len(data)
		}
		s := sha256.Sum256(data[off:end])
		blocks = append(blocks, hex.EncodeToString(s[:]))
	}
	if len(data)%blockSize == 0 { // @electron/asar always hashes the final (possibly empty) block
		s := sha256.Sum256(nil)
		blocks = append(blocks, hex.EncodeToString(s[:]))
	}
	sum := sha256.Sum256(data)
	bl := make([]any, len(blocks))
	for i, b := range blocks {
		bl[i] = b
	}
	return map[string]any{"algorithm": "SHA256", "hash": hex.EncodeToString(sum[:]), "blockSize": json.Number("4194304"), "blocks": bl}
}

func installedVersion(asarPath string, a *archive) (string, error) {
	n, ok := lookup(a.header, "package.json")
	if !ok {
		return "", errors.New("package.json not found inside app.asar")
	}
	b, err := readEntry(asarPath, asarPath+".unpacked", "package.json", n)
	if err != nil {
		return "", err
	}
	var pkg struct {
		Version string `json:"version"`
	}
	if err := json.Unmarshal(b, &pkg); err != nil {
		return "", err
	}
	return pkg.Version, nil
}

// ---------- patch ----------

func backupRoot() (string, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(home, "Documents", "ApexCareerSim_Backups"), nil
}

func copyFile(src, dst string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.Create(dst)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, in); err != nil {
		out.Close()
		return err
	}
	return out.Close()
}

func copyDir(src, dst string) error {
	return filepath.Walk(src, func(p string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(src, p)
		t := filepath.Join(dst, rel)
		if info.IsDir() {
			return os.MkdirAll(t, 0755)
		}
		return copyFile(p, t)
	})
}

func patch(dir, asarPath string, m *manifest, files map[string][]byte) error {
	a, err := readHeader(asarPath)
	if err != nil {
		return err
	}
	ver, err := installedVersion(asarPath, a)
	if err != nil {
		return err
	}
	fmt.Println("Installed version:", ver)
	if ver != wantVersion {
		return fmt.Errorf("this patch is only for Apex Career Sim %s, but version %s is installed. Nothing was changed", wantVersion, ver)
	}
	if appRunning() {
		return errors.New("Apex Career Sim is running. Please close it completely, then run this updater again. Nothing was changed")
	}

	// Already patched? Every replacement present with identical content and every deletion gone.
	already := true
	for _, p := range m.Replace {
		n, ok := lookup(a.header, p)
		if !ok {
			already = false
			break
		}
		b, err := readEntry(asarPath, asarPath+".unpacked", p, n)
		if err != nil || !bytes.Equal(b, files[p]) {
			already = false
			break
		}
	}
	for _, p := range m.Delete {
		if _, ok := lookup(a.header, p); ok {
			already = false
		}
	}
	if already {
		fmt.Println("This combined patch is already applied. Nothing to do.")
		return nil
	}

	root, err := backupRoot()
	if err != nil {
		return err
	}
	bdir := filepath.Join(root, time.Now().Format("2006-01-02_150405"))
	if err := os.MkdirAll(bdir, 0755); err != nil {
		return fmt.Errorf("cannot create backup folder %s: %v", bdir, err)
	}
	if err := copyFile(asarPath, filepath.Join(bdir, "app.asar")); err != nil {
		return fmt.Errorf("backup failed, nothing was changed: %v", err)
	}
	unpackedTouched := false
	for _, p := range append(append([]string{}, m.Replace...), m.Delete...) {
		if n, ok := lookup(a.header, p); ok {
			if u, _ := n["unpacked"].(bool); u {
				unpackedTouched = true
			}
		}
	}
	if unpackedTouched {
		if err := copyDir(asarPath+".unpacked", filepath.Join(bdir, "app.asar.unpacked")); err != nil {
			return fmt.Errorf("backup of app.asar.unpacked failed, nothing was changed: %v", err)
		}
	}
	os.WriteFile(filepath.Join(bdir, "install-dir.txt"), []byte(dir+"\r\n"), 0644)
	fmt.Println("Backup saved:", filepath.Join(bdir, "app.asar"))

	// End of existing packed data.
	var dataEnd int64
	walkFiles(a.header, "", func(p string, n map[string]any) {
		if u, _ := n["unpacked"].(bool); u {
			return
		}
		if _, link := n["link"]; link {
			return
		}
		if e := toInt64(n["offset"]) + toInt64(n["size"]); e > dataEnd {
			dataEnd = e
		}
	})

	tmp := asarPath + ".patching"
	if err := copyFile(asarPath, tmp); err != nil {
		return fmt.Errorf("cannot write next to app.asar (permission denied?): %v", err)
	}
	fail := func(e error) error {
		os.Rename(tmp, filepath.Join(bdir, "app.asar.failed-patch"))
		return e
	}
	out, err := os.OpenFile(tmp, os.O_WRONLY, 0644)
	if err != nil {
		return fail(err)
	}
	appendAt := dataEnd
	if _, err := out.Seek(a.dataStart+appendAt, io.SeekStart); err != nil {
		out.Close()
		return fail(err)
	}
	repl := append([]string{}, m.Replace...)
	sort.Strings(repl)
	for _, p := range repl {
		data := files[p]
		filesMap, name := ensureParent(a.header, p)
		old, _ := filesMap[name].(map[string]any)
		if old != nil {
			if u, _ := old["unpacked"].(bool); u {
				up := filepath.Join(asarPath+".unpacked", filepath.FromSlash(p))
				os.MkdirAll(filepath.Dir(up), 0755)
				if err := os.WriteFile(up, data, 0644); err != nil {
					out.Close()
					return fail(err)
				}
				old["size"] = json.Number(fmt.Sprint(len(data)))
				if _, has := old["integrity"]; has {
					old["integrity"] = integrityOf(data)
				}
				fmt.Println("  replaced (unpacked):", p)
				continue
			}
		}
		if _, err := out.Write(data); err != nil {
			out.Close()
			return fail(err)
		}
		n := map[string]any{"size": json.Number(fmt.Sprint(len(data))), "offset": fmt.Sprint(appendAt)}
		if old != nil {
			if ex, ok := old["executable"]; ok {
				n["executable"] = ex
			}
			if _, has := old["integrity"]; has {
				n["integrity"] = integrityOf(data)
			}
		} else {
			// New file: add integrity if the rest of the archive uses it.
			if archiveUsesIntegrity(a.header) {
				n["integrity"] = integrityOf(data)
			}
		}
		filesMap[name] = n
		appendAt += int64(len(data))
		if old != nil {
			fmt.Println("  replaced:", p)
		} else {
			fmt.Println("  added:   ", p)
		}
	}
	for _, p := range m.Delete {
		if removeEntry(a.header, p) {
			fmt.Println("  removed: ", p)
		}
	}
	hb, err := encodeHeader(a.header)
	if err != nil {
		out.Close()
		return fail(err)
	}
	newHeaderSize := int64(len(hb)) - 8
	if newHeaderSize != int64(a.headerSize) {
		out.Close()
		if err := rewriteWithNewHeader(asarPath, tmp, hb, a, dataEnd, appendedBlobs(repl, files, a.header)); err != nil {
			return fail(err)
		}
	} else {
		if _, err := out.Seek(0, io.SeekStart); err != nil {
			out.Close()
			return fail(err)
		}
		if _, err := out.Write(hb); err != nil {
			out.Close()
			return fail(err)
		}
		if err := out.Truncate(a.dataStart + appendAt); err != nil {
			out.Close()
			return fail(err)
		}
		if err := out.Close(); err != nil {
			return fail(err)
		}
	}

	// Verify the new archive before swapping it in.
	if err := verifyPatched(tmp, m, files); err != nil {
		return fail(fmt.Errorf("verification of patched archive failed, original left in place: %v", err))
	}
	if appRunning() {
		return fail(errors.New("Apex Career Sim was started during patching. Close it and run the updater again. Original left in place"))
	}
	if err := os.Rename(tmp, asarPath); err != nil {
		// Windows cannot rename over a locked/existing file in some cases; move the original aside into the backup.
		aside := filepath.Join(bdir, "app.asar.before-swap")
		if err2 := os.Rename(asarPath, aside); err2 != nil {
			return fail(fmt.Errorf("cannot replace app.asar (is the app running or permission denied?): %v", err))
		}
		if err3 := os.Rename(tmp, asarPath); err3 != nil {
			os.Rename(aside, asarPath)
			return fail(fmt.Errorf("cannot put patched app.asar in place, original restored: %v", err3))
		}
	}
	fmt.Println()
	fmt.Println("Done. Combined 1.0.56 update applied (dealership overhaul & blurbs, realistic career ladder, LMP/F3/F2 cars, 2026 real grids/teams/logos, and monthly car auction).")
	fmt.Println("To undo, run: updater.exe --restore   (backup: " + filepath.Join(bdir, "app.asar") + ")")
	return nil
}

func archiveUsesIntegrity(h map[string]any) bool {
	found := false
	walkFiles(h, "", func(p string, n map[string]any) {
		if _, ok := n["integrity"]; ok {
			found = true
		}
	})
	return found
}

// rewriteWithNewHeader rebuilds tmp (currently a copy of the original) with a header of a different size.
// appendedBlobs returns the packed replacement bytes in the order they were appended.
func appendedBlobs(repl []string, files map[string][]byte, h map[string]any) [][]byte {
	var out [][]byte
	for _, p := range repl {
		if n, ok := lookup(h, p); ok {
			if u, _ := n["unpacked"].(bool); u {
				continue
			}
		}
		out = append(out, files[p])
	}
	return out
}

func rewriteWithNewHeader(orig, tmp string, hb []byte, a *archive, origDataEnd int64, blobs [][]byte) error {
	src, err := os.Open(orig)
	if err != nil {
		return err
	}
	defer src.Close()
	dst, err := os.Create(tmp)
	if err != nil {
		return err
	}
	if _, err := dst.Write(hb); err != nil {
		dst.Close()
		return err
	}
	if _, err := src.Seek(a.dataStart, io.SeekStart); err != nil {
		dst.Close()
		return err
	}
	if _, err := io.CopyN(dst, src, origDataEnd); err != nil && err != io.EOF {
		dst.Close()
		return err
	}
	for _, b := range blobs {
		if _, err := dst.Write(b); err != nil {
			dst.Close()
			return err
		}
	}
	return dst.Close()
}

func verifyPatched(path string, m *manifest, files map[string][]byte) error {
	a, err := readHeader(path)
	if err != nil {
		return err
	}
	for _, p := range m.Replace {
		n, ok := lookup(a.header, p)
		if !ok {
			return fmt.Errorf("%s missing after patch", p)
		}
		b, err := readEntry(path, strings.TrimSuffix(path, ".patching")+".unpacked", p, n)
		if err != nil || !bytes.Equal(b, files[p]) {
			return fmt.Errorf("%s content mismatch after patch", p)
		}
	}
	for _, p := range m.Delete {
		if _, ok := lookup(a.header, p); ok {
			return fmt.Errorf("%s still present after patch", p)
		}
	}
	v, err := installedVersion(path, a)
	if err != nil || v != wantVersion {
		return fmt.Errorf("package.json unreadable after patch")
	}
	return nil
}

// ---------- restore ----------

func restore(dir, asarPath string) error {
	if appRunning() {
		return errors.New("Apex Career Sim is running. Please close it completely, then run the restore again. Nothing was changed")
	}
	root, err := backupRoot()
	if err != nil {
		return err
	}
	entries, _ := os.ReadDir(root)
	var names []string
	for _, e := range entries {
		if e.IsDir() {
			if _, err := os.Stat(filepath.Join(root, e.Name(), "app.asar")); err == nil {
				names = append(names, e.Name())
			}
		}
	}
	if len(names) == 0 {
		return fmt.Errorf("no backup found in %s. Nothing was changed", root)
	}
	sort.Strings(names)
	bdir := filepath.Join(root, names[len(names)-1])
	src := filepath.Join(bdir, "app.asar")
	if _, err := readHeader(src); err != nil {
		return fmt.Errorf("backup %s is not a valid app.asar: %v", src, err)
	}
	// Keep the current (patched) asar too, moved into the backup folder.
	tmp := asarPath + ".restoring"
	if err := copyFile(src, tmp); err != nil {
		return err
	}
	aside := filepath.Join(bdir, "app.asar.patched-before-restore")
	if _, err := os.Stat(aside); err == nil {
		aside += "." + time.Now().Format("2006-01-02_150405")
	}
	moved := aside
	if err := os.Rename(asarPath, aside); err != nil {
		// The backup may be on a different drive: keep a copy there and move the
		// installed file aside on its own drive.
		if err2 := copyFile(asarPath, aside); err2 != nil {
			return fmt.Errorf("cannot save current app.asar to backup, nothing was changed: %v", err2)
		}
		moved = asarPath + ".before-restore-" + time.Now().Format("2006-01-02_150405")
		if err3 := os.Rename(asarPath, moved); err3 != nil {
			return fmt.Errorf("cannot move current app.asar aside: %v", err3)
		}
	}
	if err := os.Rename(tmp, asarPath); err != nil {
		os.Rename(moved, asarPath)
		return fmt.Errorf("restore failed, current app.asar put back: %v", err)
	}
	if moved != aside {
		// The backup copy above holds the patched archive.
		if err := os.Remove(moved); err != nil {
			fmt.Println("Left an extra copy of the patched app.asar at", moved)
		}
	}
	if _, err := os.Stat(filepath.Join(bdir, "app.asar.unpacked")); err == nil {
		if err := copyDir(filepath.Join(bdir, "app.asar.unpacked"), asarPath+".unpacked"); err != nil {
			return err
		}
	}
	fmt.Println("Restored original app.asar from", src)
	fmt.Println("The patched app.asar was moved to", aside)
	return nil
}
