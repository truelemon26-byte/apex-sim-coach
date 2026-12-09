// The 12-month Zero-to-Pro programme. Each week has a lesson and a drill with measurable telemetry
// targets that the coaching engine checks automatically after every session.

export type MetricKey =
  | 'validLaps' | 'consecutiveValid' | 'totalLaps' | 'lapStdPct' | 'lapsWithin1pct' | 'lapsWithin2pct'
  | 'avgCoast' | 'maxCornerCoast' | 'trailRatio' | 'brakePointStd' | 'lockupsPerLap' | 'wheelspinPerLap'
  | 'corrections' | 'throttleLiftsPerLap' | 'brakePeak' | 'gapToTheoretical' | 'potential'
  | 'skill_braking' | 'skill_trailBraking' | 'skill_throttle' | 'skill_cornering' | 'skill_consistency' | 'skill_carControl'

export interface DrillTarget { metric: MetricKey; op: '<=' | '>='; value: number; label: string; unit?: string }
export interface Drill { id: string; title: string; brief: string; laps: number; targets: DrillTarget[]; track?: string }
export interface Lesson { id: string; title: string; minutes: number; body: string[]; keyPoints: string[] }
export interface Week { id: string; month: number; week: number; title: string; focus: string; lesson: Lesson; drill: Drill }
export interface Month { month: number; title: string; theme: string; goal: string; milestone: string; colour: string; weeks: Week[] }

const T = (metric: MetricKey, op: '<=' | '>=', value: number, label: string, unit?: string): DrillTarget => ({ metric, op, value, label, unit })

type W = [title: string, focus: string, body: string[], keyPoints: string[], drillTitle: string, drillBrief: string, laps: number, targets: DrillTarget[]]

function month(m: number, title: string, theme: string, goal: string, milestone: string, colour: string, weeks: W[]): Month {
  return {
    month: m, title, theme, goal, milestone, colour,
    weeks: weeks.map((w, i) => ({
      id: `m${m}w${i + 1}`, month: m, week: i + 1, title: w[0], focus: w[1],
      lesson: { id: `m${m}w${i + 1}-lesson`, title: w[0], minutes: 8 + w[2].length * 3, body: w[2], keyPoints: w[3] },
      drill: { id: `m${m}w${i + 1}-drill`, title: w[4], brief: w[5], laps: w[6], targets: w[7] }
    }))
  }
}

