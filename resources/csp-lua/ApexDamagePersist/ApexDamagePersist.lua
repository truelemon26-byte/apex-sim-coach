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
local fieldCrashed = {}
local fieldGen = -1
local fieldDirty = false
local fieldWroteAt = -100
local FIELD_WRITE_GAP = 5
local INCIDENT_WRITE_GAP = 5
local SCAN_GAP = 0.50       -- 2 Hz scan while racing; contact checks are not needed every frame
local CRASH_KMH = 8
local CONTACT_RANGE_M = 12
local CONTACT_RANGE_SQ = CONTACT_RANGE_M * CONTACT_RANGE_M
local incidents = {}
local lastBody = {}
local incidentsDirty = false
local incidentWroteAt = -100
local lastScanAt = -100
local carModelCache = {}
local driverNameCache = {}
local carsBuf = {}
local ensuredDirs = {}
local cachedFieldPath = nil
local cachedIncidentPath = nil
local cachedPathCfg = nil

local function carCount()
  local ok, sim = pcall(ac.getSim)
  local n = ok and sim and tonumber(sim.carsCount) or nil
  if n and n > 1 then return math.min(math.floor(n), 40) end
  return 1
end

-- CSP hot-reloads every .ini written under Documents\Assetto Corsa\cfg\extension. The field file
-- therefore lives beside race_out.json, in Documents\Assetto Corsa\out, which CSP does not watch.
local function resolveOutPaths()
  if cachedFieldPath and cachedPathCfg == cfg.path then
    return cachedFieldPath, cachedIncidentPath
  end
  local field = nil
  -- ac.FolderID.Documents is the Windows Documents folder (.../Documents), NOT .../Documents/Assetto Corsa.
  -- Using it wrote apex_field_damage.ini / apex_incidents.ini to Documents\\out, where Apex never reads them, so the
  -- stewards never saw any contact (s2r10 Barcelona). RaceResults is .../Documents/Assetto Corsa/out and ACDocuments is
  -- .../Documents/Assetto Corsa. Never write to <Documents>\\out.
  local function folder(id)
    if id == nil then return nil end
    local ok, p = pcall(ac.getFolder, id)
    if ok and type(p) == 'string' and p ~= '' then return (p:gsub('/', '\\'):gsub('\\+$', '')) end
    return nil
  end
  local function watched(p) return p:lower():find('\\cfg\\extension', 1, true) ~= nil end
  local results = folder(ac.FolderID and ac.FolderID.RaceResults)
  if results and not watched(results) then field = results .. '\\apex_field_damage.ini' end
  if not field then
    local acDocs = folder(ac.FolderID and ac.FolderID.ACDocuments)
    if acDocs and not watched(acDocs) then field = acDocs .. '\\out\\apex_field_damage.ini' end
  end
  if not field then
    -- Older CSP without those folder ids: .../Documents is only usable with the Assetto Corsa subfolder appended.
    local docs = folder(ac.FolderID and ac.FolderID.Documents)
    if docs and not watched(docs) then
      if docs:lower():match('\\assetto corsa$') then field = docs .. '\\out\\apex_field_damage.ini'
      else field = docs .. '\\Assetto Corsa\\out\\apex_field_damage.ini' end
    end
  end
  if not field and cfg.path ~= '' then
    local p = cfg.path:gsub('/', '\\')
    local low = p:lower()
    local i = low:find('\\cfg\\extension\\', 1, true)
    if i then field = p:sub(1, i - 1) .. '\\out\\apex_field_damage.ini' end
  end
  cachedPathCfg = cfg.path
  cachedFieldPath = field
  cachedIncidentPath = field and field:gsub('apex_field_damage%.ini$', 'apex_incidents.ini') or nil
  return cachedFieldPath, cachedIncidentPath
end

local function writeTextFile(path, text)
  if not path then return end
  local norm = path:gsub('\\', '/')
  local ok, f = pcall(io.open, norm, 'w')
  if not ok or not f then
    local dir = path:match('^(.*)[\\/][^\\/]+$')
    if dir and dir ~= '' and not ensuredDirs[dir] then
      ensuredDirs[dir] = true
      pcall(function() os.execute('mkdir "' .. dir:gsub('/', '\\') .. '"') end)
      ok, f = pcall(io.open, norm, 'w')
    end
  end
  if ok and f then
    pcall(function()
      f:write(text)
      f:close()
    end)
  end
