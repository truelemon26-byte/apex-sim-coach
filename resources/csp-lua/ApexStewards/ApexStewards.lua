-- Apex Stewards (drive-19). Background CSP app. Logs contacts; never applies a penalty.
-- Batch-writes Documents/Assetto Corsa/out/apex_stewards.jsonl every 2 seconds and on session end.
-- Collision: ac.onCarCollision. Other car: ac.getCar(i).collidedWith. Closing speed from the two velocities.

local LOG_NAME = 'apex_stewards.jsonl'
local FLUSH_EVERY = 2.0
local OFFTRACK_HOLD = 2.0
local MIN_CLOSING = 15

local buf = {}
local lastFlush = 0
local offUntil = {}
local seen = {}

local function logPath()
  local ok, docs = pcall(ac.getFolder, ac.FolderID.ACDocuments)
  if ok and type(docs) == 'string' and docs ~= '' then return docs .. '\\out\\' .. LOG_NAME end
  return ac.dirname() .. '\\' .. LOG_NAME
end

local function flush()
  if #buf == 0 then return end
  local path = logPath()
  local f = io.open(path, 'a')
  if not f then return end
  for i = 1, #buf do f:write(buf[i] .. '\n') end
  f:close()
  buf = {}
end

local function offTrack(car)
  if not car then return false end
  local ok, tc = pcall(ac.worldCoordinateToTrack, car.position)
  if not ok or not tc then return false end
  return math.abs(tc.x) > 1.05
end

local function closingKmh(a, b)
  if not a or not b or not a.velocity or not b.velocity or not a.position or not b.position then return 0 end
  local dx = b.position.x - a.position.x
  local dy = b.position.y - a.position.y
  local dz = b.position.z - a.position.z
  local dist = math.sqrt(dx * dx + dy * dy + dz * dz)
  if dist < 0.05 then return math.abs((a.speedKmh or 0) - (b.speedKmh or 0)) end
  local rvx = (a.velocity.x or 0) - (b.velocity.x or 0)
  local rvy = (a.velocity.y or 0) - (b.velocity.y or 0)
  local rvz = (a.velocity.z or 0) - (b.velocity.z or 0)
  local closing = (rvx * dx + rvy * dy + rvz * dz) / dist
  return math.max(0, closing * 3.6)
end

local function note(carIndex)
  local car = ac.getCar(carIndex)
  if not car then return end
  local other = tonumber(car.collidedWith) or 0
  if other <= 0 then return end
  local mate = ac.getCar(other)
  if not mate then return end
  local sim = ac.getSim()
  local now = sim.time or 0
  local key = math.min(carIndex, other) .. ':' .. math.max(carIndex, other) .. ':' .. math.floor(now * 2)
  if seen[key] then return end
  seen[key] = true
  local close = closingKmh(car, mate)
  if close < MIN_CLOSING then return end
  local lap = (car.lapCount or 0) + 1
  local line = string.format(
    '{"t":%.2f,"lap":%d,"car":%d,"other":%d,"speedKmh":%.1f,"otherSpeedKmh":%.1f,"closingKmh":%.1f,"offTrack":%s,"otherOffTrack":%s}',
    now, lap, carIndex, other, car.speedKmh or 0, mate.speedKmh or 0, close,
    (offUntil[carIndex] or 0) >= now and 'true' or 'false',
    (offUntil[other] or 0) >= now and 'true' or 'false'
  )
  buf[#buf + 1] = line
end

if ac.onCarCollision then
  ac.onCarCollision(-1, function(carIndex) pcall(note, carIndex) end)
end

function script.update(dt)
  local sim = ac.getSim()
  if not sim or sim.isReplayActive then return end
  local now = sim.time or 0
  local n = sim.carsCount or 0
  for i = 0, n - 1 do
    local car = ac.getCar(i)
    if car and offTrack(car) then offUntil[i] = now + OFFTRACK_HOLD end
  end
  if now - lastFlush >= FLUSH_EVERY then
    lastFlush = now
    flush()
  end
end

function script.onSessionEnd()
  flush()
end