export const PROGRAMME: Month[] = [
  month(1, 'Foundations', 'Rig, seat & first laps', 'Drive 10 clean laps in a row without drama.', 'Rookie: 10 consecutive clean laps', '#ff2d55', [
    ['Your rig and seating position', 'Set up a cockpit you can drive in for hours',
      ['Sit so your knees are slightly bent at full pedal travel and your wrists rest on the top of the wheel with your shoulders against the seat. That position gives you leverage and lets you modulate the brake precisely.',
        'Mount the wheel and pedals solidly — any flex in the rig is lost feedback. Put the screen as close to the wheel as possible, with the centre of the screen at eye level.',
        'Hands at 9 and 3, relaxed grip. Tension in your arms filters out the force feedback that tells you what the front tyres are doing.'],
      ['Knees slightly bent at full brake travel', 'Screen as close as possible, centred at eye level', 'Hands at 9 and 3, relaxed grip'],
      'Comfort check', 'Drive 15 easy laps at 80%. Focus only on staying on track and noticing anything uncomfortable in your rig.', 15,
      [T('validLaps', '>=', 10, 'Valid laps'), T('totalLaps', '>=', 15, 'Laps driven')]],
    ['Field of view and wheel settings', 'Correct FOV so speed and distance feel real',
      ['A correct field of view makes the screen behave like a window. Use the FOV calculator in the Garage with your screen size and eye distance — it will feel too narrow at first, but you will judge braking points and apexes far better.',
        'Match the in-game steering rotation to the car (e.g. 900° road car, 540° GT3, 360° formula) or set your wheel to its maximum and let the sim soft-lock.',
        'Start with force feedback strength high enough to feel kerbs and loss of grip, but never clipping — most sims have a clipping meter.'],
      ['Use calculated FOV, not what feels fast', 'Match steering rotation to the car', 'No force-feedback clipping'],
      'Reference laps with correct FOV', 'Set your FOV from the calculator, then drive 12 laps. Your lap times will initially be slower — that is normal.', 12,
      [T('validLaps', '>=', 8, 'Valid laps'), T('lapsWithin2pct', '>=', 5, 'Laps within 2% of your best')]],
    ['Learning a track', 'Build a mental map of corners and references',
      ['Learn the track in sections, not as a whole. Name each corner, then find three references per corner: a brake marker, a turn-in point and an apex.',
        'Use fixed objects — boards, kerb starts, tarmac changes, trees, bridges. Avoid references that move, like other cars or shadows that change with time of day.',
        'Drive the first laps at 70-80% and focus on where the track goes; speed comes later.'],
      ['Three references per corner: brake, turn-in, apex', 'Use fixed objects only', 'Learn in sections'],
      'Track walk', 'Choose one track for the month. Drive 15 laps naming every corner aloud and its brake marker.', 15,
      [T('validLaps', '>=', 12, 'Valid laps'), T('consecutiveValid', '>=', 6, 'Consecutive clean laps')]],
    ['Ten clean laps', 'Consistency before speed',
      ['The fastest drivers in the world are first of all consistent. A clean lap is one with all four wheels inside the white lines, no off-tracks and no spins.',
        'Drive at 90%. If you make a mistake, do not try to win time back in the next corner — reset and drive the next corner well.',
        'Your coach will now track your consecutive clean laps; this is the first milestone of the programme.'],
      ['90% pace, 100% clean', 'Never chase lost time in the next corner', 'Breathe on the straights'],
      'Milestone: 10 in a row', 'Drive until you complete 10 consecutive valid laps with a lap-time spread under 2%.', 15,
      [T('consecutiveValid', '>=', 10, 'Consecutive clean laps'), T('lapStdPct', '<=', 2, 'Lap time spread', '%')]]
  ]),
  month(2, 'The Racing Line', 'Geometry, apexes & references', 'Understand why the line is where it is and drive it lap after lap.', 'Lap times within 1% for 5 laps', '#ff6b2d', [
    ['Out-in-out', 'The geometry of the fastest line',
      ['The racing line uses all of the track to make every corner as large a radius as possible, because a larger radius allows a higher speed for the same grip.',
        'Turn in from the outside edge, clip the inside at the apex and let the car run out to the outside on exit. If you are not using the full width on exit, you could have gone faster.'],
      ['Use the full track width', 'Bigger radius = higher speed', 'Running out of track on exit means you were just right'],
      'Width discipline', 'Drive 12 laps and make sure you use the whole width on every corner exit.', 12,
      [T('validLaps', '>=', 10, 'Valid laps'), T('lapsWithin2pct', '>=', 8, 'Laps within 2%')]],
    ['Late apex, early throttle', 'Prioritise the exit before long straights',
      ['Corners leading onto long straights matter most: speed carried on exit is carried all the way down the straight. Use a slightly later apex to straighten the exit and get to full throttle earlier.',
        'An early apex is the most common beginner mistake: it points the car at the outside of the track at the exit and forces you to wait for the throttle or lift.'],
      ['Prioritise corners before long straights', 'Late apex = straighter exit', 'Early apex shows up as a lift after throttle'],
      'Exit focus', 'Drive 12 laps prioritising the exit of the corner before the longest straight.', 12,
      [T('throttleLiftsPerLap', '<=', 0.5, 'Throttle lifts after pickup per lap'), T('validLaps', '>=', 10, 'Valid laps')]],
    ['Corner types', 'Hairpins, sweepers, chicanes and combinations',
      ['Hairpins reward a late apex and a big stop. Fast sweepers reward commitment and smooth inputs. In a chicane, sacrifice the first part to get the second right.',
        'In a sequence of corners, the last corner before a straight sets the line for the ones before it — work backwards from the exit.'],
      ['Work backwards from the exit', 'Sacrifice the first part of a chicane', 'Sweepers: smooth, committed'],
      'Combination corners', 'Drive 12 laps. The coach will compare your corner times through each complex.', 12,
      [T('validLaps', '>=', 10, 'Valid laps'), T('potential', '<=', 1.5, 'Time left on the table vs your own best corners', 's')]],
    ['Consistency on the line', 'Hit the same references every lap',
      ['Consistency means hitting the same brake marker, turn-in and apex every lap. Your telemetry shows it as a tight spread of lap times and brake points.',
        'This week we lock in references: five laps in a row within 1% of your best.'],
      ['Same references, every lap', 'Small, deliberate changes', 'Review the lap-comparison overlay after each run'],
      'Milestone: five within 1%', 'Five laps within 1% of your best in a single run.', 12,
      [T('lapsWithin1pct', '>=', 5, 'Laps within 1% of best'), T('lapStdPct', '<=', 1.2, 'Lap time spread', '%')]]
  ]),
  month(3, 'Braking Mastery', 'Threshold braking, markers & pressure', 'Brake late, hard and consistently without locking up.', 'Brake point spread under ±6 m', '#ffb020', [
    ['Threshold braking', 'Hit the brake hard, then release progressively',
      ['The fastest stops start with a firm, fast application — 85 to 100% in most cars — when the car is fastest and has the most aerodynamic and mechanical grip.',
        'As speed falls, downforce falls too, so you must release pressure progressively to avoid locking. The brake trace should look like a sharp rise, then a smooth ramp down.',
        'A timid initial application is the most common reason beginners brake too early.'],
      ['Fast, firm initial hit', 'Progressive release as speed drops', 'Look at the brake trace shape in Lap Analysis'],
      'Pressure ladder', 'Drive 12 laps aiming for 85%+ peak brake pressure in every major stop.', 12,
      [T('brakePeak', '>=', 0.82, 'Average peak brake pressure'), T('lockupsPerLap', '<=', 0.5, 'Lock-ups per lap')]],
    ['Brake markers', 'Use fixed references and move them in small steps',
      ['Pick a brake marker you can see clearly at speed. Brake on it for five laps, then move 5 metres later. Repeat until you overshoot the apex, then go back one step.',
        'The coach shows your braking point for every corner and how much it varies lap to lap.'],
      ['Move markers 5 m at a time', 'Consistency first, then later', 'If you miss the apex, go back one step'],
      'Marker consistency', 'Drive 15 laps braking at exactly the same marker for each corner.', 15,
      [T('brakePointStd', '<=', 6, 'Brake point spread', 'm'), T('validLaps', '>=', 12, 'Valid laps')]],
    ['Lock-ups and ABS', 'Feel the limit through the pedal',
      ['A lock-up happens when the brake force exceeds the grip of the tyre. In cars without ABS you will hear the tyre and feel the steering go light.',
        'In ABS cars, riding the ABS is slower than braking just below it. Aim to be just on the edge of activation at the start of braking.',
        'A load-cell brake pedal makes this dramatically easier because you brake by pressure, not position.'],
      ['Listen for the tyre', 'Just below ABS, not riding it', 'Release, then reapply if you lock'],
      'Lock-up free', 'Drive 12 laps without a single lock-up while keeping peak pressure high.', 12,
      [T('lockupsPerLap', '<=', 0.15, 'Lock-ups per lap'), T('brakePeak', '>=', 0.8, 'Peak brake pressure')]],
    ['Braking on the limit', 'Bring it all together',
      ['This week we combine high initial pressure, consistent markers and no lock-ups. Your braking skill score should now be climbing on the radar.'],
      ['High, then progressive', 'Same marker every lap', 'No lock-ups'],
      'Milestone: braking assessment', 'Drive 15 laps. Target: braking skill 55+ and brake point spread under 6 m.', 15,
      [T('skill_braking', '>=', 55, 'Braking skill'), T('brakePointStd', '<=', 6, 'Brake point spread', 'm')]]
  ]),
  month(4, 'Trail Braking & Rotation', 'Weight transfer, trail braking, no coasting', 'Overlap braking and turning so the car rotates on entry.', 'Trail-braking ratio over 25%', '#7cff4f', [
    ['Weight transfer', 'Why the brake helps the car turn',
      ['Braking moves weight to the front tyres, which increases their grip. Releasing the brake gradually as you turn in keeps that weight on the front and helps the car rotate.',
        'Accelerating moves weight to the rear. Understanding this is the key to controlling the car with your feet as much as your hands.'],
      ['Brake = weight forward = front grip', 'Throttle = weight back = rear grip', 'Smooth transfers keep the car balanced'],
      'Feel the transfer', 'Drive 10 laps and focus on feeling the car change balance as you release the brake.', 10,
      [T('validLaps', '>=', 8, 'Valid laps'), T('corrections', '<=', 6, 'Steering corrections per corner')]],
    ['Trail braking', 'Bleed the brake off into the corner',
      ['Trail braking means continuing to brake while turning in, bleeding the pressure off as the steering angle increases. The tyre has a limited amount of grip: as you use more of it for turning, use less for braking.',
        'Start with 10-20% pressure at turn-in and release it smoothly towards the apex.'],
      ['Release as steering increases', '10-20% at turn-in', 'Brake off at or just before the apex'],
      'Trail into the slow corners', 'Drive 12 laps trail-braking into every slow corner.', 12,
      [T('trailRatio', '>=', 0.2, 'Share of braking done while turning'), T('validLaps', '>=', 10, 'Valid laps')]],
    ['Killing the coast', 'Never be off both pedals',
      ['Every moment with neither pedal applied is wasted grip. In telemetry, coasting shows up as both traces at zero between brake release and throttle.',
        'Overlap the pedals: trail the brake right up to the point where the car is rotated, then go directly to light maintenance throttle.'],
      ['No gaps between pedals', 'Brake to rotation, then maintenance throttle', 'Check the coasting callouts after every run'],
      'Zero-coast drill', 'Drive 12 laps with the aim of zero coasting in every corner.', 12,
      [T('avgCoast', '<=', 0.2, 'Average coasting per corner', 's'), T('maxCornerCoast', '<=', 0.4, 'Worst corner coasting', 's')]],
    ['Rotation on entry', 'Use the brake to point the car',
      ['A well-rotated car points at the exit earlier, letting you get on the throttle sooner. If the car understeers on entry, you released the brake too early or too abruptly.'],
      ['Understeer on entry = early brake release', 'Rotate first, then throttle', 'Trail ratio 25%+'],
      'Milestone: trail-braking assessment', 'Drive 15 laps. Target: trail-braking ratio above 25% and minimal coasting.', 15,
      [T('trailRatio', '>=', 0.25, 'Share of braking while turning'), T('avgCoast', '<=', 0.15, 'Average coasting', 's')]]
  ]),
  month(5, 'Throttle & Traction', 'Exits, wheelspin & gear choice', 'Get on the power early and cleanly every time.', 'Wheelspin under 0.2 per lap', '#2de0ff', [
    ['Throttle application', 'Squeeze, don\'t stamp',
      ['Throttle is applied progressively as you unwind the steering. The more steering lock, the less throttle the rear tyres can take.',
        'Picking up the throttle early but gently (20-40%) stabilises the car; full throttle comes as the steering straightens.'],
      ['Throttle up as steering unwinds', 'Early but gentle', 'Never lift after committing'],
      'Smooth exits', 'Drive 12 laps focusing on one smooth throttle application per corner.', 12,
      [T('throttleLiftsPerLap', '<=', 0.3, 'Lifts after pickup per lap'), T('wheelspinPerLap', '<=', 0.4, 'Wheelspin per lap')]],
    ['Traction and wheelspin', 'Read the rear tyres',
      ['Wheelspin happens when the torque at the rear wheels exceeds the grip. In low gears there is more torque, so be gentler.',
        'Traction control is a tool, not a crutch. Use the lowest TC setting at which you can drive consistently.'],
      ['Gentler in low gears', 'Unwind steering as you add throttle', 'TC as low as you can drive consistently'],
      'Traction drill', 'Drive 12 laps with no wheelspin events.', 12,
      [T('wheelspinPerLap', '<=', 0.2, 'Wheelspin per lap'), T('skill_throttle', '>=', 55, 'Throttle skill')]],
    ['Gear choice', 'Stay in the power band',
      ['Use the gear that keeps the engine in its power band at the apex. Too low a gear makes the rear snappy; too high bogs the engine on exit.',
        'Short-shifting (changing up early) is a valid technique in low-grip conditions or slow corners in powerful cars.'],
      ['Power band at the apex', 'Short-shift in low grip', 'Compare gears with your best lap'],
      'Gear experiment', 'Drive 2×6 laps trying an alternative gear in the slowest corner. Compare in Lap Analysis.', 12,
      [T('validLaps', '>=', 10, 'Valid laps'), T('potential', '<=', 1.2, 'Time left vs your best corners', 's')]],
    ['Exit speed', 'Bring it together',
      ['Exit speed is earned on entry: good braking and rotation give you an early, clean throttle. This milestone checks your throttle skill on the radar.'],
      ['Exit speed is earned on entry', 'One commitment per corner', 'Throttle skill 60+'],
      'Milestone: throttle assessment', 'Drive 15 laps. Target: throttle skill 60+ and wheelspin under 0.2 per lap.', 15,
      [T('skill_throttle', '>=', 60, 'Throttle skill'), T('wheelspinPerLap', '<=', 0.2, 'Wheelspin per lap')]]
  ]),
  month(6, 'Car Control', 'Slides, balance & smoothness', 'Catch slides calmly and drive smoothly on the limit.', 'Car control skill 70+', '#b26bff', [
    ['Understeer vs oversteer', 'Recognise and fix balance problems',
      ['Understeer: the front tyres slide and the car goes straighter than you asked. Fix: less speed or less steering, more weight on the front.',
        'Oversteer: the rear slides and the car rotates more than you asked. Fix: countersteer, smooth throttle, and look where you want to go.'],
      ['Understeer: slow down, unwind', 'Oversteer: countersteer, smooth throttle', 'Look where you want to go'],
      'Balance awareness', 'Drive 10 laps and note which corners understeer or oversteer. Discuss with the coach.', 10,
      [T('validLaps', '>=', 8, 'Valid laps')]],
    ['Catching slides', 'Countersteer quickly, then unwind',
      ['When the rear steps out, apply opposite lock immediately, then unwind as the car straightens. Avoid lifting off the throttle abruptly — it moves weight forward and makes the slide worse.'],
      ['Quick countersteer', 'Unwind as it recovers', 'No sudden lift'],
      'Low-grip practice', 'Drive 10 laps with TC lowered one step, catching any slides.', 10,
      [T('validLaps', '>=', 7, 'Valid laps'), T('corrections', '<=', 5, 'Steering corrections per corner')]],
    ['Smooth hands', 'One input per corner',
      ['Every steering correction scrubs speed. The coach counts your corrections per corner; fewer is faster.',
        'Make your input at turn-in deliberate and hold it; if you need to add more steering, your entry speed was too high.'],
      ['One steering input', 'Corrections = scrubbed speed', 'Adding lock means too fast'],
      'Smooth hands drill', 'Drive 12 laps with minimum steering corrections.', 12,
      [T('corrections', '<=', 3.5, 'Steering corrections per corner'), T('skill_carControl', '>=', 65, 'Car control skill')]],
    ['Driving on the limit', 'Combine all inputs',
      ['On the limit, every input affects grip. This milestone checks car control and that you can stay clean while pushing.'],
      ['Smooth is fast', 'Stay clean at the limit', 'Car control 70+'],
      'Milestone: car control assessment', 'Drive 15 laps at 100%.', 15,
      [T('skill_carControl', '>=', 70, 'Car control skill'), T('consecutiveValid', '>=', 8, 'Consecutive clean laps')]]
  ]),
  month(7, 'Racecraft', 'Starts, overtaking, defending & licences', 'Race cleanly in traffic and earn your first licence promotions.', 'iRacing D licence / safety rating 3.0+', '#ff2d55', [
    ['Clean racing and safety rating', 'Incidents cost more than positions',
      ['In iRacing your Safety Rating (SR) rises with clean corners and falls with incidents. Licence promotions (Rookie → D → C → B → A) need SR and participation.',
        'Finishing every race is the fastest way up. Give space, avoid the turn-1 chaos and let the race come to you.'],
      ['Finish every race', 'Give space in turn 1', 'SR over 3.0 for promotion'],
      'Clean race simulation', 'Drive a 15-lap run against AI with zero off-tracks.', 15,
      [T('validLaps', '>=', 14, 'Valid laps'), T('consecutiveValid', '>=', 12, 'Consecutive clean laps')]],
    ['Starts and the first lap', 'Survive, then race',
      ['Practise starts against AI. Know your launch RPM and the line into turn 1. In the first lap, expect others to brake early and leave a margin.'],
      ['Know your launch revs', 'Brake earlier on lap one', 'Pick a side early'],
      'Starts practice', 'Do 10 race starts against AI, then 10 laps of racing.', 10,
      [T('validLaps', '>=', 8, 'Valid laps')]],
    ['Overtaking', 'Set it up a corner early',
      ['Good passes are set up a corner before: get a better exit than the car ahead and use the slipstream. Commit to the inside before the braking zone, not in it.',
        'You have the right to the corner only if you have significant overlap at turn-in.'],
      ['Better exit, then slipstream', 'Commit before the braking zone', 'Overlap gives you the right to space'],
      'Exit race', 'Drive 12 laps focusing on maximum exit speed onto the longest straight.', 12,
      [T('skill_throttle', '>=', 60, 'Throttle skill'), T('validLaps', '>=', 10, 'Valid laps')]],
    ['Defending', 'One move, then race',
      ['Defend by choosing the inside line once, early, before the braking zone. Moving in the braking zone is dangerous and penalised.',
        'Sometimes the fastest race is letting a quicker car go and staying in their slipstream.'],
      ['One move, early', 'Never move under braking', 'Lose a position, not the race'],
      'Milestone: consistency under pressure', 'Drive 15 laps aiming for a lap spread under 1%.', 15,
      [T('lapStdPct', '<=', 1, 'Lap time spread', '%'), T('consecutiveValid', '>=', 10, 'Consecutive clean laps')]]
  ]),
  month(8, 'Setups & Data', 'Read telemetry like an engineer', 'Use data to find time and make basic setup changes.', 'Within 0.5 s of your theoretical best', '#ff6b2d', [
    ['Reading telemetry', 'Speed, throttle, brake, steering and delta',
      ['The delta trace shows where you lose time; the speed trace shows why. Find the corner where delta grows the most and compare your inputs with your best lap there.',
        'Look for: earlier braking, a lower minimum speed, later throttle, and steering corrections.'],
      ['Delta shows where', 'Speed shows why', 'Inputs show how to fix it'],
      'Data review', 'Drive 10 laps, then study the lap-comparison overlay for your worst corner.', 10,
      [T('validLaps', '>=', 8, 'Valid laps')]],
    ['Comparing to faster laps', 'Learn from references',
      ['Import or record a faster reference lap and compare it with yours. Do not copy everything at once — pick one corner and one difference per session.'],
      ['One corner per session', 'One change at a time', 'Repeat until it sticks'],
      'Theoretical best chase', 'Drive 15 laps and close the gap to your theoretical best.', 15,
      [T('gapToTheoretical', '<=', 0.6, 'Gap to theoretical best', 's')]],
    ['Setup basics', 'Tyre pressures, brake bias, wings and ARBs',
      ['Start with a baseline setup. Change one thing at a time and do 5 laps to evaluate: brake bias for stability, wing for balance at speed, anti-roll bars for mid-corner balance.',
        'Tyre pressures matter most of all — aim for the hot pressure window your sim or series recommends.'],
      ['One change at a time', 'Pressures first', 'Write down what changed and why'],
      'Setup A/B test', 'Do 6 laps on a baseline, then 6 laps with one setup change. Compare the sessions.', 12,
      [T('validLaps', '>=', 10, 'Valid laps')]],
    ['Data-driven practice', 'Practise with a plan',
      ['Every session should have one objective from your data. Use the Practice Planner and let the coach pick your focus corner.'],
      ['One objective per session', 'Review after every run', 'Theoretical within 0.5 s'],
      'Milestone: put the lap together', 'Drive 15 laps. Target: best lap within 0.5 s of your theoretical best.', 15,
      [T('gapToTheoretical', '<=', 0.5, 'Gap to theoretical best', 's'), T('lapsWithin1pct', '>=', 5, 'Laps within 1%')]]
  ]),
  month(9, 'Tyres, Fuel & Strategy', 'Manage the race, not just the lap', 'Keep pace over a full stint while managing tyres and fuel.', 'Lap spread under 0.8% over 20 laps', '#ffb020', [
    ['Tyre temperatures', 'Get the tyres in their window',
      ['Tyres have an operating window. Too cold and they lack grip; too hot and they go greasy and wear fast. Watch the temps on the live dashboard.',
        'Sliding overheats tyres. Smooth driving keeps them in the window for longer.'],
      ['Know the window', 'Sliding = heat', 'Smooth keeps them alive'],
      'Tyre-friendly stint', 'Drive 15 laps keeping lap times steady as the tyres heat up.', 15,
      [T('lapStdPct', '<=', 1, 'Lap time spread', '%')]],
    ['Tyre management', 'Protect the rears on exit',
      ['Most degradation comes from wheelspin and sliding on exit. Short-shift and be patient with the throttle when the tyres are worn.'],
      ['Patient throttle', 'Short-shift on worn tyres', 'Avoid kerbs that unsettle the car'],
      'Long run', 'Drive 20 laps with no wheelspin.', 20,
      [T('wheelspinPerLap', '<=', 0.15, 'Wheelspin per lap'), T('lapStdPct', '<=', 1, 'Lap time spread', '%')]],
    ['Fuel saving', 'Lift and coast — deliberately',
      ['Fuel saving is the one time coasting is intended: lift off the throttle before the braking zone and coast, then brake a little later and softer.',
        'Practise lifting 50-100 m earlier on the longest straights only, where it costs the least time per litre saved.'],
      ['Lift before braking, on long straights', 'Brake later and lighter', 'Know your fuel per lap'],
      'Fuel target', 'Drive 10 laps aiming for consistent lap times while lifting before the two biggest stops.', 10,
      [T('validLaps', '>=', 8, 'Valid laps')]],
    ['Strategy', 'Pit windows, undercut and overcut',
      ['Know your fuel per lap, the pit-lane time loss and how much tyres degrade. The undercut works when new tyres are much faster than old ones.'],
      ['Know pit loss', 'Undercut with big tyre deltas', 'Plan before the race'],
      'Milestone: race stint', 'Drive 20 laps. Target: lap spread under 0.8%.', 20,
      [T('lapStdPct', '<=', 0.8, 'Lap time spread', '%'), T('consecutiveValid', '>=', 15, 'Consecutive clean laps')]]
  ]),
  month(10, 'Endurance & Multiclass', 'Stints, traffic, night & rain', 'Drive long stints cleanly in traffic and changing conditions.', '30 laps with 25+ clean in a row', '#7cff4f', [
    ['Stint fitness', 'Concentration over time',
      ['Endurance racing is about mistakes you don\'t make. Hydrate, take short breaks between stints and keep your inputs relaxed.'],
      ['Relaxed grip', 'Hydrate', 'Breathe on straights'],
      'Half-hour stint', 'Drive a 30-minute stint.', 25,
      [T('consecutiveValid', '>=', 15, 'Consecutive clean laps')]],
    ['Multiclass traffic', 'Predictable is safe',
      ['When faster cars lap you, hold your line and be predictable. When you lap slower cars, pass on the straights, not in the braking zones.'],
      ['Hold your line', 'Pass on straights', 'Check mirrors before braking zones'],
      'Traffic drill', 'Drive 15 laps against mixed-class AI.', 15,
      [T('validLaps', '>=', 13, 'Valid laps')]],
    ['Night and rain', 'Adapt references and inputs',
      ['At night, use lit references and kerbs. In the rain, brake earlier and gentler, avoid painted lines and kerbs, and look for the wet line off the rubbered racing line.'],
      ['New references at night', 'Wet line off the rubber', 'Smooth everything in the rain'],
      'Wet-weather session', 'Drive 12 laps in wet conditions (or low-grip setting).', 12,
      [T('lockupsPerLap', '<=', 0.3, 'Lock-ups per lap'), T('validLaps', '>=', 10, 'Valid laps')]],
    ['Endurance assessment', 'Long-run consistency',
      ['This milestone is all about not making mistakes for a long time.'],
      ['No mistakes', 'Steady pace', 'Manage tyres'],
      'Milestone: 30-lap run', 'Drive 30 laps. Target: 25 consecutive clean laps.', 30,
      [T('consecutiveValid', '>=', 25, 'Consecutive clean laps'), T('lapStdPct', '<=', 1, 'Lap time spread', '%')]]
  ]),
  month(11, 'Mental Game & Competition', 'Routine, pressure & leagues', 'Perform under pressure and climb iRating in competitive races.', 'iRating 2000+ / B licence', '#2de0ff', [
    ['Pre-race routine', 'Prepare the same way every time',
      ['A routine calms nerves: setup check, 10-minute warm-up, review your focus corner, breathe. Visualise a clean first lap.'],
      ['Same routine every race', 'Visualise lap one', 'One focus point'],
      'Warm-up routine', 'Do your routine, then 10 laps at race pace.', 10,
      [T('lapsWithin1pct', '>=', 4, 'Laps within 1%')]],
    ['Pressure and mistakes', 'Reset after errors',
      ['Mistakes happen. The skill is resetting immediately: name the mistake, let it go, focus on the next braking point.'],
      ['Name it, let it go', 'Next corner only', 'Don\'t overdrive to recover'],
      'Pressure laps', 'Hotlap challenge: 10 laps, every lap must be within 1% of your best.', 10,
      [T('lapsWithin1pct', '>=', 7, 'Laps within 1%')]],
    ['iRating and leagues', 'Choose races that make you better',
      ['iRating measures performance against the field. Join a series and stick with one car and track per week to build depth. Leagues give you consistent, clean opponents.'],
      ['One car per season', 'Leagues for clean racing', 'Analyse every race'],
      'Qualifying sim', 'Three-lap qualifying run: one out-lap, two flying laps.', 6,
      [T('validLaps', '>=', 2, 'Valid laps')]],
    ['Competition assessment', 'Peak performance on demand',
      ['Can you produce your best lap when it matters? This milestone tests consistency at the limit.'],
      ['Peak on demand', 'Stay clean', 'Theoretical within 0.3 s'],
      'Milestone: race-ready', 'Drive 12 laps. Target: within 0.3 s of theoretical and 6 laps within 1%.', 12,
      [T('gapToTheoretical', '<=', 0.35, 'Gap to theoretical', 's'), T('lapsWithin1pct', '>=', 6, 'Laps within 1%')]]
  ]),
  month(12, 'Pro Pathway', 'Esports, teams & final assessment', 'Compete at the front of top splits and take the next step into esports.', 'A licence, top-split pace, team trials', '#b26bff', [
    ['The esports pathway', 'From top splits to teams',
      ['Pro sim racers come up through top-split official races, special events (Daytona 24, Spa 24, Le Mans Virtual), and leagues. Teams scout consistent drivers with clean records.',
        'Build a profile: race results, safety rating, a driving style that works in endurance teams, and good communication.'],
      ['Top splits get noticed', 'Endurance specials build reputation', 'Clean records matter'],
      'Top-split pace check', 'Drive 15 laps at full race pace.', 15,
      [T('lapStdPct', '<=', 0.6, 'Lap time spread', '%')]],
    ['Working with a team', 'Communication and setup sharing',
      ['In a team you share setups, data and stints. Learn to give clear feedback: what the car does, where, and when (entry, mid, exit).'],
      ['Entry / mid / exit language', 'Share data openly', 'Be reliable'],
      'Engineer feedback', 'Drive 10 laps and write an engineer-style feedback note using the coach report.', 10,
      [T('validLaps', '>=', 8, 'Valid laps')]],
    ['Coaching yourself', 'Becoming your own engineer',
      ['By now you can diagnose your driving from data. Keep a log, review weekly, and keep raising the bar.'],
      ['Weekly review', 'Set the next goal', 'Never stop learning'],
      'Self-coaching session', 'Pick your own focus from the coach report and drive 15 laps.', 15,
      [T('potential', '<=', 0.6, 'Time left vs your best corners', 's')]],
    ['Final assessment', 'Zero to pro',
      ['The final assessment checks everything: braking, trail braking, throttle, cornering, consistency and car control.'],
      ['Every skill 75+', 'Consistent and clean', 'Ready for the next level'],
      'Final exam', 'Drive 20 laps at full pace.', 20,
      [T('skill_braking', '>=', 75, 'Braking'), T('skill_trailBraking', '>=', 70, 'Trail braking'), T('skill_consistency', '>=', 80, 'Consistency'), T('consecutiveValid', '>=', 15, 'Consecutive clean laps')]]
  ])
]

