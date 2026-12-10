// Car Mechanics explainer content: what each system/setting does, how to diagnose with it, and
// where each sim exposes it. Written as starting-point guidance; exact numbers only where a sim
// maker publishes them (see recommend.ts → CITATIONS).

export type SystemGroup = 'Brakes' | 'Engine & electronics' | 'Drivetrain' | 'Tyres' | 'Alignment' | 'Suspension' | 'Aero' | 'Fuel'
export type DiagramKind = 'brake-bias' | 'brake-pressure' | 'brake-ducts' | 'engine-map' | 'fuel-map' | 'tc' | 'abs' | 'diff' | 'gearing'
  | 'tyre-pressure' | 'tyre-temp' | 'camber' | 'toe' | 'caster' | 'springs' | 'arb' | 'dampers' | 'ride-height' | 'wing' | 'splitter' | 'fuel-load'
export type SimKey = 'ac' | 'acc' | 'ams2' | 'iracing' | 'lmu' | 'f1' | 'gt7'

export interface Symptom { symptom: string; fix: string; why: string }
export interface MechSystem {
  id: string
  group: SystemGroup
  name: string
  short: string
  what: string
  how: string[]
  more: string
  less: string
  diagram: DiagramKind
  symptoms: Symptom[]
  sims: Partial<Record<SimKey, string>>
  tip: string
  /** Programme weeks this deep-dive supports (Academy progression). */
  academy: string[]
}

export const SIM_LABEL: Record<SimKey, string> = { ac: 'Assetto Corsa', acc: 'ACC', ams2: 'AMS2', iracing: 'iRacing', lmu: 'LMU / rF2', f1: 'F1 games', gt7: 'GT7' }

