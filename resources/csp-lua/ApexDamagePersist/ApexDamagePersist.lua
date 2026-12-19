-- Apex Damage Persist (Apex Sim Coach 1.5.6)
-- Installed and kept up to date by Apex Sim Coach in apps/lua/ApexDamagePersist. Runs in the background ([CORE] LAZY = NONE),
-- so script.update() is called every frame even when the window is closed.
--
-- * Pit repairs are disabled: tyre changes and refuelling are untouched (this script never calls any fuel / tyre / pressure
--   function), repair spinners in the Quick Pit menu are set to their minimum, and whenever AC repairs or resets the car
--   (pit repair, return to pits) the pre-pit body, suspension and engine damage is put straight back.
-- * Unrepaired Apex Garage damage (Documents/Assetto Corsa/cfg/extension/apex_damage.ini, written by Apex before AC starts)
--   is applied to car 0 at session start, only when ENABLED=1 and CAR_MODEL matches the car being driven.
--
-- CSP API used (lua-sdk/ac_apps/lib.lua): ac.getCar(0).damage[0..3] (km/h: front, rear, left, right),
-- ac.getCar(0).suspensionDamage[0..3] (0..1: FL, FR, RL, RR), ac.getCar(0).engineLifeLeft (1000 new, 0 broken),
-- physics.setCarBodyDamage(car, vec4 km/h), physics.setSuspensionDamage(car, wheel, hit speed km/h),
-- physics.setCarEngineLife(car, life), physics.allowed(), ac.getPitstopSpinners(), ac.setPitstopSpinnerValue().
-- Damage is only ever set back UP to the tracked peak (AC invalidates a lap only when the state improves).

local STATE_NAME = 'apex_damage.ini'
local BODY_EPS = 1.0        -- km/h: a drop bigger than this below the peak = AC repaired / reset the body
local ENGINE_EPS = 5.0      -- engine life can only fall while driving; a rise bigger than this = repaired / reset
local SUSP_EPS = 0.03       -- 0..1
local SUSP_TOL = 0.02
local SUSP_MAX_KMH = 400
local REAPPLY_GAP = 0.25    -- s between re-apply attempts (physics state lands a frame or two later)
local START_DELAY = 1.5     -- s after the car is loaded before the Garage damage goes on

local cfg = { loaded = false, enabled = false, pitRepairDisabled = true, carModel = '', body = { 0, 0, 0, 0 }, susp = { 0, 0, 0, 0 }, engine = 1000, updatedAt = '', path = '' }
local st = { applied = false, matched = false, reason = 'waiting for car', t = 0, lastApply = -1, reapplies = 0, spinnerT = 0,
  peakBody = { 0, 0, 0, 0 }, peakSusp = { 0, 0, 0, 0 }, minEngine = 1000, suspSearch = {}, physics = nil }

local function num(v, d) v = tonumber(v); if v == nil or v ~= v then return d end return v end
local function clamp(v, a, b) return math.max(a, math.min(b, v)) end