export const ALL_WEEKS: Week[] = PROGRAMME.flatMap((m) => m.weeks)

export function weekForDate(start: Date, now = new Date()): Week {
  const idx = Math.max(0, Math.min(ALL_WEEKS.length - 1, Math.floor((now.getTime() - start.getTime()) / (7 * 86400000))))
  return ALL_WEEKS[idx]
}

export function findDrill(id: string) {
  for (const w of ALL_WEEKS) if (w.drill.id === id) return { week: w, drill: w.drill }
  return null
}

export function evaluateDrill(drill: Drill, metrics: Record<string, number>) {
  const results = drill.targets.map((t) => {
    const v = metrics[t.metric]
    const ok = v !== undefined && (t.op === '<=' ? v <= t.value : v >= t.value)
    return { target: t, value: v ?? NaN, passed: ok }
  })
  return { passed: results.every((r) => r.passed), results }
}

export const LICENCE_PATH = [
  { month: 1, licence: 'Rookie', irating: 1350, note: 'Learn the cars and tracks in Rookie series' },
  { month: 3, licence: 'D', irating: 1500, note: 'SR 3.0+ and 4 races to be promoted' },
  { month: 5, licence: 'C', irating: 1700, note: 'Open-wheel and GT4 series open up' },
  { month: 7, licence: 'C+', irating: 1900, note: 'Start racing GT3 and LMP3' },
  { month: 9, licence: 'B', irating: 2200, note: 'IMSA / GT Sprint / F4' },
  { month: 11, licence: 'A', irating: 2600, note: 'Top-tier series, special events' },
  { month: 12, licence: 'A (Pro track)', irating: 3000, note: 'Top splits, team trials, esports qualifiers' }
]