export const SYSTEMS: MechSystem[] = [
  {
    id: 'brake-bias', group: 'Brakes', name: 'Brake bias', short: 'How braking force is split front to rear',
    what: 'Brake bias sets what share of the total braking force goes to the front axle. Under braking weight moves forward, so the fronts can take more — but too much and they lock first; too little and the rears lock and the car tries to swap ends.',
    how: ['Shown as % front (e.g. a higher number = more front brake).', 'Weight transfer under braking loads the fronts, which is why bias is always front-heavy.', 'Moving bias rearward helps the car rotate on entry; moving it forward makes it stable but lazy to turn.'],
    more: 'More front: stable under braking, fronts lock first, understeer on entry.', less: 'More rear: car rotates on entry, rears can lock, snap oversteer risk.',
    diagram: 'brake-bias',
    symptoms: [
      { symptom: 'Front lock-ups into slow corners', fix: 'Move bias rearward 0.5–1% at a time', why: 'Less load on the fronts means they reach the limit later.' },
      { symptom: 'Rear steps out under braking / unstable on entry', fix: 'Move bias forward 0.5–1%', why: 'Rears are locking or near the limit while the car is light at the back.' },
      { symptom: 'Understeer on turn-in while still braking', fix: 'Move bias rearward slightly, or release the brake more progressively', why: 'Fronts are saturated with braking and have no grip left to turn.' }
    ],
    sims: { ac: 'Setup → Brakes: front bias %. Many cars allow in-car changes with the bias keys.', acc: 'Setup → Mechanical Grip: Brake Bias. Adjustable in the car on the move.', ams2: 'Setup → Brakes: brake balance; also adjustable in the car (ICM).', iracing: 'Garage → Chassis → brakes/in-car dials: brake pressure bias; adjustable from the black box.', lmu: 'Garage → Brakes: brake bias (plus brake migration on some prototypes); in-car keys.', f1: 'Setup → Brakes: front brake bias; adjustable on the MFD.', gt7: 'Brake Balance Controller in the quick menu (front/rear, −5 to +5).' },
    tip: 'Change bias for the corner that matters most — the heaviest stop on the lap — and accept a small compromise elsewhere.',
    academy: ['m3w3', 'm4w1', 'm8w3']
  },
  {
    id: 'brake-pressure', group: 'Brakes', name: 'Brake pressure / power', short: 'How much force full pedal makes',
    what: 'Brake pressure scales how much braking force 100% pedal produces. Lower pressure makes the pedal easier to modulate and harder to lock; higher pressure gives more stopping power but a narrower window before lock-up.',
    how: ['Expressed as % of maximum system pressure.', 'With a load-cell pedal, set it so you reach the limit around 80–90% of your comfortable foot force.', 'It changes pedal feel, not the car\'s maximum grip.'],
    more: 'Higher: shorter stops if you can modulate, easy to lock.', less: 'Lower: easier to modulate, may not reach full deceleration.',
    diagram: 'brake-pressure',
    symptoms: [
      { symptom: 'Locking up at the very start of the stop', fix: 'Reduce brake pressure a few % (or raise ABS)', why: 'The initial spike exceeds the tyres\' grip before load has transferred.' },
      { symptom: 'Can\'t reach the limit even at full pedal', fix: 'Increase brake pressure', why: 'The system is capped below what the tyres can take.' },
      { symptom: 'Pedal feels on/off — hard to trail-brake smoothly', fix: 'Lower brake pressure slightly', why: 'The same pedal movement then changes braking force less, so releasing the brake into the corner is easier to control.' }
    ],
    sims: { ac: 'Setup → Brakes: brake power %.', acc: 'Setup → Mechanical Grip: Brake Power.', ams2: 'Setup → Brakes: brake pressure.', iracing: 'Varies per car — some expose brake pressure / master cylinder sizes.', lmu: 'Garage → Brakes: brake pressure.', f1: 'Setup → Brakes: brake pressure.', gt7: 'Not adjustable; use pedal calibration instead.' },
    tip: 'Set pressure to suit your pedals first, then tune bias — not the other way round.',
    academy: ['m3w1', 'm3w3']
  },
  {
    id: 'brake-ducts', group: 'Brakes', name: 'Brake ducts', short: 'Cooling air to brakes (and tyres)',
    what: 'Brake ducts control how much cooling air reaches the brakes. Brakes and wheels heat the tyres, so ducts are also a tool for tyre temperature. Bigger ducts cool more but cost a little aero drag in some sims.',
    how: ['Brakes have a working window: too cold = less bite; too hot = fade and wear.', 'Hot brakes radiate into the rim and raise tyre pressure.', 'Close ducts in cold weather or on tracks with few big stops.'],
    more: 'More open: cooler brakes and tyres, slight drag.', less: 'More closed: warmer brakes and tyres, risk of overheating on heavy-braking tracks.',
    diagram: 'brake-ducts',
    symptoms: [
      { symptom: 'Brakes fade late in a stint', fix: 'Open the brake ducts', why: 'Brake temperature is above the working window.' },
      { symptom: 'Fronts never reach pressure/temperature window', fix: 'Close the front brake ducts a step', why: 'More brake heat reaches the rim and tyre.' },
      { symptom: 'Front tyre pressures climb too high over a long stint', fix: 'Open the front brake ducts a step', why: 'Cooler brakes put less heat into the rims, so tyre temperature and pressure rise less.' }
    ],
    sims: { ac: 'Not in every car; some mods expose brake ducts.', acc: 'Setup → Aero: Brake Ducts front/rear.', ams2: 'Setup → Brakes: brake ducts.', iracing: 'Per car: brake duct / cooling settings where modelled.', lmu: 'Garage → Brakes: brake ducts.', f1: 'Not adjustable.', gt7: 'Not adjustable.' },
    tip: 'Watch tyre pressures when you change ducts — they move together.',
    academy: ['m9w1']
  },
  {
    id: 'engine-map', group: 'Engine & electronics', name: 'Engine map / calibration', short: 'How the engine delivers power',
    what: 'Engine maps change the throttle-to-torque curve and sometimes the power level. Aggressive maps give sharper response and more power; softer maps give smoother delivery for wet or low-grip corners, and often save fuel.',
    how: ['Map numbers mean different things per car — read the in-game description.', 'Smoother maps reduce wheelspin on corner exit.', 'In endurance racing maps are swapped to hit fuel targets.'],
    more: 'Aggressive: more response and power, harder to manage traction.', less: 'Smooth/economy: gentle delivery, saves fuel, slower on straights.',
    diagram: 'engine-map',
    symptoms: [
      { symptom: 'Wheelspin on slow exits in the wet', fix: 'Switch to a smoother/wet map', why: 'A softer torque curve is easier to feed in.' },
      { symptom: 'Need to save fuel to make the stint', fix: 'Run an economy map on straights or the whole stint', why: 'Less fuel per lap at the cost of some pace.' },
      { symptom: 'Snappy, hard-to-meter throttle at low speed', fix: 'Try a less aggressive map', why: 'A gentler throttle-to-torque curve makes small pedal movements give smaller torque changes.' }
    ],
    sims: { ac: 'Some cars have engine maps / power modes in-car.', acc: 'Setup → Electronics: ECU Map (meaning varies per car; shown in the description).', ams2: 'In-car ICM: engine map / mixture on cars that have it.', iracing: 'Per car: engine map / fuel mixture in-car dial.', lmu: 'In-car: engine mixture / motor maps (hybrids: battery modes).', f1: 'MFD: engine mode / ERS mode.', gt7: 'Power Restrictor and in some cars fuel map (1–6) in the quick menu.' },
    tip: 'Pick one map for qualifying pace and one for fuel saving — practise both.',
    academy: ['m9w3']
  },
  {
    id: 'fuel-map', group: 'Engine & electronics', name: 'ECU fuel map / mixture', short: 'Fuel used vs power',
    what: 'The fuel map (mixture) trades power for fuel consumption. Leaner = less fuel per lap and less power; richer = more power and more fuel.',
    how: ['Used to stretch a stint or avoid an extra stop.', 'Combine with lift-and-coast for bigger savings.', 'Some sims also change engine temperature with mixture.'],
    more: 'Richer: more power, more fuel.', less: 'Leaner: saves fuel, less power.',
    diagram: 'fuel-map',
    symptoms: [{ symptom: 'One lap short of fuel at the end of a stint', fix: 'Leaner map for a few laps, plus lift-and-coast', why: 'Fuel saving spread over many laps costs less time than an extra stop.' },
      { symptom: 'Plenty of fuel left at the end of every stint', fix: 'Run a richer map (or carry less fuel)', why: 'You are giving away power to save fuel you do not need.' },
      { symptom: 'Down on top speed against similar cars', fix: 'Check you are not on a lean/economy map', why: 'Leaner mixtures cost power, which shows most on long straights.' }
    ],
    sims: { ac: 'Rare; some cars have fuel maps.', acc: 'Electronics: ECU Map (some maps are fuel-saving).', ams2: 'In-car: fuel mixture on cars that model it.', iracing: 'In-car: fuel mixture dial on many cars.', lmu: 'In-car: fuel mixture / virtual energy targets.', f1: 'MFD: fuel mix (older titles) / ERS modes.', gt7: 'Fuel Map 1–6 in the quick menu on supported cars.' },
    tip: 'Calculate fuel per lap from a real practice stint — Apex records it when the sim provides it.',
    academy: ['m9w3', 'm9w4']
  },
  {
    id: 'traction-control', group: 'Engine & electronics', name: 'Traction control (TC)', short: 'Limits wheelspin on throttle',
    what: 'Traction control cuts power when the driven wheels spin faster than the car is moving. Higher settings intervene earlier and more — safer exits, but too much feels like the car is bogging down.',
    how: ['TC1 usually sets how much slip is allowed; TC2 (where present) sets how hard it cuts.', 'Lower TC rewards smooth throttle and gives better drive once you have the feel.', 'Raise TC in the wet or on worn tyres.'],
    more: 'Higher: safer, smoother exits, can cut drive.', less: 'Lower: more drive if you\'re smooth, more snap risk.',
    diagram: 'tc',
    symptoms: [
      { symptom: 'Rear snaps on corner exit', fix: 'Raise TC a step', why: 'TC catches the slip before it becomes a slide.' },
      { symptom: 'Car feels like it stutters/bogs out of slow corners', fix: 'Lower TC a step', why: 'TC is cutting power before the tyre is at its peak slip.' },
      { symptom: 'Wheelspin in the wet even with TC on', fix: 'Raise TC (and consider a smoother engine map)', why: 'Lower grip means the tyre reaches its slip limit at less torque, so TC needs to step in earlier.' }
    ],
    sims: { ac: 'In-car TC levels on cars that have it (or assist setting).', acc: 'Electronics: TC (and TC2 on some cars); in-car adjustable.', ams2: 'In-car ICM: TC level on cars that have it.', iracing: 'In-car: traction control dial on cars that have it.', lmu: 'In-car: TC map, slip and cut on GT/LMGT3 cars.', f1: 'Assists: traction control off/medium/full.', gt7: 'Quick menu: Traction Control 0–5.' },
    tip: 'Lower TC one step at a time only when your exits are consistently clean.',
    academy: ['m5w1']
  },
  {
    id: 'abs', group: 'Engine & electronics', name: 'ABS', short: 'Prevents wheel lock under braking',
    what: 'ABS releases brake pressure when a wheel is about to lock, so you can brake hard and still steer. Higher settings intervene more; lower settings let you use more of the tyre if you can modulate.',
    how: ['GT3 and many road cars have ABS; most formula and prototype cars don\'t.', 'ABS can lengthen stops if it intervenes too early.', 'Brake bias still matters with ABS — it decides which axle ABS works on.'],
    more: 'Higher: safe, can lengthen braking.', less: 'Lower: shorter stops if you modulate, more lock-ups.',
    diagram: 'abs',
    symptoms: [
      { symptom: 'Frequent lock-ups even with ABS', fix: 'Raise ABS a step', why: 'ABS isn\'t intervening early enough for your pedal input.' },
      { symptom: 'Braking feels long and the car won\'t slow down', fix: 'Lower ABS a step', why: 'ABS releases pressure before the tyre reaches peak grip.' },
      { symptom: 'Car runs wide when you brake and turn together', fix: 'Raise ABS a step, or release the brake more as you add steering', why: 'Locked or heavily loaded fronts have no grip left to steer; earlier ABS intervention keeps them rolling.' }
    ],
    sims: { ac: 'In-car ABS levels on cars that have it.', acc: 'Electronics: ABS; in-car adjustable.', ams2: 'In-car: ABS level on cars that have it.', iracing: 'In-car: ABS dial on GT3/GT4 and road cars that have it.', lmu: 'In-car: ABS map on LMGT3/GTE cars.', f1: 'Assists: ABS on/off.', gt7: 'Settings: ABS off/weak/default.' },
    tip: 'Set ABS for the heaviest stop on the lap, then fine-tune with bias.',
    academy: ['m3w3']
  },
  {
    id: 'differential', group: 'Drivetrain', name: 'Differential (preload, power, coast)', short: 'How the driven wheels share torque',
    what: 'A limited-slip differential controls how much the two driven wheels can turn at different speeds. Locked = both wheels push together (stable, strong traction in a straight line, resists turning). Open = wheels free (rotates easily, inside wheel can spin).',
    how: ['Preload: locking at all times, even off throttle.', 'Power (ramp/lock on throttle): how much it locks when you accelerate — affects exit traction vs exit understeer.', 'Coast (lock off throttle): how much it locks when you lift/brake — affects entry stability vs rotation.'],
    more: 'More locking: stable, better straight-line traction, understeer mid-corner.', less: 'Less locking: rotates more, inside wheel can spin on exit.',
    diagram: 'diff',
    symptoms: [
      { symptom: 'Inside rear spins up on slow exits', fix: 'More power-side locking', why: 'Locking sends torque to the loaded outside wheel.' },
      { symptom: 'Understeer on throttle mid-corner to exit', fix: 'Less power-side locking or preload', why: 'A locked diff resists the speed difference the car needs to turn.' },
      { symptom: 'Unstable / loose on entry when lifting', fix: 'More coast locking or preload', why: 'Locks the rears together off throttle for stability.' },
      { symptom: 'Car won\'t rotate on entry', fix: 'Less coast locking / preload', why: 'Lets the rear wheels turn at different speeds into the corner.' }
    ],
    sims: { ac: 'Setup → Drivetrain: diff power / coast / preload where modelled.', acc: 'Setup → Mechanical Grip: Preload Differential (power/coast are fixed per car).', ams2: 'Setup → Drivetrain: differential settings per car.', iracing: 'Garage → Chassis → rear/drive: diff preload, clutch plates, ramp angles (per car).', lmu: 'Garage → Drivetrain: diff power/coast/preload.', f1: 'Setup → Transmission: on-throttle / off-throttle differential.', gt7: 'Car Settings: LSD initial torque, acceleration and braking sensitivity (with a custom LSD).' },
    tip: 'Adjust the diff for the phase of the corner where the problem appears: coast = entry, power = exit.',
    academy: ['m5w1', 'm4w4']
  },
  {
    id: 'gearing', group: 'Drivetrain', name: 'Gearing & final drive', short: 'Speed per gear and top speed',
    what: 'Gear ratios set how far each gear pulls. The final drive shifts all gears at once: shorter = quicker acceleration and lower top speed; longer = higher top speed and lazier acceleration.',
    how: ['Aim to touch the limiter in top gear just before the braking point of the longest straight (with a tow if you race in traffic).', 'Close ratios keep the engine in its power band through corners.', 'Some classes (e.g. many GT3s in ACC) have fixed ratios.'],
    more: 'Longer: higher top speed, slower acceleration.', less: 'Shorter: punchier acceleration, limiter on long straights.',
    diagram: 'gearing',
    symptoms: [
      { symptom: 'Hitting the limiter well before braking on the longest straight', fix: 'Lengthen final drive / top gear', why: 'You\'re losing speed at the end of the straight.' },
      { symptom: 'Never reaching top gear', fix: 'Shorten final drive', why: 'The car is accelerating slower than it could in every gear.' },
      { symptom: 'Slow corner leaves the engine bogged in 2nd', fix: 'Shorter 1st/2nd, or use 1st where allowed', why: 'Keeps the engine in the power band on exit.' }
    ],
    sims: { ac: 'Setup → Gears: final ratio and individual gears where the car allows.', acc: 'Fixed per car (no gear setup) — except via the car choice.', ams2: 'Setup → Gearing: final drive and gears per car.', iracing: 'Garage → Drive/Gear: gear stack / final drive where allowed.', lmu: 'Garage → Gearing: final drive and gear ratios.', f1: 'Not adjustable (fixed by the game).', gt7: 'Car Settings: Transmission (fully customisable gearbox, top speed slider).' },
    tip: 'Check gearing against your speed trace on the longest straight — Apex shows top speed per lap.',
    academy: ['m5w2']
  },
  {
    id: 'tyre-pressures', group: 'Tyres', name: 'Tyre pressures', short: 'Contact patch, flex and temperature',
    what: 'Pressure changes how the tyre carcass flexes and how big the contact patch is. Every tyre has a hot pressure window where it grips best. Pressure rises as the tyre heats, so set cold pressures to land in the hot window after a few laps.',
    how: ['Higher pressure: stiffer sidewall, sharper response, less heat generated.', 'Lower pressure: more flex and traction, more heat, vaguer response.', 'Pressure is the first thing to get right — balance changes mean nothing outside the window.'],
    more: 'Higher: precise, less grip if over the window, overheats centre.', less: 'Lower: more flex/traction, sluggish, overheats shoulders.',
    diagram: 'tyre-pressure',
    symptoms: [
      { symptom: 'Hot pressures above the window after 3–4 laps', fix: 'Lower cold pressure (≈0.1 bar / 1–2 psi at a time)', why: 'Brings the hot pressure back into the window.' },
      { symptom: 'Car feels vague and slow to respond at high speed', fix: 'Raise pressure on that axle slightly', why: 'Stiffer sidewall supports high-speed load.' },
      { symptom: 'Rear lacks traction in slow corners', fix: 'Lower rear pressure slightly (within the window)', why: 'More flex gives more traction and rotation at low speed.' }
    ],
    sims: { ac: 'Setup → Tyres: pressures; the HUD shows tyre temps/pressures.', acc: 'Setup → Tyres: pressures (published window for slicks — see the recommendation).', ams2: 'Setup → Tyres: pressures.', iracing: 'Garage → Tyres: cold pressures; hot pressures shown after running.', lmu: 'Garage → Tyres: pressures.', f1: 'Setup → Tyres: pressures.', gt7: 'Not adjustable.' },
    tip: 'Judge pressures after 3–4 timed laps, not on the out-lap.',
    academy: ['m9w1', 'm8w3']
  },
  {
    id: 'tyre-temps', group: 'Tyres', name: 'Tyre temperatures', short: 'Reading inside / middle / outside',
    what: 'Tyre temperatures across the tread (inside, middle, outside) tell you how the tyre is being used. Too cold = little grip; too hot = greasy and wearing fast. The spread across the tread is set by camber, toe and pressure.',
    how: ['Middle hotter than edges → pressure too high; edges hotter → pressure too low.', 'Inside much hotter than outside → too much negative camber (or toe).', 'Core temperature changes slowly; surface temperature spikes in corners.'],
    more: 'Hotter: more grip up to the window, then falls away.', less: 'Colder: little grip, slides more.',
    diagram: 'tyre-temp',
    symptoms: [
      { symptom: 'Inside edge much hotter than outside', fix: 'Reduce negative camber or toe-out', why: 'The inside shoulder is doing too much of the work.' },
      { symptom: 'Tyres overheat in the second half of a stint', fix: 'Smoother inputs; raise pressure slightly or open ducts', why: 'Sliding generates heat faster than it can leave.' },
      { symptom: 'Middle of the tread hotter than both edges', fix: 'Lower the tyre pressure slightly', why: 'An over-inflated tyre crowns and the centre carries more of the load.' }
    ],
    sims: { ac: 'HUD/apps show IMO temps; setup shows them in the pits.', acc: 'Pit setup screen shows inside/middle/outside temps.', ams2: 'Setup and HUD show tyre temps.', iracing: 'Garage shows I/M/O temps after a run.', lmu: 'Garage and HUD show tyre temps.', f1: 'HUD shows surface/carcass temps.', gt7: 'Not shown in detail.' },
    tip: 'Look at temps right after a timed lap, not after a slow in-lap.',
    academy: ['m9w1', 'm9w2']
  },
  {
    id: 'camber', group: 'Alignment', name: 'Camber', short: 'Tyre lean when viewed from the front',
    what: 'Negative camber tilts the top of the tyre inwards. In a corner the car rolls and the tyre is pushed outward; negative camber keeps the tread flatter on the road, so the tyre grips better mid-corner. Too much hurts braking and traction in a straight line.',
    how: ['More negative camber → more cornering grip, less braking/traction grip.', 'Front camber affects turn-in and mid-corner; rear affects stability and traction.', 'Use tyre temperature spread to judge it.'],
    more: 'More negative: more mid-corner grip, worse braking and traction.', less: 'Less negative: better braking/traction, less cornering grip.',
    diagram: 'camber',
    symptoms: [
      { symptom: 'Mid-corner understeer in long corners', fix: 'Add a little front negative camber', why: 'Keeps the front tread flat when the car rolls.' },
      { symptom: 'Rear lacks traction in a straight line', fix: 'Reduce rear negative camber', why: 'More tread on the road under acceleration.' },
      { symptom: 'Inside edge of the tyre much hotter than the outside', fix: 'Reduce negative camber a little', why: 'Too much camber puts the inside shoulder under load on the straights and under braking.' }
    ],
    sims: { ac: 'Setup → Alignment: camber per wheel.', acc: 'Setup → Tyres: camber.', ams2: 'Setup → Alignment: camber.', iracing: 'Garage → Chassis: camber per corner.', lmu: 'Garage → Suspension: camber.', f1: 'Setup → Suspension geometry: camber.', gt7: 'Car Settings: camber angle (with a fully customisable suspension).' },
    tip: 'Change camber in small steps (0.1–0.2°) and check tyre temps each time.',
    academy: ['m9w1']
  },
  {
    id: 'toe', group: 'Alignment', name: 'Toe', short: 'Tyres pointing in or out',
    what: 'Toe is the angle of the tyres viewed from above. Toe-out at the front sharpens turn-in; toe-in at the rear adds stability. Any toe adds drag and heat because the tyres scrub.',
    how: ['Front toe-out: sharper initial turn-in, can feel nervous.', 'Rear toe-in: stable on exit and at high speed, a bit slower to rotate.', 'Big toe numbers overheat the tyres.'],
    more: 'More toe (either way): sharper or more stable, more scrub and heat.', less: 'Less toe: free-rolling, faster on straights, lazier response.',
    diagram: 'toe',
    symptoms: [
      { symptom: 'Lazy turn-in', fix: 'Add a little front toe-out', why: 'The inside front starts turning slightly earlier.' },
      { symptom: 'Nervous rear on fast exits', fix: 'Add rear toe-in', why: 'The rear tyres resist yaw.' },
      { symptom: 'Tyres overheat and top speed feels low', fix: 'Reduce toe towards zero', why: 'Toe makes the tyres scrub, which adds heat and rolling drag.' }
    ],
    sims: { ac: 'Setup → Alignment: toe.', acc: 'Setup → Tyres: toe.', ams2: 'Setup → Alignment: toe.', iracing: 'Garage → Chassis: toe-in per corner.', lmu: 'Garage → Suspension: toe.', f1: 'Setup → Suspension geometry: toe-out/toe-in.', gt7: 'Car Settings: toe angle.' },
    tip: 'Rear toe-in is a beginner-friendly stability tool — don\'t remove it first.',
    academy: ['m6w1']
  },
  {
    id: 'caster', group: 'Alignment', name: 'Caster', short: 'Steering axis tilt',
    what: 'Caster tilts the steering axis backwards. More caster gives stronger self-centring and more steering weight, and adds negative camber to the outside front as you steer.',
    how: ['More caster → heavier steering, more dynamic camber, more stable.', 'Less caster → lighter steering, less feel.', 'Many cars fix caster; where adjustable it\'s a feel setting.'],
    more: 'More: heavier, more self-centring, more grip mid-corner.', less: 'Less: lighter steering, less feedback.',
    diagram: 'caster',
    symptoms: [{ symptom: 'Steering feels vague in fast corners', fix: 'Add caster', why: 'Stronger self-centring and dynamic camber.' },
      { symptom: 'Steering too heavy to make quick corrections', fix: 'Reduce caster', why: 'Less caster means less self-aligning force through the wheel.' },
      { symptom: 'Front lacks grip mid-corner despite good camber on the straight', fix: 'Add caster', why: 'Caster adds negative camber to the outside front as you steer.' }
    ],
    sims: { ac: 'Setup → Alignment where the car allows.', acc: 'Setup → Tyres: caster.', ams2: 'Setup → Alignment: caster (some cars).', iracing: 'Garage → Chassis: caster (some cars).', lmu: 'Garage → Suspension: caster.', f1: 'Not adjustable.', gt7: 'Not adjustable.' },
    tip: 'Caster changes force feedback — re-check your wheel strength after changing it.',
    academy: ['m6w1']
  },
  {
    id: 'springs', group: 'Suspension', name: 'Springs', short: 'How much the car compresses',
    what: 'Springs hold the car up and control how much it moves under load. Stiffer springs keep the aero platform steady and respond quicker; softer springs ride bumps and kerbs and give more mechanical grip.',
    how: ['Stiffen the axle you want to lose grip on; soften the axle you want to grip more (balance).', 'Aero cars need stiffness to keep ride height stable at speed.', 'Bumpy tracks reward softer springs.'],
    more: 'Stiffer: responsive, stable aero, skips over bumps.', less: 'Softer: more mechanical grip and kerb compliance, more roll and pitch.',
    diagram: 'springs',
    symptoms: [
      { symptom: 'Car bounces off kerbs / bumps unsettle it', fix: 'Soften springs (or bump damping)', why: 'The tyre stays in contact with the road.' },
      { symptom: 'Understeer in fast corners on an aero car', fix: 'Stiffen the rear or soften the front', why: 'Shifts the balance and protects the front ride height.' },
      { symptom: 'Car bottoms out or sparks under braking and in compressions', fix: 'Stiffen springs (or raise ride height)', why: 'Stiffer springs reduce how far the car compresses under load.' }
    ],
    sims: { ac: 'Setup → Suspension: spring rate / wheel rate.', acc: 'Setup → Mechanical Grip: Wheel Rate (+ bumpstops).', ams2: 'Setup → Suspension: springs.', iracing: 'Garage → Chassis: spring rates (or torsion bars).', lmu: 'Garage → Suspension: springs.', f1: 'Setup → Suspension: front/rear suspension stiffness.', gt7: 'Car Settings: natural frequency (with a custom suspension).' },
    tip: 'Springs are a big change — use anti-roll bars for small balance tweaks first.',
    academy: ['m8w3']
  },
  {
    id: 'arb', group: 'Suspension', name: 'Anti-roll bars', short: 'Roll stiffness and balance',
    what: 'Anti-roll bars connect left and right wheels and resist body roll. They are the easiest balance tool: a stiffer front bar → more understeer; stiffer rear → more oversteer.',
    how: ['Affects mostly mid-corner balance.', 'Softer bars give each wheel more independence over kerbs.', 'One click at a time; drive 3–5 laps between changes.'],
    more: 'Stiffer (that axle): that end loses grip, quicker response.', less: 'Softer (that axle): that end grips more, more roll.',
    diagram: 'arb',
    symptoms: [
      { symptom: 'Mid-corner understeer', fix: 'Soften front ARB or stiffen rear ARB', why: 'Moves roll stiffness rearward, freeing the front.' },
      { symptom: 'Mid-corner oversteer', fix: 'Stiffen front ARB or soften rear ARB', why: 'Moves roll stiffness forward, calming the rear.' },
      { symptom: 'Inside rear spins on exit', fix: 'Soften rear ARB', why: 'Keeps the inside rear loaded.' }
    ],
    sims: { ac: 'Setup → Suspension: ARB front/rear.', acc: 'Setup → Mechanical Grip: Anti-roll bar front/rear.', ams2: 'Setup → Suspension: anti-roll bars.', iracing: 'Garage → Chassis: ARB size/arm.', lmu: 'Garage → Suspension: anti-sway bars.', f1: 'Setup → Suspension: front/rear anti-roll bar.', gt7: 'Car Settings: anti-roll bar (1–10).' },
    tip: 'Fix balance with bars before touching springs or aero.',
    academy: ['m8w3', 'm6w1']
  },
  {
    id: 'dampers', group: 'Suspension', name: 'Dampers (bump/rebound, slow/fast)', short: 'How quickly the car moves',
    what: 'Dampers control the speed of suspension movement. Bump = compression; rebound = extension. Slow-speed damping covers weight transfer from your inputs (braking, turning, throttle); fast-speed damping covers kerbs and bumps.',
    how: ['Slow bump/rebound shape how quickly weight moves — transient balance on entry and exit.', 'Fast bump softens the hit from kerbs; too stiff and the car skips.', 'Rebound usually higher than bump.'],
    more: 'Stiffer: quicker weight transfer, sharper, harsher over kerbs.', less: 'Softer: smoother over bumps, lazier transitions.',
    diagram: 'dampers',
    symptoms: [
      { symptom: 'Car jumps/skips over kerbs', fix: 'Soften fast bump', why: 'The wheel can move up quickly without lifting the car.' },
      { symptom: 'Understeer on turn-in (entry)', fix: 'Softer front slow rebound / stiffer rear slow rebound', why: 'Weight stays on the front longer when you release the brake.' },
      { symptom: 'Oversteer on throttle application', fix: 'Softer rear slow bump / stiffer front slow rebound', why: 'Weight transfers to the rear more progressively.' }
    ],
    sims: { ac: 'Setup → Dampers: bump/rebound, fast/slow (per car).', acc: 'Setup → Dampers: bump, fast bump, rebound, fast rebound.', ams2: 'Setup → Dampers: slow/fast bump & rebound.', iracing: 'Garage → Dampers: LS/HS compression and rebound (per car).', lmu: 'Garage → Dampers: slow/fast bump and rebound.', f1: 'Not exposed separately.', gt7: 'Car Settings: damping ratio compression/expansion.' },
    tip: 'Dampers are for the last tenths — get pressures, bars and aero right first.',
    academy: ['m8w3']
  },
  {
    id: 'ride-height', group: 'Suspension', name: 'Ride height & rake', short: 'Clearance and aero attitude',
    what: 'Ride height is how high the car sits; rake is the difference between rear and front height. Lower = lower centre of gravity and more downforce on aero cars, until the floor hits the ground. More rake (rear higher) moves aero balance forward for more rotation.',
    how: ['Too low → bottoming, sudden loss of grip, damage.', 'More rake: more front grip and rotation, less stable at high speed.', 'Bumpy tracks and big kerbs need a little more height.'],
    more: 'Higher: safer over bumps/kerbs, less downforce.', less: 'Lower: more downforce and lower CoG, bottoming risk.',
    diagram: 'ride-height',
    symptoms: [
      { symptom: 'Car bottoms out over bumps or compressions', fix: 'Raise ride height a couple of clicks', why: 'Keeps the floor working and the car stable.' },
      { symptom: 'High-speed understeer', fix: 'Add a little rake (raise rear / lower front)', why: 'Moves aero balance forward.' },
      { symptom: 'Unstable at very high speed', fix: 'Reduce rake', why: 'Moves aero balance rearward.' }
    ],
    sims: { ac: 'Setup → Suspension: ride height / packers (per car).', acc: 'Setup → Aero: ride height front/rear.', ams2: 'Setup → Suspension: ride height.', iracing: 'Garage → Chassis: ride heights via spring perch / pushrod.', lmu: 'Garage → Suspension: ride height.', f1: 'Setup → Suspension: front/rear ride height.', gt7: 'Car Settings: body height adjustment.' },
    tip: 'Watch the speed trap: ride height is a top-speed and downforce trade.',
    academy: ['m8w3']
  },
  {
    id: 'wing', group: 'Aero', name: 'Rear wing', short: 'Downforce vs drag',
    what: 'The rear wing creates downforce (grip at speed) and drag (slower on straights). More wing = more rear grip in fast corners and more stability under braking; less wing = higher top speed.',
    how: ['Downforce grows with speed squared: it matters most in fast corners.', 'Rear wing also shifts aero balance rearward — more wing = more high-speed understeer.', 'Pick wing for the time-weighted mix of fast corners vs straights.'],
    more: 'More: grip and stability in fast corners, slower on straights.', less: 'Less: top speed, nervous in fast corners.',
    diagram: 'wing',
    symptoms: [
      { symptom: 'Rear unstable in high-speed corners', fix: 'Add rear wing', why: 'More rear downforce.' },
      { symptom: 'Losing lots of time on the straights', fix: 'Take wing off (balance with front aero)', why: 'Less drag.' },
      { symptom: 'High-speed understeer only', fix: 'Reduce rear wing or add front aero', why: 'Moves aero balance forward.' }
    ],
    sims: { ac: 'Setup → Aero: wing angle (per car).', acc: 'Setup → Aero: Rear Wing.', ams2: 'Setup → Aero: rear wing.', iracing: 'Garage → Aero: rear wing angle/gurney.', lmu: 'Garage → Aero: rear wing.', f1: 'Setup → Aerodynamics: front/rear wing.', gt7: 'Car Settings: downforce rear.' },
    tip: 'Balance first, absolute level second: adjust front and rear together.',
    academy: ['m8w3']
  },
  {
    id: 'splitter', group: 'Aero', name: 'Front splitter / front wing', short: 'Front downforce and aero balance',
    what: 'The splitter (or front wing on formula cars) makes front downforce. It sets the aero balance with the rear wing: more front = more turn-in grip at speed, but a nervous rear if overdone.',
    how: ['Front aero mostly changes high-speed balance.', 'Ride height and rake change how much the splitter works.', 'Formula cars use front wing flap as their main balance tool.'],
    more: 'More: more high-speed front grip, more oversteer at speed.', less: 'Less: more stable, more high-speed understeer.',
    diagram: 'splitter',
    symptoms: [{ symptom: 'Understeer in fast corners only', fix: 'Add front splitter / front wing', why: 'More front downforce.' },
      { symptom: 'Rear nervous in fast corners, fine in slow ones', fix: 'Reduce front splitter / front wing (or add rear wing)', why: 'Too much front downforce shifts the aero balance forward at speed.' },
      { symptom: 'Front feels light on long straights and fast braking zones', fix: 'Add a little front splitter / wing', why: 'More front downforce adds load to the fronts as speed rises.' }
    ],
    sims: { ac: 'Setup → Aero: front wing/splitter (per car).', acc: 'Setup → Aero: Splitter.', ams2: 'Setup → Aero: front wing/splitter.', iracing: 'Garage → Aero: front flap/splitter (per car).', lmu: 'Garage → Aero: front downforce.', f1: 'Setup → Aerodynamics: front wing.', gt7: 'Car Settings: downforce front.' },
    tip: 'If slow corners are fine but fast corners understeer, it\'s aero balance, not bars.',
    academy: ['m8w3']
  },
  {
    id: 'fuel-load', group: 'Fuel', name: 'Fuel load', short: 'Weight vs range',
    what: 'Fuel is weight: every extra litre slows the car slightly and changes balance and braking. Carry what the run needs plus a safety margin.',
    how: ['Practise qualifying pace on low fuel and race pace on full tanks — the car feels different.', 'Heavy fuel = earlier braking and less rotation.', 'Apex measures fuel per lap when the sim reports it.'],
    more: 'More fuel: longer stints, heavier, slower.', less: 'Less fuel: faster, risk of running dry.',
    diagram: 'fuel-load',
    symptoms: [{ symptom: 'Car lazy on entry at the start of a stint, fine later', fix: 'That\'s fuel weight — brake earlier early in the stint, or adjust bias as fuel burns', why: 'The car gets lighter as fuel burns.' },
      { symptom: 'Lap times drop off as the stint goes on, but not because of tyres', fix: 'Check the fuel figure — compare laps at similar fuel levels', why: 'Pace changes with fuel weight, so compare like with like.' },
      { symptom: 'Ran dry on the last lap', fix: 'Add fuel: laps × per-lap use plus a lap of margin', why: 'Per-lap consumption varies with traffic, mapping and safety cars.' }
    ],
    sims: { ac: 'Setup → Fuel.', acc: 'Setup → Fuel & Strategy.', ams2: 'Setup → Fuel / pit strategy.', iracing: 'Garage → Fuel level.', lmu: 'Garage → Fuel / virtual energy.', f1: 'Setup → fuel load (older titles) / strategy.', gt7: 'Fuel is set by the event; fuel map changes consumption.' },
    tip: 'Fuel needed = laps × fuel per lap + 1 lap margin.',
    academy: ['m9w3', 'm9w4']
  }
]

export const GROUPS: SystemGroup[] = ['Brakes', 'Engine & electronics', 'Drivetrain', 'Tyres', 'Alignment', 'Suspension', 'Aero', 'Fuel']
export const systemById = (id: string) => SYSTEMS.find((s) => s.id === id)
export const systemsForWeek = (weekId: string) => SYSTEMS.filter((s) => s.academy.includes(weekId))
