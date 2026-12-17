
local appdir = arg[1]
local statefile = arg[2]
local car = { damage = { [0]=0,0,0,0,0 }, suspensionDamage = { [0]=0,0,0,0 }, engineLifeLeft = 1000 }
local calls = { body = 0, engine = 0, susp = 0, spinner = 0 }
function vec4(x,y,z,w) return { x=x,y=y,z=z,w=w } end
function rgbm(r,g,b,m) return {r,g,b,m} end
script = {}
physics = {
  allowed = function() return true end,
  setCarBodyDamage = function(i, v) calls.body = calls.body + 1; car.damage[0]=v.x; car.damage[1]=v.y; car.damage[2]=v.z; car.damage[3]=v.w end,
  setCarEngineLife = function(i, l) calls.engine = calls.engine + 1; car.engineLifeLeft = l end,
  setSuspensionDamage = function(i, w, kmh) calls.susp = calls.susp + 1; car.suspensionDamage[w] = math.min(1, (kmh/150)^1.3) end,
}
local spinners = { { name='REPAIR_BODY', type='repair', min=0, max=1, readOnly=false, value=1, values={1,1,1} }, { name='FUEL', type='fuel', min=0, max=100, readOnly=false, value=40, values={40,40,40} } }
local sessionCb
ac = {
  FolderID = { ExtCfgUser = 18 },
  getFolder = function() return appdir end,
  dirname = function() return appdir end,
  getCar = function() return car end,
  getCarID = function() return 'ks_peugeot_106' end,
  getSim = function() return { isOnlineRace=false, isReplayActive=false } end,
  onSessionStart = function(cb) sessionCb = cb end,
  getPitstopSpinners = function() return spinners end,
  setPitstopSpinnerValue = function(n, v, p) calls.spinner = calls.spinner + 1; for _, s in ipairs(spinners) do if s.name == n then s.values[p+1] = v end end; return true end,
  INIConfig = { load = function(p)
    p = p:gsub('\\', '/')
    local t = {}
    for line in io.lines(p) do local k, v = line:match('^%s*([%w_]+)%s*=%s*(.-)%s*$'); if k then t[k] = v end end
    return { get = function(self, s, k, d) local v = t[k]; if v == nil then return d end; if type(d) == 'number' then return tonumber(v) end; return v end }
  end },
}
io.fileExists = function(p) p = p:gsub('\\', '/'); local f = io.open(p, 'r'); if f then f:close(); return true end return false end
dofile(appdir .. '/ApexDamagePersist.lua')
local function run(n) for _ = 1, n do script.update(0.016) end end
run(60)  -- < 1.5 s: nothing yet
assert(calls.body == 0, 'applied too early')
run(60)
print(string.format('after load: body %.1f %.1f %.1f %.1f engine %.0f', car.damage[0], car.damage[1], car.damage[2], car.damage[3], car.engineLifeLeft))
assert(math.abs(car.damage[0] - 40) < 0.01 and math.abs(car.damage[2] - 25) < 0.01, 'garage body damage')
assert(math.abs(car.engineLifeLeft - 800) < 0.01, 'engine')
run(40)
print(string.format('susp %.3f %.3f %.3f %.3f', car.suspensionDamage[0], car.suspensionDamage[1], car.suspensionDamage[2], car.suspensionDamage[3]))
assert(math.abs(car.suspensionDamage[0] - 0.3) <= 0.021, 'susp FL calibrated')
assert(spinners[1].values[1] == 0 and spinners[1].values[3] == 0 and spinners[2].values[1] == 40, 'spinners: repair zeroed, fuel untouched')
local b0 = calls.body
run(100)
assert(calls.body == b0, 'no spam while damage matches')
-- new crash
car.damage[0] = 55
run(5)
-- pit repair
car.damage[0], car.damage[1], car.damage[2], car.damage[3] = 0, 0, 0, 0; car.engineLifeLeft = 1000; car.suspensionDamage[0] = 0
run(30)
print(string.format('after pit repair: body %.1f %.1f %.1f %.1f engine %.0f suspFL %.3f', car.damage[0], car.damage[1], car.damage[2], car.damage[3], car.engineLifeLeft, car.suspensionDamage[0]))
assert(math.abs(car.damage[0] - 55) < 0.01 and math.abs(car.damage[2] - 25) < 0.01, 're-applied peak body')
assert(math.abs(car.engineLifeLeft - 800) < 0.01, 're-applied engine')
assert(math.abs(car.suspensionDamage[0] - 0.3) <= 0.021, 're-applied susp')
-- ui renders without error
ui = { textColored = function() end, text = function() end, separator = function() end }
windowMain(0.016)
print('OK calls', calls.body, calls.engine, calls.susp, calls.spinner)
