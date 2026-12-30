// SpotWheel 1.2.3. Wheel buttons control Spotify. The same spotwheel.ini keys and button numbers are kept.
// Now-playing comes from the Windows media session for Spotify, via change events, and is relayed to Apex
// on the named pipe ApexCareerSpotify. Apex can ask SpotWheel to duck Spotify while the narrator speaks.
#define WIN32_LEAN_AND_MEAN
#define DIRECTINPUT_VERSION 0x0800
#include <windows.h>
#include <dinput.h>
#include <mmdeviceapi.h>
#include <audiopolicy.h>
#include <endpointvolume.h>
#include <shlobj.h>
#include <string>
#include <vector>
#include <cstdio>

#pragma comment(lib, "dinput8.lib")
#pragma comment(lib, "dxguid.lib")
#pragma comment(lib, "ole32.lib")
#pragma comment(lib, "user32.lib")
#pragma comment(lib, "shell32.lib")

static const wchar_t* PIPE_NAME = L"\\\\.\\pipe\\ApexCareerSpotify";

struct Ini {
  int vol_up = 128, vol_down = 130, next = 129, prev = 131, play_pause = -1, step = 5, volume_boost = 100;
  std::wstring device_guid, device_name;
};

static Ini g_ini;
static HWND g_hwnd;
static IDirectInput8W* g_di;
static IDirectInputDevice8W* g_dev;
static BYTE g_prev[32];
static HANDLE g_pipe = INVALID_HANDLE_VALUE;
static PROCESS_INFORMATION g_watch{};
static float g_savedSpotify = -1;
static bool g_ducked = false;

static std::wstring appData() {
  wchar_t path[MAX_PATH];
  SHGetFolderPathW(nullptr, CSIDL_APPDATA, nullptr, 0, path);
  std::wstring dir = std::wstring(path) + L"\\SpotWheel";
  CreateDirectoryW(dir.c_str(), nullptr);
  return dir;
}

static void loadIni() {
  std::wstring file = appData() + L"\\spotwheel.ini";
  FILE* f = _wfopen(file.c_str(), L"r");
  if (!f) return;
  char line[512];
  while (fgets(line, sizeof(line), f)) {
    char key[64]; int val = 0;
    if (sscanf(line, " %63[^=]=%d", key, &val) == 2) {
      if (!strcmp(key, "vol_up")) g_ini.vol_up = val;
      else if (!strcmp(key, "vol_down")) g_ini.vol_down = val;
      else if (!strcmp(key, "next")) g_ini.next = val;
      else if (!strcmp(key, "prev")) g_ini.prev = val;
      else if (!strcmp(key, "play_pause")) g_ini.play_pause = val;
      else if (!strcmp(key, "step")) g_ini.step = val;
      else if (!strcmp(key, "volume_boost")) g_ini.volume_boost = val;
    }
  }
  fclose(f);
}

static void saveIni() {
  std::wstring file = appData() + L"\\spotwheel.ini";
  FILE* f = _wfopen(file.c_str(), L"w");
  if (!f) return;
  fprintf(f, "# Managed by SpotWheel\nvol_up=%d\nvol_down=%d\nnext=%d\nprev=%d\nplay_pause=%d\nstep=%d\nvolume_boost=%d\n",
    g_ini.vol_up, g_ini.vol_down, g_ini.next, g_ini.prev, g_ini.play_pause, g_ini.step, g_ini.volume_boost);
  fclose(f);
  std::wstring boost = appData() + L"\\spotwheel_boost.txt";
  FILE* b = _wfopen(boost.c_str(), L"w");
  if (b) { fprintf(b, "%d\n", g_ini.volume_boost); fclose(b); }
}

static void mediaKey(WORD vk) {
  INPUT in[2] = {};
  in[0].type = INPUT_KEYBOARD; in[0].ki.wVk = vk;
  in[1].type = INPUT_KEYBOARD; in[1].ki.wVk = vk; in[1].ki.dwFlags = KEYEVENTF_KEYUP;
  SendInput(2, in, sizeof(INPUT));
}

