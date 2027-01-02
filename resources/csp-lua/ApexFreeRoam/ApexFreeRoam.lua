-- Apex Free Roam (Apex Career Sim)
-- Installed into <AC>/apps/lua/ApexFreeRoam by Apex Career Sim.
-- Runs in the background ([CORE] LAZY = NONE) during Free Roam sessions when ENABLED=1 in
-- Documents/Assetto Corsa/cfg/extension/apex_freeroam.ini.
--
-- Features (all driven by real in-game telemetry — no fabricated coordinates):
--   * Map exploration: records unique 500 m x 500 m world sectors ("gx,gz") visited by car 0.
--   * Clean-drive contact: listens to ac.onCarCollision and monitors car.damage[0..3].
--   * Auto rolling runs: times the fastest continuous 1 km and 3 km segments along your own route.
--   * Player-placed zones (saved per map in apex_freeroam_zones.ini):
--       - Speed Trap gate at current position (triggers within 18 m radius)
--       - Average-Speed Zone (Start -> End)
--       - Point-to-Point Timed Run (Start -> Finish)
--   * Writes Documents/Assetto Corsa/out/apex_freeroam_session.json every 2 s and on shutdown.

local STATE_NAME = 'apex_freeroam.ini'
local ZONES_NAME = 'apex_freeroam_zones.ini'
local OUT_NAME = 'apex_freeroam_session.json'
local GATE_RADIUS_M = 18.0
local FLUSH_EVERY = 2.0
local SAMPLE_STEP_M = 25.0

local cfg = {
  loaded = false,
  enabled = false,
  sessionId = '',
  mapFolder = '',
  carModel = '',
  sectorSize = 500,
  rivalTargetSec = 0,
  rivalDistanceM = 0
}

local st = {
  metres = 0,
  peakKmh = 0,
  collisions = 0,
  maxDamage = 0,
  sectors = {},
  sectorCount = 0,
  best1kmSec = nil,
  best3kmSec = nil,
  samples = {},
  lastSampleDist = 0,
  lastPos = nil,
  lastFlush = 0,
  elapsed = 0,
  zones = {},       -- array of { id, name, kind, x1, z1, x2, z2, distM }
  zoneHits = {},    -- map id -> { id, name, kind, value, distanceM }
  zoneCooldown = {},
  activeAvg = nil,  -- { zone, startT, startDist }
  activeP2p = nil,  -- { zone, startT }
  pendingStart = nil, -- { kind, x, z, dist }
  statusMsg = 'Ready'
}

local function num(v, d)
  v = tonumber(v)
  if v == nil or v ~= v then return d end
  return v
end

local function extCfgDir()
  local ok, dir = pcall(ac.getFolder, ac.FolderID.ExtCfgUser)
  if ok and type(dir) == 'string' and dir ~= '' then return dir end
  return ac.dirname()
end

local function outFilePath()
  local ok, docs = pcall(ac.getFolder, ac.FolderID.ACDocuments)
  if ok and type(docs) == 'string' and docs ~= '' then
    return docs .. '\\out\\' .. OUT_NAME
  end
  return ac.dirname() .. '\\' .. OUT_NAME
end

local function zonesFilePath()
  return extCfgDir() .. '\\' .. ZONES_NAME
end

local function stateFilePath()
  return extCfgDir() .. '\\' .. STATE_NAME
end

local function jsonEscape(s)
  s = tostring(s or '')
  s = s:gsub('\\', '\\\\'):gsub('"', '\\"'):gsub('\n', '\\n'):gsub('\r', '')
  return '"' .. s .. '"'
end

local function dist2d(ax, az, bx, bz)
  local dx = ax - bx
  local dz = az - bz
  return math.sqrt(dx * dx + dz * dz)
end