local function statePaths()
  local out = {}
  local ok, user = pcall(ac.getFolder, ac.FolderID.ExtCfgUser)
  if ok and type(user) == 'string' and user ~= '' then out[#out + 1] = user .. '\\' .. STATE_NAME end
  out[#out + 1] = ac.dirname() .. '\\' .. STATE_NAME
  return out
end

local function loadConfig()
  cfg.loaded, cfg.enabled = false, false
  for _, p in ipairs(statePaths()) do
    if io.fileExists(p) then
      local ok, ini = pcall(ac.INIConfig.load, p)
      if ok and ini then
        local S = 'APEX_DAMAGE'
        cfg.path = p
        cfg.loaded = true
        cfg.enabled = num(ini:get(S, 'ENABLED', 0), 0) == 1
        cfg.pitRepairDisabled = num(ini:get(S, 'PIT_REPAIR_DISABLED', 1), 1) == 1
        cfg.carModel = tostring(ini:get(S, 'CAR_MODEL', '') or ''):lower()
        local full = num(ini:get(S, 'BODY_FULL_KMH', 100), 100)
        local function zone(k) return clamp(num(ini:get(S, k, 0), 0), 0, 100) / 100 * full end
        cfg.body = { zone('FRONT'), zone('REAR'), zone('LEFT'), zone('RIGHT') }
        cfg.susp = { clamp(num(ini:get(S, 'SUSP_FL', 0), 0), 0, 1), clamp(num(ini:get(S, 'SUSP_FR', 0), 0), 0, 1), clamp(num(ini:get(S, 'SUSP_RL', 0), 0), 0, 1), clamp(num(ini:get(S, 'SUSP_RR', 0), 0), 0, 1) }
        cfg.engine = clamp(num(ini:get(S, 'ENGINE_LIFE', 1000), 1000), 0, 1000)
        cfg.updatedAt = tostring(ini:get(S, 'UPDATED_AT', '') or '')
        return
      end
    end
  end
end

local function physicsOk()
  local ok, res = pcall(physics.allowed)
  return ok and res == true
end

local function active()
  if not cfg.loaded or not cfg.enabled then return false end
  local sim = ac.getSim()
  if sim.isOnlineRace or sim.isReplayActive then return false end
  return st.matched
end

local function setBody(b)
  pcall(physics.setCarBodyDamage, 0, vec4(b[1], b[2], b[3], b[4]))
end

-- setSuspensionDamage takes a hit speed in km/h while the car reports 0..1: find the km/h that gives the target by bisection
local function startSusp(w, target)
  if target <= 0.001 then st.suspSearch[w] = nil; pcall(physics.setSuspensionDamage, 0, w - 1, 0); return end
  local s = { target = target, lo = 0, hi = SUSP_MAX_KMH, steps = 0 }
  s.kmh = math.min(SUSP_MAX_KMH, target * 100)
  st.suspSearch[w] = s
  pcall(physics.setSuspensionDamage, 0, w - 1, s.kmh)
end

local function stepSusp(car)
  for w = 1, 4 do
    local s = st.suspSearch[w]
    if s then
      local v = num(car.suspensionDamage[w - 1], 0)
      if math.abs(v - s.target) <= SUSP_TOL or s.steps >= 12 then
        st.suspSearch[w] = nil
      else
        if v < s.target then s.lo = s.kmh else s.hi = s.kmh end
        s.kmh = (s.lo + s.hi) / 2
        s.steps = s.steps + 1
        pcall(physics.setSuspensionDamage, 0, w - 1, s.kmh)
      end
    end
  end
end

local function applyAll(body, susp, engine)
  setBody(body)
  for w = 1, 4 do startSusp(w, susp[w]) end
  if engine < 999.5 then pcall(physics.setCarEngineLife, 0, engine) end
end

local function resetTracker()
  for i = 1, 4 do st.peakBody[i] = cfg.body[i]; st.peakSusp[i] = cfg.susp[i] end
  st.minEngine = cfg.engine
  st.suspSearch = {}
end

local function beginSession()
  loadConfig()
  local id = (ac.getCarID(0) or ''):lower()
  st.matched = cfg.loaded and cfg.enabled and id ~= '' and id == cfg.carModel
  st.applied, st.t, st.lastApply, st.reapplies = false, 0, -1, 0
  st.fieldGen = (st.fieldGen or 0) + 1
  st.fieldForce = true
  st.reason = not cfg.loaded and 'no Apex state file' or not cfg.enabled and 'disabled by Apex (not a career session)' or not st.matched and ('car ' .. id .. ' is not the Apex car (' .. cfg.carModel .. ')') or 'waiting for car'
  resetTracker()
end

local function blockPitRepairSpinners()
  local ok, list = pcall(ac.getPitstopSpinners)
  if not ok or type(list) ~= 'table' then return end
  for _, sp in ipairs(list) do
    if sp.type == 'repair' and not sp.readOnly then
      for p = 0, 2 do
        local cur = sp.values and sp.values[p + 1] or sp.value
        if cur ~= sp.min then pcall(ac.setPitstopSpinnerValue, sp.name, sp.min, p) end
      end
    end
  end
end

beginSession()
ac.onSessionStart(function () beginSession() end)

-- Practice, qualifying and race: remember every car's peak body damage (player and AI) so a crash is
-- not lost when AC zeroes the car on the way back to the pits. Car 0 is the player; the rest are AI.
local fieldPeak = {}
local fieldBase = {}
local fieldGen = -1
local fieldSig = ''
local fieldWroteAt = -100
local FIELD_WRITE_GAP = 2
local CRASH_KMH = 8

local function carCount()
  local ok, sim = pcall(ac.getSim)
  local n = ok and sim and tonumber(sim.carsCount) or nil
  if n and n > 1 then return math.min(math.floor(n), 40) end
  return 1
end

-- CSP hot-reloads every .ini written under Documents\Assetto Corsa\cfg\extension. The field file
-- therefore lives beside race_out.json, in Documents\Assetto Corsa\out, which CSP does not watch.
local function fieldOutPath()
  if ac.FolderID and ac.FolderID.Documents then
    local ok, docs = pcall(ac.getFolder, ac.FolderID.Documents)
    if ok and type(docs) == 'string' and docs ~= '' then
      local low = docs:lower():gsub('/', '\\')
      if not low:find('\\cfg\\extension', 1, true) then return docs .. '\\out\\apex_field_damage.ini' end
    end
  end
  if cfg.path == '' then return nil end
  local p = cfg.path:gsub('/', '\\')
  local low = p:lower()
  local i = low:find('\\cfg\\extension\\', 1, true)
  if not i then return nil end
  return p:sub(1, i - 1) .. '\\out\\apex_field_damage.ini'
end

local function writeFieldFile(text)
  local path = fieldOutPath()
  if not path then return end
  local dir = path:match('^(.*)[\\/][^\\/]+$')
  if dir and dir ~= '' then pcall(function() os.execute('mkdir "' .. dir:gsub('/', '\\') .. '"') end) end
  pcall(function()
    local f = io.open(path:gsub('\\', '/'), 'w')
    if not f then return end
    f:write(text)
    f:close()
  end)
end

local function noteField(player, force)
  if fieldGen ~= st.fieldGen then
    fieldGen = st.fieldGen
    fieldPeak = {}
    fieldBase = {}
    fieldSig = ''
    force = true
  end
  local n = carCount()
  local lines = { '[FIELD]', 'COUNT=' .. tostring(n) }
  local sig = tostring(n)
  for i = 0, n - 1 do
    local c = i == 0 and player or nil
    if i > 0 then
      local ok, got = pcall(ac.getCar, i)
      if ok then c = got end
    end
    if c and c.damage then
      local body = {}
      for k = 1, 4 do body[k] = num(c.damage[k - 1], 0) end
      if not fieldBase[i] then fieldBase[i] = { body[1], body[2], body[3], body[4] } end
      local peak = fieldPeak[i] or { 0, 0, 0, 0 }
      local crashed = false
      for k = 1, 4 do
        if body[k] > peak[k] then peak[k] = body[k] end
        if peak[k] > (fieldBase[i][k] or 0) + CRASH_KMH then crashed = true end
      end
      fieldPeak[i] = peak
      local model, name = '', ''
      local okm, mid = pcall(ac.getCarID, i)
      if okm and type(mid) == 'string' then model = mid end
      local okn, nm = pcall(ac.getDriverName, i)
      if okn and type(nm) == 'string' then name = nm end
      local full = 100
      local function pct(kmh) return string.format('%.1f', math.max(0, math.min(100, kmh / full * 100))) end
      local crashBit = crashed and '1' or '0'
      sig = sig .. '|' .. i .. ':' .. pct(peak[1]) .. ',' .. pct(peak[2]) .. ',' .. pct(peak[3]) .. ',' .. pct(peak[4]) .. ':' .. crashBit
      lines[#lines + 1] = i .. '_INDEX=' .. i
      lines[#lines + 1] = i .. '_MODEL=' .. model
      lines[#lines + 1] = i .. '_NAME=' .. name
      lines[#lines + 1] = i .. '_FRONT=' .. pct(peak[1])
      lines[#lines + 1] = i .. '_REAR=' .. pct(peak[2])
      lines[#lines + 1] = i .. '_LEFT=' .. pct(peak[3])
      lines[#lines + 1] = i .. '_RIGHT=' .. pct(peak[4])
      lines[#lines + 1] = i .. '_CRASH=' .. crashBit
    end
  end
  local dirty = sig ~= fieldSig
  if not dirty and not force then return end
  if not force and st.t - fieldWroteAt < FIELD_WRITE_GAP then return end
  writeFieldFile(table.concat(lines, '\n') .. '\n')
  fieldSig = sig
  fieldWroteAt = st.t
end

function script.update(dt)
  local car = ac.getCar(0)
  if not car then return end
  st.physics = physicsOk()
  if not active() or not st.physics then return end
  st.t = st.t + dt

  if cfg.pitRepairDisabled then
    st.spinnerT = st.spinnerT - dt
    if st.spinnerT <= 0 then st.spinnerT = 2; blockPitRepairSpinners() end
  end

  if not st.applied then
    if st.t < START_DELAY then return end
    applyAll(cfg.body, cfg.susp, cfg.engine)
    st.applied, st.lastApply = true, st.t
    local any = cfg.engine < 999.5
    for i = 1, 4 do if cfg.body[i] > 0.5 or cfg.susp[i] > 0.001 then any = true end end
    st.reason = any and 'Garage damage loaded' or 'car repaired in Apex: starts clean'
    return
  end

  stepSusp(car)

  -- track peaks (new damage from this session raises them)
  local repaired = false
  for i = 1, 4 do
    local v = num(car.damage[i - 1], 0)
    if v > st.peakBody[i] then st.peakBody[i] = v elseif v < st.peakBody[i] - BODY_EPS then repaired = true end
  end
  local life = num(car.engineLifeLeft, 1000)
  local engineRepaired = false
  if life < st.minEngine then st.minEngine = life elseif life > st.minEngine + ENGINE_EPS then engineRepaired = true end
  local suspRepaired = {}
  for w = 1, 4 do
    if not st.suspSearch[w] then
      local v = num(car.suspensionDamage[w - 1], 0)
      if v > st.peakSusp[w] then st.peakSusp[w] = v elseif v < st.peakSusp[w] - SUSP_EPS then suspRepaired[w] = true end
    end
  end

  noteField(car, st.fieldForce == true)
  st.fieldForce = false
  if st.t - st.lastApply < REAPPLY_GAP then return end
  local did = false
  if repaired then setBody(st.peakBody); did = true end
  if engineRepaired then pcall(physics.setCarEngineLife, 0, st.minEngine); did = true end
  for w = 1, 4 do if suspRepaired[w] then startSusp(w, st.peakSusp[w]); did = true end end
  if did then st.lastApply = st.t; st.reapplies = st.reapplies + 1 end
end

function script.shutdown()
  local car = ac.getCar(0)
  if car then noteField(car, true) end
end

local GREEN, AMBER, RED, GREY = rgbm(0.21, 0.95, 0.6, 1), rgbm(1, 0.69, 0.13, 1), rgbm(1, 0.18, 0.33, 1), rgbm(0.7, 0.7, 0.7, 1)
local function colourFor(pct) return pct < 0.5 and GREEN or pct < 40 and AMBER or RED end

function windowMain(dt)
  local car = ac.getCar(0)
  if cfg.loaded and cfg.enabled and cfg.pitRepairDisabled then ui.textColored('Pit repairs: DISABLED (tyres & fuel allowed)', AMBER)
  else ui.textColored('Pit repairs: normal (Apex not controlling this session)', GREY) end
  if st.physics == false then ui.textColored('CSP physics access unavailable here (online?)', RED) end
  ui.textColored('Garage damage: ' .. st.reason, st.applied and active() and GREEN or GREY)
  ui.separator()
  if not car then return end
  local full = 100
  local names = { 'Front', 'Rear', 'Left', 'Right' }
  for i = 1, 4 do
    local pct = clamp(num(car.damage[i - 1], 0) / full * 100, 0, 100)
    ui.textColored(string.format('%-6s %5.1f%%', names[i], pct), colourFor(pct))
  end
  local life = num(car.engineLifeLeft, 1000)
  ui.textColored(string.format('Engine %5.0f / 1000', life), colourFor((1000 - life) / 10))
  local s = 0
  for w = 0, 3 do s = math.max(s, num(car.suspensionDamage[w], 0)) end
  ui.textColored(string.format('Suspension worst %3.0f%%', s * 100), colourFor(s * 100))
  if st.reapplies > 0 then ui.textColored(string.format('Pit repairs undone: %d', st.reapplies), GREY) end
end