static bool spotifyVolume(float* out, float set, bool write) {
  IMMDeviceEnumerator* enumer = nullptr;
  if (FAILED(CoCreateInstance(__uuidof(MMDeviceEnumerator), nullptr, CLSCTX_ALL, IID_PPV_ARGS(&enumer)))) return false;
  IMMDevice* dev = nullptr;
  enumer->GetDefaultAudioEndpoint(eRender, eMultimedia, &dev);
  enumer->Release();
  if (!dev) return false;
  IAudioSessionManager2* mgr = nullptr;
  dev->Activate(__uuidof(IAudioSessionManager2), CLSCTX_ALL, nullptr, (void**)&mgr);
  dev->Release();
  if (!mgr) return false;
  IAudioSessionEnumerator* list = nullptr;
  mgr->GetSessionEnumerator(&list);
  int n = 0; if (list) list->GetCount(&n);
  bool found = false;
  for (int i = 0; i < n; i++) {
    IAudioSessionControl* ctl = nullptr;
    list->GetSession(i, &ctl);
    IAudioSessionControl2* ctl2 = nullptr;
    if (ctl && SUCCEEDED(ctl->QueryInterface(IID_PPV_ARGS(&ctl2)))) {
      DWORD pid = 0; ctl2->GetProcessId(&pid);
      HANDLE h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
      wchar_t name[MAX_PATH] = L""; DWORD sz = MAX_PATH;
      if (h) { QueryFullProcessImageNameW(h, 0, name, &sz); CloseHandle(h); }
      const wchar_t* base = wcsrchr(name, L'\\'); base = base ? base + 1 : name;
      if (_wcsicmp(base, L"Spotify.exe") == 0) {
        ISimpleAudioVolume* vol = nullptr;
        if (SUCCEEDED(ctl->QueryInterface(IID_PPV_ARGS(&vol)))) {
          if (write) vol->SetMasterVolume(set, nullptr);
          if (out) vol->GetMasterVolume(out);
          vol->Release();
          found = true;
        }
      }
      ctl2->Release();
    }
    if (ctl) ctl->Release();
    if (found) break;
  }
  if (list) list->Release();
  mgr->Release();
  return found;
}

static void nudgeVolume(int dir) {
  float cur = 0;
  if (!spotifyVolume(&cur, 0, false)) return;
  float next = cur + dir * (g_ini.step / 100.f);
  if (next < 0) next = 0; if (next > 1) next = 1;
  spotifyVolume(nullptr, next, true);
}

static void connectPipe() {
  if (g_pipe != INVALID_HANDLE_VALUE) return;
  g_pipe = CreateFileW(PIPE_NAME, GENERIC_READ | GENERIC_WRITE, 0, nullptr, OPEN_EXISTING, 0, nullptr);
}

static void sendLine(const std::string& line) {
  connectPipe();
  if (g_pipe == INVALID_HANDLE_VALUE) return;
  DWORD wrote = 0;
  std::string msg = line + "\n";
  if (!WriteFile(g_pipe, msg.c_str(), (DWORD)msg.size(), &wrote, nullptr)) {
    CloseHandle(g_pipe); g_pipe = INVALID_HANDLE_VALUE;
  }
}

static void readPipe() {
  if (g_pipe == INVALID_HANDLE_VALUE) return;
  DWORD avail = 0;
  if (!PeekNamedPipe(g_pipe, nullptr, 0, nullptr, &avail, nullptr) || !avail) return;
  char buf[512]; DWORD got = 0;
  if (!ReadFile(g_pipe, buf, sizeof(buf) - 1, &got, nullptr) || !got) return;
  buf[got] = 0;
  if (strstr(buf, "\"duck\"")) {
    float cur = 0;
    if (spotifyVolume(&cur, 0, false)) {
      if (!g_ducked) g_savedSpotify = cur;
      g_ducked = true;
      spotifyVolume(nullptr, cur * 0.2f, true);
    }
  } else if (strstr(buf, "\"restore\"") && g_ducked) {
    if (g_savedSpotify >= 0) spotifyVolume(nullptr, g_savedSpotify, true);
    g_ducked = false;
  }
}

static void startWatcher() {
  wchar_t exe[MAX_PATH]; GetModuleFileNameW(nullptr, exe, MAX_PATH);
  std::wstring dir = exe; dir = dir.substr(0, dir.find_last_of(L'\\'));
  std::wstring script = dir + L"\\spotify-watch.ps1";
  if (GetFileAttributesW(script.c_str()) == INVALID_FILE_ATTRIBUTES) {
    wchar_t appdata[MAX_PATH]; SHGetFolderPathW(nullptr, CSIDL_APPDATA, nullptr, 0, appdata);
    script = std::wstring(appdata) + L"\\SpotWheel\\spotify-watch.ps1";
  }
  std::wstring cmd = L"powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"" + script + L"\"";
  STARTUPINFOW si{ sizeof(si) };
  SECURITY_ATTRIBUTES sa{ sizeof(sa), nullptr, TRUE };
  HANDLE rd = nullptr, wr = nullptr;
  CreatePipe(&rd, &wr, &sa, 0);
  SetHandleInformation(rd, HANDLE_FLAG_INHERIT, 0);
  si.dwFlags = STARTF_USESTDHANDLES | STARTF_USESHOWWINDOW;
  si.hStdOutput = wr; si.hStdError = wr; si.wShowWindow = SW_HIDE;
  std::vector<wchar_t> mutableCmd(cmd.begin(), cmd.end()); mutableCmd.push_back(0);
  if (CreateProcessW(nullptr, mutableCmd.data(), nullptr, nullptr, TRUE, CREATE_NO_WINDOW, nullptr, nullptr, &si, &g_watch)) {
    CloseHandle(wr);
    g_watch.hProcess = rd; // reuse handle slot? keep separately
  } else CloseHandle(wr);
  // store read handle in thread param via global
  static HANDLE readEnd;
  readEnd = rd;
  CreateThread(nullptr, 0, [](LPVOID p) -> DWORD {
    HANDLE rd = (HANDLE)p;
    std::string buf; char tmp[256]; DWORD got = 0;
    while (ReadFile(rd, tmp, sizeof(tmp), &got, nullptr) && got) {
      buf.append(tmp, got);
      size_t nl;
      while ((nl = buf.find('\n')) != std::string::npos) {
        std::string line = buf.substr(0, nl);
        buf.erase(0, nl + 1);
        if (!line.empty() && line.back() == '\r') line.pop_back();
        if (!line.empty()) sendLine(line);
      }
    }
    return 0;
  }, rd, 0, nullptr);
}