local function loadConfig()
  cfg.loaded = false
  cfg.enabled = false
  local p = stateFilePath()
  if not io.fileExists(p) then return end
  local ok, ini = pcall(ac.INIConfig.load, p)
  if not ok or not ini then return end
  local S = 'APEX_FREEROAM'
  cfg.loaded = true
  cfg.enabled = num(ini:get(S, 'ENABLED', 0), 0) == 1
  cfg.sessionId = tostring(ini:get(S, 'SESSION_ID', '') or '')
  cfg.mapFolder = tostring(ini:get(S, 'MAP_FOLDER', '') or ''):lower()
  cfg.carModel = tostring(ini:get(S, 'CAR_MODEL', '') or ''):lower()
  cfg.sectorSize = math.max(100, num(ini:get(S, 'SECTOR_SIZE_M', 500), 500))
  cfg.rivalTargetSec = num(ini:get(S, 'RIVAL_TARGET_SEC', 0), 0)
  cfg.rivalDistanceM = num(ini:get(S, 'RIVAL_DISTANCE_M', 0), 0)
end

local function loadZones()
  st.zones = {}
  local p = zonesFilePath()
  if not io.fileExists(p) then return end
  local ok, ini = pcall(ac.INIConfig.load, p)
  if not ok or not ini then return end
  local mapKey = cfg.mapFolder
  if mapKey == '' then return end
  local count = num(ini:get('MAP_' .. mapKey, 'COUNT', 0), 0)
  for i = 1, count do
    local sec = 'ZONE_' .. mapKey .. '_' .. tostring(i)
    local kind = tostring(ini:get(sec, 'KIND', '') or '')
    local id = tostring(ini:get(sec, 'ID', '') or '')
    local name = tostring(ini:get(sec, 'NAME', id) or id)
    if (kind == 'speedtrap' or kind == 'avgspeed' or kind == 'p2p') and id ~= '' then
      st.zones[#st.zones + 1] = {
        id = id,
        name = name,
        kind = kind,
        x1 = num(ini:get(sec, 'X1', 0), 0),
        z1 = num(ini:get(sec, 'Z1', 0), 0),
        x2 = num(ini:get(sec, 'X2', 0), 0),
        z2 = num(ini:get(sec, 'Z2', 0), 0),
        distM = num(ini:get(sec, 'DIST_M', 0), 0)
      }
    end
  end
end