end

local function carModel(i)
  local m = carModelCache[i]
  if m ~= nil then return m end
  local okm, mid = pcall(ac.getCarID, i)
  m = (okm and type(mid) == 'string') and mid or ''
  carModelCache[i] = m
  return m
end

local function driverName(i)
  local nm = driverNameCache[i]
  if nm ~= nil then return nm end
  local okn, got = pcall(ac.getDriverName, i)
  nm = (okn and type(got) == 'string') and got or ''
  driverNameCache[i] = nm
  return nm
end

local function carOf(i, player)
  if i == 0 then return player end
  local ok, got = pcall(ac.getCar, i)
  if ok then return got end
  return nil
end

local function distSqM(a, b)
  if not a or not b or not a.position or not b.position then return 999999 end
  local dx = num(a.position.x, 0) - num(b.position.x, 0)
  local dy = num(a.position.y, 0) - num(b.position.y, 0)
  local dz = num(a.position.z, 0) - num(b.position.z, 0)
  return dx * dx + dy * dy + dz * dz
end

-- Other car is behind the victim along the victim's 3D heading (> 0.5 m behind catches rear-quarter PIT maneuvers
-- that splinePosition > 0.0005 missed on long tracks), with splinePosition as fallback.
local function otherBehind(victim, other)
  if victim and other and victim.position and other.position and victim.look then
    local dx = num(other.position.x, 0) - num(victim.position.x, 0)
    local dz = num(other.position.z, 0) - num(victim.position.z, 0)
    local lx = num(victim.look.x, 0)
    local lz = num(victim.look.z, 0)
    local len = math.sqrt(lx * lx + lz * lz)
    if len > 0.1 then
      local along = (dx * lx + dz * lz) / len
      return along < -0.5
    end
  end
  local vs = num(victim and victim.splinePosition, 0)
  local os = num(other and other.splinePosition, 0)
  local d = (vs - os) % 1
  return d > 0.00015 and d < 0.08
end

-- True when 'other' has a significantly stronger lateral velocity closing into 'victim' than 'victim' has toward 'other'.
local function otherSwerved(victim, other)
  if not victim or not other or not victim.position or not other.position or not victim.look or not other.velocity or not victim.velocity then
    return false
  end
  local lx = num(victim.look.x, 0)
  local lz = num(victim.look.z, 0)
  local len = math.sqrt(lx * lx + lz * lz)
  if len <= 0.1 then return false end
  local sideX, sideZ = -lz / len, lx / len
  local dx = num(other.position.x, 0) - num(victim.position.x, 0)
  local dz = num(other.position.z, 0) - num(victim.position.z, 0)
  local sideOff = dx * sideX + dz * sideZ
  if math.abs(sideOff) < 0.25 then return false end
  local sgn = sideOff >= 0 and -1 or 1
  local oLat = (num(other.velocity.x, 0) * sideX + num(other.velocity.z, 0) * sideZ) * sgn
  local vLat = -(num(victim.velocity.x, 0) * sideX + num(victim.velocity.z, 0) * sideZ) * sgn
  return oLat >= 1.2 and oLat > vLat + 0.6
end