static BOOL CALLBACK enumDev(const DIDEVICEINSTANCEW* inst, VOID*) {
  if (!g_ini.device_guid.empty()) {
    wchar_t guid[64]; StringFromGUID2(inst->guidInstance, guid, 64);
    if (g_ini.device_guid != guid) return DIENUM_CONTINUE;
  }
  if (FAILED(g_di->CreateDevice(inst->guidInstance, &g_dev, nullptr))) return DIENUM_CONTINUE;
  g_dev->SetDataFormat(&c_dfDIJoystick);
  g_dev->SetCooperativeLevel(g_hwnd, DISCL_BACKGROUND | DISCL_NONEXCLUSIVE);
  g_dev->Acquire();
  return DIENUM_STOP;
}

static void pollWheel() {
  if (!g_dev) return;
  DIJOYSTATE st{};
  if (FAILED(g_dev->Poll()) || FAILED(g_dev->GetDeviceState(sizeof(st), &st))) { g_dev->Acquire(); return; }
  auto edge = [&](int button) { return button >= 0 && button < 32 && st.rgbButtons[button] && !g_prev[button]; };
  if (edge(g_ini.vol_up)) nudgeVolume(+1);
  if (edge(g_ini.vol_down)) nudgeVolume(-1);
  if (edge(g_ini.next)) mediaKey(VK_MEDIA_NEXT_TRACK);
  if (edge(g_ini.prev)) mediaKey(VK_MEDIA_PREV_TRACK);
  if (edge(g_ini.play_pause)) mediaKey(VK_MEDIA_PLAY_PAUSE);
  memcpy(g_prev, st.rgbButtons, 32);
}

static LRESULT CALLBACK wndProc(HWND h, UINT m, WPARAM w, LPARAM l) {
  if (m == WM_TIMER) { pollWheel(); readPipe(); connectPipe(); return 0; }
  if (m == WM_DESTROY) { PostQuitMessage(0); return 0; }
  return DefWindowProcW(h, m, w, l);
}

int WINAPI wWinMain(HINSTANCE hi, HINSTANCE, PWSTR, int) {
  HANDLE once = CreateMutexW(nullptr, TRUE, L"Local\\SpotWheel.SingleInstance");
  if (GetLastError() == ERROR_ALREADY_EXISTS) return 0;
  CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);
  loadIni(); saveIni();
  WNDCLASSW wc{}; wc.lpfnWndProc = wndProc; wc.hInstance = hi; wc.lpszClassName = L"DSpotWheel.App";
  RegisterClassW(&wc);
  g_hwnd = CreateWindowW(wc.lpszClassName, L"SpotWheel", WS_OVERLAPPEDWINDOW, CW_USEDEFAULT, CW_USEDEFAULT, 420, 280, nullptr, nullptr, hi, nullptr);
  ShowWindow(g_hwnd, SW_HIDE);
  DirectInput8Create(hi, DIRECTINPUT_VERSION, IID_IDirectInput8W, (void**)&g_di, nullptr);
  if (g_di) g_di->EnumDevices(DI8DEVCLASS_GAMECTRL, enumDev, nullptr, DIEDFL_ATTACHEDONLY);
  startWatcher();
  connectPipe();
  SetTimer(g_hwnd, 1, 30, nullptr);
  MSG msg;
  while (GetMessageW(&msg, nullptr, 0, 0)) { TranslateMessage(&msg); DispatchMessageW(&msg); }
  if (g_watch.hProcess) TerminateProcess(g_watch.hProcess, 0);
  if (once) CloseHandle(once);
  CoUninitialize();
  return 0;
}