local function saveZones()
  local mapKey = cfg.mapFolder
  if mapKey == '' then return end
  local p = zonesFilePath()
  local lines = {}
  lines[#lines + 1] = '[MAP_' .. mapKey .. ']'
  lines[#lines + 1] = 'COUNT=' .. tostring(#st.zones)
  for i = 1, #st.zones do
    local z = st.zones[i]
    lines[#lines + 1] = ''
    lines[#lines + 1] = '[ZONE_' .. mapKey .. '_' .. tostring(i) .. ']'
    lines[#lines + 1] = 'ID=' .. z.id
    lines[#lines + 1] = 'NAME=' .. z.name
    lines[#lines + 1] = 'KIND=' .. z.kind
    lines[#lines + 1] = string.format('X1=%.2f', z.x1)
    lines[#lines + 1] = string.format('Z1=%.2f', z.z1)
    lines[#lines + 1] = string.format('X2=%.2f', z.x2)
    lines[#lines + 1] = string.format('Z2=%.2f', z.z2)
    lines[#lines + 1] = string.format('DIST_M=%.1f', z.distM or 0)
  end
  local f = io.open(p, 'w')
  if f then
    f:write(table.concat(lines, '\n') .. '\n')
    f:close()
  end
end

local function flushTelemetry()
  if not cfg.enabled then return end
  local secList = {}
  for k, _ in pairs(st.sectors) do
    secList[#secList + 1] = jsonEscape(k)
  end
  local hitList = {}
  for _, h in pairs(st.zoneHits) do
    hitList[#hitList + 1] = string.format(
      '{"id":%s,"name":%s,"kind":%s,"value":%.2f,"distanceM":%.1f}',
      jsonEscape(h.id), jsonEscape(h.name), jsonEscape(h.kind), h.value, h.distanceM or 0
    )
  end
  local b1 = st.best1kmSec and string.format('%.2f', st.best1kmSec) or 'null'
  local b3 = st.best3kmSec and string.format('%.2f', st.best3kmSec) or 'null'
  local payload = string.format(
    '{"sessionId":%s,"mapFolder":%s,"metres":%.1f,"peakKmh":%.1f,"collisions":%d,"maxDamage":%.1f,"sectors":[%s],"best1kmSec":%s,"best3kmSec":%s,"zoneHits":[%s]}\n',
    jsonEscape(cfg.sessionId),
    jsonEscape(cfg.mapFolder),
    st.metres,
    st.peakKmh,
    st.collisions,
    st.maxDamage,
    table.concat(secList, ','),
    b1,
    b3,
    table.concat(hitList, ',')
  )
  local f = io.open(outFilePath(), 'w')
  if f then
    f:write(payload)
    f:close()
  end
end

local function recordZoneHit(z, val, distM)
  local prev = st.zoneHits[z.id]
  local better = not prev or (z.kind == 'p2p' and val < prev.value) or (z.kind ~= 'p2p' and val > prev.value)
  if better then
    st.zoneHits[z.id] = { id = z.id, name = z.name, kind = z.kind, value = val, distanceM = distM or z.distM or 0 }
  end
end

local function updateRollingRuns(nowT)
  if st.metres - st.lastSampleDist < SAMPLE_STEP_M then return end
  st.lastSampleDist = st.metres
  st.samples[#st.samples + 1] = { d = st.metres, t = nowT }
  -- keep last 4000 m of samples
  while #st.samples > 2 and (st.metres - st.samples[1].d) > 4000 do
    table.remove(st.samples, 1)
  end
  for i = #st.samples - 1, 1, -1 do
    local s = st.samples[i]
    local dd = st.metres - s.d
    local dt = nowT - s.t
    if dt > 1 then
      if dd >= 1000 and dd < 1060 then
        local scaled = dt * (1000 / dd)
        if not st.best1kmSec or scaled < st.best1kmSec then st.best1kmSec = scaled end
      elseif dd >= 3000 and dd < 3080 then
        local scaled = dt * (3000 / dd)
        if not st.best3kmSec or scaled < st.best3kmSec then st.best3kmSec = scaled end
      end
    end
  end
end

local function checkZones(car, nowT)
  local px, pz = car.position.x, car.position.z
  local spd = car.speedKmh or 0
  for i = 1, #st.zones do
    local z = st.zones[i]
    local cd = st.zoneCooldown[z.id] or 0
    if z.kind == 'speedtrap' then
      if nowT > cd and dist2d(px, pz, z.x1, z.z1) <= GATE_RADIUS_M and spd > 20 then
        st.zoneCooldown[z.id] = nowT + 8.0
        recordZoneHit(z, spd, 0)
        st.statusMsg = string.format('%s: %.0f km/h', z.name, spd)
      end
    elseif z.kind == 'avgspeed' then
      if not st.activeAvg and nowT > cd and dist2d(px, pz, z.x1, z.z1) <= GATE_RADIUS_M and spd > 15 then
        st.activeAvg = { zone = z, startT = nowT, startDist = st.metres }
        st.statusMsg = 'Avg speed started: ' .. z.name
      elseif st.activeAvg and st.activeAvg.zone.id == z.id and dist2d(px, pz, z.x2, z.z2) <= GATE_RADIUS_M then
        local dt = nowT - st.activeAvg.startT
        local dd = math.max(z.distM or 0, st.metres - st.activeAvg.startDist)
        if dt > 2 and dd > 100 then
          local avgKmh = (dd / dt) * 3.6
          recordZoneHit(z, avgKmh, dd)
          st.statusMsg = string.format('%s: %.1f km/h avg', z.name, avgKmh)
        end
        st.zoneCooldown[z.id] = nowT + 8.0
        st.activeAvg = nil
      end
    elseif z.kind == 'p2p' then
      if not st.activeP2p and nowT > cd and dist2d(px, pz, z.x1, z.z1) <= GATE_RADIUS_M and spd > 10 then
        st.activeP2p = { zone = z, startT = nowT }
        st.statusMsg = 'Timed run started: ' .. z.name
      elseif st.activeP2p and st.activeP2p.zone.id == z.id and dist2d(px, pz, z.x2, z.z2) <= GATE_RADIUS_M then
        local dt = nowT - st.activeP2p.startT
        if dt > 2 then
          recordZoneHit(z, dt, z.distM)
          st.statusMsg = string.format('%s: %.2f s', z.name, dt)
        end
        st.zoneCooldown[z.id] = nowT + 8.0
        st.activeP2p = nil
      end
    end
  end
end

loadConfig()
if cfg.enabled then
  loadZones()
  if ac.onCarCollision then
    pcall(ac.onCarCollision, 0, function()
      st.collisions = st.collisions + 1
    end)
  end
end

function script.update(dt)
  if not cfg.enabled then return end
  local sim = ac.getSim()
  if not sim or sim.isPaused or sim.isReplayActive or sim.isOnlineRace then return end
  local car = ac.getCar(0)
  if not car or not car.position then return end

  st.elapsed = st.elapsed + (dt or 0)
  local spd = car.speedKmh or 0
  if spd > st.peakKmh and spd < 540 then st.peakKmh = spd end

  if car.damage then
    for i = 0, 3 do
      local d = tonumber(car.damage[i]) or 0
      if d > st.maxDamage then st.maxDamage = d end
    end
  end

  local px, pz = car.position.x, car.position.z
  if st.lastPos then
    local step = dist2d(px, pz, st.lastPos.x, st.lastPos.z)
    if step > 0 and step < 120 then
      st.metres = st.metres + step
    end
  end
  st.lastPos = { x = px, z = pz }

  local gx = math.floor(px / cfg.sectorSize)
  local gz = math.floor(pz / cfg.sectorSize)
  local sk = tostring(gx) .. ',' .. tostring(gz)
  if not st.sectors[sk] then
    st.sectors[sk] = true
    st.sectorCount = st.sectorCount + 1
  end

  updateRollingRuns(st.elapsed)
  checkZones(car, st.elapsed)

  if st.elapsed - st.lastFlush >= FLUSH_EVERY then
    st.lastFlush = st.elapsed
    flushTelemetry()
  end
end

function script.shutdown()
  flushTelemetry()
end

function windowMain()
  if not cfg.enabled then
    ui.text('Apex Free Roam is idle (launch Free Roam from Apex Career Sim).')
    return
  end
  local car = ac.getCar(0)
  ui.text(string.format('Distance: %.2f km  |  Sectors: %d', st.metres / 1000, st.sectorCount))
  ui.text(string.format('Peak: %.0f km/h  |  Contacts: %d', st.peakKmh, st.collisions))
  if st.best1kmSec then ui.text(string.format('Best 1 km sprint: %.1f s', st.best1kmSec)) end
  if st.best3kmSec then ui.text(string.format('Best 3 km run: %.1f s', st.best3kmSec)) end
  if cfg.rivalTargetSec > 0 then
    ui.text(string.format('Rival target (%.0f km): %.1f s', cfg.rivalDistanceM / 1000, cfg.rivalTargetSec))
  end
  ui.separator()
  ui.text(st.statusMsg)

  if car and car.position then
    local px, pz = car.position.x, car.position.z
    if ui.button('Place Speed Trap Here') then
      local idx = #st.zones + 1
      st.zones[idx] = { id = 'st_' .. tostring(idx), name = 'Speed Trap #' .. tostring(idx), kind = 'speedtrap', x1 = px, z1 = pz, x2 = 0, z2 = 0, distM = 0 }
      saveZones()
      st.statusMsg = 'Saved Speed Trap #' .. tostring(idx)
    end
    if not st.pendingStart then
      if ui.button('Start Avg-Speed Zone') then
        st.pendingStart = { kind = 'avgspeed', x = px, z = pz, dist = st.metres }
        st.statusMsg = 'Drive stretch, then click Finish Zone'
      end
      if ui.button('Start Point-to-Point Run') then
        st.pendingStart = { kind = 'p2p', x = px, z = pz, dist = st.metres }
        st.statusMsg = 'Drive route, then click Finish Zone'
      end
    else
      if ui.button('Finish ' .. (st.pendingStart.kind == 'p2p' and 'Point-to-Point' or 'Avg-Speed Zone')) then
        local idx = #st.zones + 1
        local d = math.max(100, st.metres - st.pendingStart.dist)
        local label = (st.pendingStart.kind == 'p2p' and 'Timed Run #' or 'Avg Speed #') .. tostring(idx)
        st.zones[idx] = {
          id = st.pendingStart.kind .. '_' .. tostring(idx),
          name = label,
          kind = st.pendingStart.kind,
          x1 = st.pendingStart.x,
          z1 = st.pendingStart.z,
          x2 = px,
          z2 = pz,
          distM = d
        }
        st.pendingStart = nil
        saveZones()
        st.statusMsg = 'Saved ' .. label
      end
    end
  end
end