local function writeIncidents(force)
  if not force and not incidentsDirty then return end
  if not force and st.t - incidentWroteAt < INCIDENT_WRITE_GAP then return end
  local _, path = resolveOutPaths()
  if not path then return end
  local out = { '[INCIDENTS]', 'COUNT=' .. tostring(#incidents) }
  for i = 1, #incidents do
    local ev = incidents[i]
    local n = i - 1
    out[#out + 1] = n .. '_VICTIM=' .. ev.victim
    out[#out + 1] = n .. '_VICTIM_NAME=' .. ev.victimName
    out[#out + 1] = n .. '_ZONE=' .. ev.zone
    out[#out + 1] = n .. '_KMH=' .. string.format('%.1f', ev.kmh)
    out[#out + 1] = n .. '_OTHER=' .. ev.other
    out[#out + 1] = n .. '_OTHER_NAME=' .. ev.otherName
    out[#out + 1] = n .. '_DIST=' .. string.format('%.2f', ev.dist)
    out[#out + 1] = n .. '_VICTIM_POS=' .. ev.victimPos
    out[#out + 1] = n .. '_OTHER_POS=' .. ev.otherPos
    out[#out + 1] = n .. '_OTHER_BEHIND=' .. (ev.otherBehind and '1' or '0')
    out[#out + 1] = n .. '_OTHER_SWERVE=' .. (ev.otherSwerve and '1' or '0')
    out[#out + 1] = n .. '_OTHER_BRAKE=' .. string.format('%.2f', ev.otherBrake or 0)
    out[#out + 1] = n .. '_VICTIM_BRAKE=' .. string.format('%.2f', ev.victimBrake or 0)
    out[#out + 1] = n .. '_OTHER_KMH=' .. string.format('%.1f', ev.otherSpeedKmh or 0)
    out[#out + 1] = n .. '_VICTIM_KMH=' .. string.format('%.1f', ev.victimSpeedKmh or 0)
    out[#out + 1] = n .. '_LAP=' .. ev.lap
  end
  writeTextFile(path, table.concat(out, '\n') .. '\n')
  incidentsDirty = false
  incidentWroteAt = st.t
end

local function pctStr(kmh)
  if kmh <= 0 then return '0.0' end
  if kmh >= 100 then return '100.0' end
  return string.format('%.1f', kmh)
end

local function writeField(n, force)
  if not force and not fieldDirty then return end
  if not force and st.t - fieldWroteAt < FIELD_WRITE_GAP then return end
  local path = resolveOutPaths()
  if not path then return end
  local out = { '[FIELD]', 'COUNT=' .. tostring(n) }
  for i = 0, n - 1 do
    local peak = fieldPeak[i]
    if peak then
      out[#out + 1] = i .. '_INDEX=' .. i
      out[#out + 1] = i .. '_MODEL=' .. carModel(i)
      out[#out + 1] = i .. '_NAME=' .. driverName(i)
      out[#out + 1] = i .. '_FRONT=' .. pctStr(peak[1])
      out[#out + 1] = i .. '_REAR=' .. pctStr(peak[2])
      out[#out + 1] = i .. '_LEFT=' .. pctStr(peak[3])
      out[#out + 1] = i .. '_RIGHT=' .. pctStr(peak[4])
      out[#out + 1] = i .. '_CRASH=' .. (fieldCrashed[i] and '1' or '0')
    end
  end
  writeTextFile(path, table.concat(out, '\n') .. '\n')
  fieldDirty = false
  fieldWroteAt = st.t
end

local ZONE = { 'FRONT', 'REAR', 'LEFT', 'RIGHT' }

local function scanFieldAndContacts(player, force)
  local newSession = (fieldGen ~= st.fieldGen)
  if newSession then
    fieldGen = st.fieldGen
    fieldPeak = {}
    fieldBase = {}
    fieldCrashed = {}
    incidents = {}
    lastBody = {}
    carModelCache = {}
    driverNameCache = {}
    fieldDirty = true
    incidentsDirty = true
    force = true
  end

  if not force and st.t - lastScanAt < SCAN_GAP then
    if incidentsDirty and st.t - incidentWroteAt >= INCIDENT_WRITE_GAP then writeIncidents(false) end
    return
  end
  lastScanAt = st.t

  local n = carCount()
  for i = 0, n - 1 do
    carsBuf[i] = carOf(i, player)
  end

  for i = 0, n - 1 do
    local c = carsBuf[i]
    if c and c.damage then
      local b1 = num(c.damage[0], 0)
      local b2 = num(c.damage[1], 0)
      local b3 = num(c.damage[2], 0)
      local b4 = num(c.damage[3], 0)

      -- 1. Contact attribution (compare against previous scan)
      local prev = lastBody[i]
      if prev then
        local r1, r2, r3, r4 = b1 - prev[1], b2 - prev[2], b3 - prev[3], b4 - prev[4]
        if r1 >= CRASH_KMH or r2 >= CRASH_KMH or r3 >= CRASH_KMH or r4 >= CRASH_KMH then
          local best, bestD2 = -1, CONTACT_RANGE_SQ
          for j = 0, n - 1 do
            if j ~= i then
              local d2 = distSqM(c, carsBuf[j])
              if d2 < bestD2 then best, bestD2 = j, d2 end
            end
          end
          if best >= 0 then
            local other = carsBuf[best]
            local dist = math.sqrt(bestD2)
            local vName = driverName(i)
            local oName = driverName(best)
            local vPos = math.floor(num(c.racePosition, 0))
            local oPos = math.floor(num(other and other.racePosition, 0))
            local behind = otherBehind(c, other)
            local swerve = otherSwerved(c, other)
            local oBrake = clamp(num(other and other.brake, 0), 0, 1)
            local vBrake = clamp(num(c.brake, 0), 0, 1)
            local oKmh = math.max(0, num(other and other.speedKmh, 0))
            local vKmh = math.max(0, num(c.speedKmh, 0))
            local lap = math.floor(num(c.lapCount, 0))
            local rises = { r1, r2, r3, r4 }
            for k = 1, 4 do
              if rises[k] >= CRASH_KMH then
                incidents[#incidents + 1] = {
                  victim = i,
                  victimName = vName,
                  zone = ZONE[k],
                  kmh = rises[k],
                  other = best,
                  otherName = oName,
                  dist = dist,
                  victimPos = vPos,
                  otherPos = oPos,
                  otherBehind = behind,
                  otherSwerve = swerve,
                  otherBrake = oBrake,
                  victimBrake = vBrake,
                  otherSpeedKmh = oKmh,
                  victimSpeedKmh = vKmh,
                  lap = lap
                }
                incidentsDirty = true
              end
            end
          end
        end
        prev[1], prev[2], prev[3], prev[4] = b1, b2, b3, b4
      else
        lastBody[i] = { b1, b2, b3, b4 }
      end

      -- 2. Field peak damage tracking
      local base = fieldBase[i]
      if not base then
        base = { b1, b2, b3, b4 }
        fieldBase[i] = base
        fieldDirty = true
      end
      local peak = fieldPeak[i]
      if not peak then
        peak = { b1, b2, b3, b4 }
        fieldPeak[i] = peak
        fieldDirty = true
      else
        if b1 > peak[1] then peak[1] = b1; fieldDirty = true end
        if b2 > peak[2] then peak[2] = b2; fieldDirty = true end
        if b3 > peak[3] then peak[3] = b3; fieldDirty = true end
        if b4 > peak[4] then peak[4] = b4; fieldDirty = true end
      end
      if not fieldCrashed[i] then
        if peak[1] > base[1] + CRASH_KMH or peak[2] > base[2] + CRASH_KMH or peak[3] > base[3] + CRASH_KMH or peak[4] > base[4] + CRASH_KMH then
          fieldCrashed[i] = true
          fieldDirty = true
        end
      end
    end
  end

  if newSession then writeIncidents(true) else writeIncidents(force) end
  writeField(n, force)
end

local suspRepairedBuf = { false, false, false, false }

function script.update(dt)
  apexEnforceIdealLine(dt) -- practice-only ideal line (defined at the end of this file)
  apexLoadCareerSetup(dt) -- load the Apex career setup once (defined at the end of this file)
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
  for w = 1, 4 do
    suspRepairedBuf[w] = false
    if not st.suspSearch[w] then
      local v = num(car.suspensionDamage[w - 1], 0)
      if v > st.peakSusp[w] then st.peakSusp[w] = v elseif v < st.peakSusp[w] - SUSP_EPS then suspRepairedBuf[w] = true end
    end
  end

  scanFieldAndContacts(car, st.fieldForce == true)
  st.fieldForce = false
  if st.t - st.lastApply < REAPPLY_GAP then return end
  local did = false
  if repaired then setBody(st.peakBody); did = true end
  if engineRepaired then pcall(physics.setCarEngineLife, 0, st.minEngine); did = true end
  for w = 1, 4 do if suspRepairedBuf[w] then startSusp(w, st.peakSusp[w]); did = true end end
  if did then st.lastApply = st.t; st.reapplies = st.reapplies + 1 end
end

function script.shutdown()
  local car = ac.getCar(0)
  if car then scanFieldAndContacts(car, true) end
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

-- ───────────────────────────── Practice-only ideal line
-- Request: "ensure the ideal line is only ever turned on in practice sessions and isnt shown during qualifying or races".
-- Apex stamps cfg\extension\apex_damage.ini before AC starts: APEX_IDEAL_SESSION=1, IDEAL_LINE (1 = practice / Free Roam,
-- 0 = qualifying, race, stage, hotlap, time attack), PRACTICE_IDEAL_LINE (the player's practice choice) and SESSION.
-- Content Manager rewrites assists.ini from its preset ("Pro + Ideal Line") on every launch, which turns the line back on even
-- when race.ini says IDEAL_LINE=0, so in a non-practice Apex session this keeps it off (also if Ctrl+I is pressed).
-- Without the stamp (a session started outside Apex) the session type decides: Qualify, Race, Hotlap and Time Attack keep it off.
-- CSP API: physics.setAssists({ idealLine = false }) (0.3.0-preview254), ac.getAssists().idealLine, ac.getSim().raceSessionType
-- (ac.SessionType: Practice 1, Qualify 2, Race 3, Hotlap 4, TimeAttack 5). Every call is guarded so older CSP cannot crash.
local idealRule = { apex = false, allowed = nil, practicePref = true, session = '' }
local idealAppliedPractice = false
local idealNextCheck = 0

local function idealStatePath()
  local ok, user = pcall(ac.getFolder, ac.FolderID.ExtCfgUser)
  if ok and type(user) == 'string' and user ~= '' then return user .. '\\' .. STATE_NAME end
  return ac.dirname() .. '\\' .. STATE_NAME
end

local function loadIdealRule()
  idealRule.apex, idealRule.allowed, idealRule.practicePref, idealRule.session = false, nil, true, ''
  idealAppliedPractice = false
  idealNextCheck = 0
  local p = idealStatePath()
  if not io.fileExists(p) then return end
  local ok, ini = pcall(ac.INIConfig.load, p)
  if not ok or not ini then return end
  local function get(k, d)
    local okg, v = pcall(function() return ini:get('APEX_DAMAGE', k, d) end)
    if not okg or v == nil then return d end
    return v
  end
  if num(get('APEX_IDEAL_SESSION', -1), -1) ~= 1 then return end
  idealRule.apex = true
  idealRule.session = tostring(get('SESSION', '') or ''):lower()
  idealRule.practicePref = num(get('PRACTICE_IDEAL_LINE', 1), 1) == 1
  local v = num(get('IDEAL_LINE', -1), -1)
  if v == 0 or v == 1 then idealRule.allowed = v == 1
  elseif idealRule.session ~= '' then idealRule.allowed = idealRule.session == 'practice' or idealRule.session == 'freeroam' end
end

-- true = the line may be on (practice), false = keep it off, nil = leave the player's assists alone
local function idealLineAllowedNow()
  if idealRule.apex and idealRule.allowed ~= nil then return idealRule.allowed end
  local ok, sim = pcall(ac.getSim)
  if not ok or not sim then return nil end
  if sim.isOnlineRace or sim.isReplayActive then return nil end
  local t = tonumber(sim.raceSessionType)
  if t == 2 or t == 3 or t == 4 or t == 5 then return false end
  return nil
end

local function idealLineIsOn()
  if type(ac.getAssists) ~= 'function' then return nil end
  local ok, a = pcall(ac.getAssists)
  if ok and type(a) == 'table' then return a.idealLine == true end
  return nil
end

local function setIdealLine(on)
  if physics and type(physics.setAssists) == 'function' then
    pcall(physics.setAssists, { idealLine = on })
  end
end

function apexEnforceIdealLine(dt)
  local allowed = idealLineAllowedNow()
  if allowed == false then
    idealNextCheck = idealNextCheck - (dt or 0)
    if idealNextCheck > 0 then return end
    idealNextCheck = 0.25
    if idealLineIsOn() ~= false then setIdealLine(false) end
  elseif allowed == true and idealRule.apex and not idealAppliedPractice then
    -- practice: put the player's practice choice back once (a previous qualifying / race may have forced it off), then leave it to them
    idealAppliedPractice = true
    if idealRule.practicePref and idealLineIsOn() ~= true then setIdealLine(true) end
  end
end

loadIdealRule()
ac.onSessionStart(function () loadIdealRule() end)

-- ----------------------------- Apex career setup load
-- The career setup is written by Apex to Documents\Assetto Corsa\setups\<car>\<track>[\<layout>]\apex_career.ini
-- (and ...\generic\apex_career.ini) and named in race.ini CAR_0 SETUP. Content Manager does not always hand that file to AC,
-- so shortly after an Apex-launched session starts the file is loaded once with ac.loadSetup.
-- CSP lua-sdk (ac_apps/lib.lua): ac.loadSetup(setupFilename) -- "Absolute path, or path relative to
-- Documents\Assetto Corsa\setups\<car ID>". "Works only from setup menu, and only if setup is not fixed."
-- Only Apex-launched sessions (the same APEX_IDEAL_SESSION=1 stamp apexEnforceIdealLine uses), never when sim.fixedSetup.
-- Loaded once; never reapplied, so later setup changes made by the player are left alone.
local careerSetup = { done = false, t = 0, tries = 0, loaded = false }
local CAREER_SETUP_DELAY = 1.0   -- s after the session starts before the first attempt
local CAREER_SETUP_RETRY = 1.0   -- s between attempts while AC is not ready yet
local CAREER_SETUP_TRIES = 5     -- give up after this many attempts

local function careerSetupCandidates()
  local out = {}
  local ok, root = pcall(ac.getFolder, ac.FolderID.UserSetups)
  if not ok or type(root) ~= 'string' or root == '' then return out end
  local okc, car = pcall(ac.getCarID, 0)
  if not okc or type(car) ~= 'string' or car == '' then return out end
  local base = root .. '\\' .. car .. '\\'
  local okt, track = pcall(ac.getTrackID)
  local okl, layout = pcall(ac.getTrackLayout)
  if okt and type(track) == 'string' and track ~= '' then
    if okl and type(layout) == 'string' and layout ~= '' then out[#out + 1] = base .. track .. '\\' .. layout .. '\\apex_career.ini' end
    out[#out + 1] = base .. track .. '\\apex_career.ini'
  end
  out[#out + 1] = base .. 'generic\\apex_career.ini'
  return out
end

-- Showroom-controlled settings in apex_career.ini: TYRES, CAMBER_*, ride height keys and WING_*.
local function careerSetupControlled(key)
  return key == 'TYRES' or key:sub(1, 7) == 'CAMBER_' or key:sub(1, 5) == 'WING_'
    or key:sub(1, 11) == 'ROD_LENGTH_' or key:sub(1, 7) == 'HEIGHT_' or key:sub(1, 12) == 'RIDE_HEIGHT'
end

function careerSetupWanted(text)
  local out, sec = {}, nil
  for line in (text .. '\n'):gmatch('([^\r\n]*)\r?\n') do
    local s = line:match('^%s*(.-)%s*$')
    local name = s:match('^%[([^%]]+)%]$')
    if name then sec = name
    elseif sec and careerSetupControlled(sec) and s:sub(1, 6) == 'VALUE=' then
      local v = tonumber(s:sub(7))
      if v then out[#out + 1] = { key = sec, value = math.floor(v + 0.5) } end
      sec = nil
    end
  end
  return out
end

local function loadCareerSetupFile()
  careerSetup.text, careerSetup.path, careerSetup.wanted = nil, nil, nil
  if not idealRule.apex then return end
  for _, p in ipairs(careerSetupCandidates()) do
    if io.fileExists(p) then
      local okRead, text = pcall(io.load, p)
      if okRead and type(text) == 'string' and text ~= '' then
        careerSetup.text, careerSetup.path = text, p
        careerSetup.wanted = careerSetupWanted(text)
      end
      break
    end
  end
end

function apexLoadCareerSetup(dt)
  if careerSetup.done then return end
  if not idealRule.apex then careerSetup.done = true; return end
  local ok, sim = pcall(ac.getSim)
  if ok and sim then
    if sim.fixedSetup or sim.isOnlineRace or sim.isReplayActive then careerSetup.done = true; return end
  end
  careerSetup.t = careerSetup.t + (dt or 0)
  if careerSetup.t < CAREER_SETUP_DELAY then return end
  careerSetup.t = CAREER_SETUP_DELAY - CAREER_SETUP_RETRY
  careerSetup.tries = careerSetup.tries + 1
  local lastTry = careerSetup.tries >= CAREER_SETUP_TRIES

  -- The setup file was read once at session load. The update loop only applies it.
  if not careerSetup.text then
    if lastTry then careerSetup.done = true; pcall(ac.log, 'Apex career setup: no apex_career.ini found') end
    return
  end

  -- Hand the file to AC once (covers everything AC applies from a setup file).
  if not careerSetup.loaded then
    if type(ac.loadSetup) == 'function' then
      local okLoad, loaded = pcall(ac.loadSetup, careerSetup.path)
      careerSetup.loadResult = okLoad and loaded ~= false
    else
      careerSetup.loadResult = false
    end
    careerSetup.loaded = true
  end

  -- Then set the showroom-controlled items through the setup spinners and read them back.
  local editable = true
  if type(ac.isSetupAvailableToEdit) == 'function' then
    local okE, e = pcall(ac.isSetupAvailableToEdit)
    if okE and e == false then editable = false end
  end
  local canSpin = type(ac.getSetupSpinners) == 'function' and type(ac.setSetupSpinnerValue) == 'function' and type(ac.getSetupSpinnerValue) == 'function'
  local pending = false
  local report = {}
  if canSpin and editable then
    local okList, list = pcall(ac.getSetupSpinners)
    local spinners = {}
    if okList and type(list) == 'table' then
      for _, sp in ipairs(list) do if type(sp) == 'table' and type(sp.name) == 'string' then spinners[sp.name] = sp end end
    end
    if not okList or type(list) ~= 'table' or #list == 0 then pending = true end
    for _, w in ipairs(careerSetup.wanted) do
      local sp = spinners[w.key]
      if w.key == 'TYRES' and not sp then
        report[#report + 1] = 'TYRES=' .. w.value .. ' (no spinner, left to ac.loadSetup)'
      elseif not sp then
        report[#report + 1] = w.key .. '=' .. w.value .. ' (not on this car)'
      elseif sp.readOnly then
        report[#report + 1] = w.key .. '=' .. w.value .. ' (read-only)'
      else
        local target = w.value
        if type(sp.min) == 'number' and target < sp.min then target = sp.min end
        if type(sp.max) == 'number' and target > sp.max then target = sp.max end
        local okSet, set = pcall(ac.setSetupSpinnerValue, w.key, target)
        local okGet, got = pcall(ac.getSetupSpinnerValue, w.key, -999999)
        if not okSet or set == false then pending = true end
        local status = (okGet and got == target) and 'ok' or 'mismatch'
        if not okSet or set == false then status = 'not editable' end
        report[#report + 1] = w.key .. ' want ' .. w.value .. (target ~= w.value and (' clamped ' .. target) or '') .. ' got ' .. tostring(got) .. ' ' .. status
      end
    end
  elseif canSpin then
    pending = true
  end

  if pending and not lastTry then return end
  careerSetup.done = true
  pcall(ac.log, 'Apex career setup: ' .. tostring(careerSetup.path) .. ' loadSetup=' .. tostring(careerSetup.loadResult)
    .. (canSpin and '' or ' (setup spinners unavailable)') .. (pending and ' (gave up waiting for editable spinners)' or '')
    .. (#report > 0 and (' | ' .. table.concat(report, '; ')) or ' | no showroom settings in file'))
end

loadCareerSetupFile()
ac.onSessionStart(function ()
  careerSetup.done, careerSetup.t, careerSetup.tries, careerSetup.loaded, careerSetup.text, careerSetup.path, careerSetup.wanted = false, 0, 0, false, nil, nil, nil
  loadCareerSetupFile()
end)
