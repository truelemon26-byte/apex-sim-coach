// v1.5.36 (P2) Apex Motorsport Academy: the 12-month programme as a structured motorsport education.
//
// Each month of the programme (curriculum.ts, 48 weeks, unchanged) becomes a themed module with: learning objectives, an
// interactive teaching diagram (rendered by components/academy/AcademyDiagram.tsx, reduced-motion safe), a pre-drive
// cockpit checklist for every week's drill, two authored multiple-choice questions per week (with an explanation of why
// the right answer is right) and a 10-question Module Exam (the module's eight questions plus two exam-only ones, pass
// mark 8/10). Passing a module exam counts as a programme test for the Career licence centre (career/ctx.ts licenceCtx).
// Graduation (Month 12): every module exam passed + the final drill passed on real telemetry → certificate + Skill Radar.
// Pure data and helpers; progress is stored in Progress.quizzes (week questions) and Progress.academy (exams, checklists).
import { PROGRAMME, type Week } from './curriculum'
import type { Progress } from '../types'

export type DiagramKind = 'vision' | 'line' | 'threshold' | 'weight' | 'throttle' | 'tyre' | 'racecraft' | 'telemetry' | 'stint' | 'wet' | 'quali' | 'radar'
export interface AcademyQuestion { id: string; prompt: string; options: string[]; correct: number; explanation: string }
export interface AcademyWeek { weekId: string; checklist: string[]; questions: AcademyQuestion[] }
export interface AcademyModule { month: number; code: string; title: string; theme: string; colour: string; diagram: DiagramKind; objectives: string[]; weeks: AcademyWeek[]; examOnly: AcademyQuestion[] }

type Q = [prompt: string, options: [string, string, string], explanation: string] // the first option is the right one; display order is shuffled (seeded)
type Wk = [checklist: string[], q1: Q, q2: Q]
type ModuleSrc = [title: string, theme: string, diagram: DiagramKind, objectives: string[], weeks: [Wk, Wk, Wk, Wk], exam: [Q, Q]]

function hash(s: string) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } return h >>> 0 }
/** Seeded shuffle so the right answer is not always first, and the order is stable between runs. */
function arrange(id: string, q: Q): AcademyQuestion {
  let seed = hash(id)
  const idx = [0, 1, 2]
  for (let i = idx.length - 1; i > 0; i--) { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; const j = seed % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]] }
  return { id, prompt: q[0], options: idx.map((k) => q[1][k]), correct: idx.indexOf(0), explanation: q[2] }
}

const SRC: ModuleSrc[] = [
  ['Vision & Braking', 'Eyes up, braking on fixed references', 'vision',
    ['Set up a cockpit you can drive precisely in', 'Use fixed braking references and look ahead through each corner', 'Drive 10 clean laps in a row with margin'], [
    [['Seat locked with knees slightly bent at full brake travel', 'Wrists rest on the wheel rim with shoulders against the seat', 'Force feedback not clipping (check the FFB meter)', 'Water within reach for a 15-lap run'],
      ['Why should your knees be slightly bent at full brake travel?', ['So you can push the pedal through its full range with strength and control', 'So you can rest your feet between corners', 'Because it makes the seat feel lower'], 'A slightly bent leg can press hard and still fine-tune the pressure. A locked, straight leg cannot modulate the brake.'],
      ['Where should your eyes be once you have started braking for a corner?', ['Already moving to the turn-in point and the apex', 'On the brake marker until the car has stopped slowing', 'On the speed readout'], 'Vision leads the car. Once the braking has started, look ahead to the turn-in point and apex so your hands and feet get ready for what comes next.']],
    [['FOV set from the calculator (screen size and eye distance)', 'Steering rotation matches the car, or soft-lock is on', 'A braking marker picked for the first heavy stop', 'Eyes up: look through the corner, not at the bonnet'],
      ['A field of view set too wide makes corners look…', ['Slower and further away than they really are', 'Exactly right', 'Closer and faster than they really are'], 'A wide FOV squeezes the world into the screen, so speed feels lower and distances look longer, and drivers brake too late.'],
      ['Why match the steering rotation to the car?', ['So your wheel angle matches the car\'s, making every input predictable', 'It makes the force feedback stronger', 'It removes input lag'], 'With matched rotation, 90° on your wheel is 90° on the car\'s wheel. Your hands learn one set of movements.']],
    [['Name every corner before you drive', 'Pick one braking reference per heavy stop (board, kerb or shadow)', 'First five laps at 80%, looking for references', 'One landmark noted for each apex'],
      ['Which makes the best braking reference?', ['A fixed object such as a distance board or the start of a kerb', 'The car in front of you', 'Tyre marks on the tarmac'], 'Fixed objects are in the same place every lap. Other cars and rubber marks move or change.'],
      ['What is meant by "vision lead"?', ['Looking one step ahead: turn-in while braking, apex while turning, exit at the apex', 'Staring at the apex for the whole corner', 'Checking the mirrors before every corner'], 'Your eyes should always be one phase ahead of the car so the next input is already planned.']],
    [['Target pace of about 95%, not 100%', 'Same braking marker every lap', 'Breathe and relax your grip on the straights', 'After a mistake: reset and think only about the next corner'],
      ['When chasing 10 clean laps in a row, what pace works best?', ['About 95%, with a margin for small errors', 'Flat out every lap', 'As slow as possible'], 'Consistency comes from margin. At 95% a small error does not become a cut or a spin.'],
      ['You make a small mistake halfway round the lap. What next?', ['Reset and focus on the next corner', 'Push harder to win the time back', 'Give up on the lap straight away'], 'Chasing a lost tenth usually causes a bigger mistake. Reset and drive the next corner well.']]],
    [['Peripheral vision is mainly useful for…', ['Judging speed and the car\'s position while your eyes look ahead', 'Reading the dashboard', 'Watching your hands on the wheel'], 'Your central vision looks ahead; your peripheral vision tracks speed, kerbs and the edge of the track.'],
     ['You keep braking too late for turn one. What should you check first?', ['Your braking reference and where your eyes are', 'Tyre pressures', 'Gear ratios'], 'Most late braking comes from not having a fixed reference, or from looking at the corner too late.']]],
  ['Line Theory', 'Geometry, apexes and the best line through a sequence', 'line',
    ['Use the full width of the track with turn-in, apex and exit points', 'Choose late apexes that favour exit speed', 'Prioritise the corner before the longest straight'], [
    [['Use all the track on entry and exit', 'Turn-in, apex and exit marks picked for three corners', 'One smooth steering input per corner', 'Eyes on the exit kerb before you reach the apex'],
      ['Why use the full width of the track through a corner?', ['It makes the arc as wide as possible so you can carry more speed', 'It keeps you away from other cars', 'It only reduces tyre wear'], 'A bigger radius needs less grip at the same speed, so you can go faster through the corner.'],
      ['The apex of a corner is…', ['The point where the car comes closest to the inside edge', 'The braking point', 'The exit kerb'], 'The apex (clipping point) is where the car touches the inside of the corner before running out to the exit.']],
    [['Turn in slightly later than feels natural', 'Steering unwinding before full throttle', 'Exit kerb used fully', 'Note the speed at the next braking marker'],
      ['Why use a late apex before a long straight?', ['It straightens the exit so you reach full throttle earlier', 'It shortens the braking zone', 'It saves fuel'], 'Turning in later lets you open the steering sooner, so you accelerate earlier and carry the speed down the straight.'],
      ['A late apex is reached…', ['After the geometric centre of the corner', 'Before the geometric centre', 'At the braking marker'], 'The racing apex is later than the geometric apex, trading a little entry speed for a better exit.']],
    [['Find which corner in each complex matters most (the one before the longest straight)', 'Compromise the first part of an S-bend', 'Label hairpins and sweepers', 'One reference per corner'],
      ['In a sequence of corners, which one usually deserves the best line?', ['The one leading onto the longest straight', 'The first one', 'The slowest one'], 'Exit speed onto a long straight is carried for the longest time, so earlier corners are compromised to set it up.'],
      ['In a fast sweeper, the main aim is to…', ['Keep the minimum speed as high as possible with smooth inputs', 'Brake as late as possible', 'Use a very late apex'], 'Fast corners are about carrying speed; a big, smooth arc keeps the car balanced.']],
    [['Same turn-in points every lap', 'Target: five laps within 1%', 'Smooth first, fast second', 'Look at the lap spread after each run'],
      ['"Lap times within 1%" means that for a 90-second lap…', ['Every lap is within about 0.9 s of your best', 'Every lap is within 1 s, whatever the track', 'Every lap is within 10 s'], '1% of 90 s is 0.9 s. The percentage scales with the lap length.'],
      ['Driving the same line every lap mainly helps you…', ['Find time by changing one thing at a time', 'Use less fuel', 'Avoid blue flags'], 'If the line is repeatable, any change you make shows up clearly in the lap time and the data.']]],
    [['What is the difference between the geometric apex and the racing apex?', ['The geometric apex is the middle of the arc; the racing apex is often later to favour the exit', 'They are always the same point', 'The racing apex is always earlier'], 'Racing lines are built for exit speed, so the apex usually moves later than the geometric centre.'],
     ['Running wide at the exit and dropping wheels off usually means you…', ['Turned in too early', 'Braked too late on the previous straight', 'Had tyres that were too warm'], 'An early turn-in reaches the apex too soon, so the car runs out of road on the exit.']]],
  ['Threshold Braking', 'Peak pressure, markers and lock-ups', 'threshold',
    ['Brake at the threshold: maximum pressure without locking', 'Brake consistently from fixed markers', 'Recognise and release lock-ups'], [
    [['Brake pedal calibrated so your hardest push reads 100% in-game', 'Start at about 70% peak and step up each lap', 'Watch or listen for lock-ups', 'Release smoothly, not off a cliff'],
      ['Threshold braking means braking…', ['Right at the limit, just before the tyres lock or the ABS works hard', 'Gently and early', 'By pumping the pedal'], 'The shortest stop comes from the tyres working at the edge of their grip without sliding.'],
      ['Where should the highest brake pressure come in a straight-line braking zone?', ['At the start, when the car is fastest and the front is most loaded', 'At the end, just before turn-in', 'In the middle'], 'At high speed there is more grip (and more downforce in aero cars), so peak pressure goes at the start and eases as speed falls.']],
    [['One board or marker per heavy stop', 'Same marker for five laps before moving it', 'Move markers in small steps (about 5 m)', 'Note where any lock-ups happen'],
      ['When moving your braking marker later, move it…', ['In small steps of a few metres', 'By 50 metres at a time', 'Only during races'], 'Small steps let you find the limit without overshooting the corner.'],
      ['A brake point spread under ±6 m tells you…', ['You are braking at the same place every lap', 'You are braking hard enough', 'Your brakes are cold'], 'Spread measures consistency of the braking point, not how hard you brake.']],
    [['Check whether the car has ABS (setup screen)', 'Ease pressure as soon as a lock-up starts', 'Keep the wheel straight while braking hardest', 'Check for flat spots after a big lock-up'],
      ['If the front tyres lock, you should…', ['Release a little pressure so the tyres roll and can steer again', 'Press harder', 'Turn the wheel further'], 'A locked tyre slides; releasing a little lets it roll and grip again.'],
      ['Why can a car with locked front tyres not turn?', ['A sliding tyre gives far less sideways grip', 'The steering rack locks too', 'The engine stalls'], 'Grip comes from a rolling tyre; once it slides, both braking and steering grip fall away.']],
    [['Two firm stops on the out-lap to warm the brakes', 'Same markers all session', 'Firm initial press, progressive release', 'Rate each stop: early, right or late'],
      ['In a car with downforce, why bleed off brake pressure as speed drops?', ['Downforce falls with speed, so the grip available for braking falls too', 'The brakes get hotter', 'Engine braking increases'], 'Less speed means less downforce and less grip, so the same pressure would lock the tyres.'],
      ['In a car without ABS, the shortest stop happens when the tyres are…', ['Close to the limit but still rolling', 'Fully locked', 'At half pressure'], 'Peak friction happens with a small amount of slip, before the tyre locks.']]],
    [['What is the main benefit of left-foot braking?', ['Faster changes between throttle and brake and finer balance control', 'Less brake wear', 'It is required in GT cars'], 'Left-foot braking removes the foot swap and lets you overlap brake and throttle to balance the car.'],
     ['Moving brake bias rearwards makes the car under braking…', ['More willing to rotate, and more likely to lock the rear tyres', 'More stable', 'Faster in a straight line'], 'More rear braking reduces stability: the rear can lock and the car rotates more easily.']]],
  ['Trail Braking & Weight Transfer', 'Load the front, rotate the car, no coasting', 'weight',
    ['Understand how braking and acceleration move weight between the axles', 'Trail the brake into slow corners to rotate the car', 'Remove coasting between brake and throttle'], [
    [['Notice the nose dip under braking', 'Smooth weight shifts: no stabbing at the pedals', 'Feel the front bite at turn-in', 'Count corrections per lap'],
      ['Under braking, the car\'s weight moves…', ['Forwards, loading the front tyres', 'Backwards, loading the rear tyres', 'Only to the outside of the corner'], 'Deceleration pitches the car forwards, pressing the front tyres into the road.'],
      ['More load on a tyre generally gives…', ['More grip, up to a point', 'Less grip', 'No change in grip'], 'Grip rises with load, though less than proportionally, which is why balance matters.']],
    [['Brake in a straight line, then ease off as you turn in', 'Release pressure as you add steering', 'Practise in two slow corners', 'Finish trailing before the apex'],
      ['Trail braking means…', ['Gradually releasing the brake while turning in', 'Braking after the apex', 'Using the handbrake'], 'You overlap the end of braking with the start of turning, trading braking grip for cornering grip.'],
      ['Why trail brake into slow corners?', ['Keeping load on the front tyres helps the car turn in and rotate', 'It cools the brakes', 'It saves fuel'], 'Front load gives front grip at turn-in, so the car changes direction more willingly.']],
    [['Brake release flows straight into throttle pick-up', 'Look for gaps where neither pedal is pressed', 'Use maintenance throttle mid-corner', 'Compare coasting between runs'],
      ['Coasting mid-corner (no brake, no throttle) is slow because…', ['The car is neither slowing efficiently nor accelerating, and the balance is unsettled', 'It overheats the tyres', 'It is against the rules'], 'Coasting wastes time and leaves the car\'s weight unsettled between the axles.'],
      ['Maintenance throttle is used to…', ['Keep the car balanced between entry and exit', 'Spin the rear tyres', 'Cool the engine'], 'A light, steady throttle settles the car and stops the weight rocking forwards.']],
    [['Turn in with a little brake still applied', 'Feel the rear go slightly light', 'Catch any over-rotation with small hands', 'Trail-braking ratio above 25%'],
      ['Too much trail braking at turn-in can cause…', ['Oversteer as the rear goes light', 'Power understeer', 'Wheelspin'], 'Heavy braking while turning lifts load off the rear, so the rear can slide.'],
      ['A car that will not turn in on entry may benefit from…', ['Carrying a little more brake into the turn', 'More throttle at turn-in', 'Braking earlier and coasting'], 'A little brake at turn-in keeps the front loaded and helps it bite.']]],
    [['Lifting off the throttle mid-corner in a rear-engined car tends to…', ['Shift weight forwards and can make the rear step out', 'Make the car understeer more', 'Have no effect'], 'Lift-off moves load to the front; with a heavy rear the tail can swing round.'],
     ['Which is a sign of good weight-transfer management?', ['Smooth, progressive pedal and steering inputs with few corrections', 'Sharp pedal stabs', 'Constant sawing at the wheel'], 'Smooth inputs move the weight gently, so the tyres are never shocked past their grip.']]],
  ['Throttle & Exits', 'Traction, gear choice and exit speed', 'throttle',
    ['Pick up the throttle as the steering unwinds', 'Manage wheelspin with gear choice and a smooth right foot', 'Prioritise exit speed onto straights'], [
    [['Throttle only once the steering starts to unwind', 'Squeeze the throttle, do not stab it', 'Note any lifts on exit', 'Traction control fixed at one level for the drill'],
      ['You should normally reach full throttle when…', ['The steering is unwinding and the car points at the exit', 'At turn-in', 'Before the apex in every corner'], 'Throttle and steering share the rear tyres\' grip. Less steering leaves more grip for acceleration.'],
      ['A throttle lift on the exit usually means you…', ['Picked up the throttle too early or too hard', 'Were in too high a gear', 'Had cold tyres'], 'If you have to lift, the throttle came in before the car could take it.']],
    [['Short-shift if the rear spins in low gears', 'Traction circle: less steering, more throttle', 'Watch for wheelspin flashes', 'Smooth right foot'],
      ['The traction circle shows that…', ['A tyre\'s grip is shared between braking or accelerating and cornering', 'Tyres grip more when hot', 'Steering adds grip'], 'Use some grip for cornering and less is left for accelerating or braking.'],
      ['To reduce wheelspin out of a slow corner you can…', ['Short-shift to a higher gear and squeeze the throttle', 'Use a lower gear', 'Add more steering'], 'A higher gear sends less torque to the wheels, so they spin less.']],
    [['Try the slow corner in two different gears', 'Compare speed at the next braking marker', 'Keep the revs in the power band', 'Note the faster gear'],
      ['Too low a gear out of a slow corner often leads to…', ['Wheelspin and a slower exit', 'More grip', 'Lower fuel use'], 'Too much torque at the wheels overwhelms the tyres.'],
      ['The best way to choose between two gears for a corner is to…', ['Compare speed at the end of the following straight', 'Pick the one that sounds better', 'Always use the lower gear'], 'Exit speed shows up at the end of the straight; that is the number that matters.']],
    [['Exit speed first, entry speed second', 'Full throttle as early as the car allows', 'Use all of the exit kerb', 'Throttle skill target 60+'],
      ['Why is exit speed so valuable?', ['It carries all the way down the following straight', 'It reduces brake wear', 'It keeps the tyres warm'], 'A small gain at the exit is multiplied by the length of the straight.'],
      ['Power oversteer happens when…', ['Too much throttle breaks traction at the rear of a rear-drive car', 'You brake too hard', 'You lift mid-corner in a front-drive car'], 'The driven rear tyres spin and slide, so the rear steps out.']]],
    [['Front-wheel-drive cars on the exit typically suffer from…', ['Power understeer if you add too much throttle while still turning', 'Power oversteer', 'Rear lock-ups'], 'The front tyres must steer and drive, so too much throttle makes them push wide.'],
     ['"Slow in, fast out" means…', ['Giving up a little entry speed to maximise exit speed', 'Driving slowly everywhere', 'Braking twice'], 'Most lap time is in the straights, so the exit matters more than the entry.']]],
  ['Tyre & Brake Thermodynamics', 'Operating windows, pressures, camber and brake fade', 'tyre',
    ['Keep tyres and brakes in their operating temperature window', 'Read hot pressures and temperatures across the tread', 'Understand understeer, oversteer and how heat changes balance'], [
    [['Check tyre temperatures after the out-lap', 'Judge hot pressures, not cold ones', 'Notice how the balance changes as tyres warm', 'Note which end slides first'],
      ['Below their operating window, tyres…', ['Have less grip and feel slippery', 'Have the most grip', 'Wear faster but grip more'], 'Rubber needs heat to grip; cold tyres are hard and slide early.'],
      ['Tyre pressure rises as a tyre heats up because…', ['The air inside expands with temperature', 'The rubber shrinks', 'Downforce pushes more air in'], 'Hot air expands, so pressure climbs from cold to hot. Set cold pressures to land on the hot target.']],
    [['Two warm-up laps before you push', 'No big slides on cold tyres', 'Small, quick corrections', 'Note when the grip comes in'],
      ['Sliding the car a lot will…', ['Overheat the tyre surface and reduce grip', 'Cool the tyres', 'Increase grip'], 'Sliding generates heat at the surface; past the window, grip falls.'],
      ['Understeer is when…', ['The front tyres lose grip first and the car runs wide', 'The rear tyres lose grip first', 'All four tyres lock'], 'In understeer the car turns less than you asked; in oversteer the rear slides and it turns more.']],
    [['Steering inputs smooth and early', 'Watch for one tyre much hotter than the rest', 'Brake temperatures: not glowing on every stop', 'Corrections under 3.5 per lap'],
      ['Brakes that are too hot will…', ['Fade: the same pedal pressure slows the car less', 'Grip more', 'Never lock'], 'Overheated pads and discs lose friction, so stopping distances grow.'],
      ['Fully open brake ducts…', ['Cool the brakes more, but in cold conditions can stop them reaching working temperature', 'Add downforce', 'Warm the tyres'], 'Ducts trade cooling against temperature; cold brakes grip less too.']],
    [['Tyres at working temperature before the push', 'Hot pressure targets met', 'Smooth inputs on the limit', 'Eight clean laps in a row'],
      ['Negative camber helps cornering because…', ['It keeps more of the tread flat on the road when the car rolls', 'It lowers the car', 'It cools the brakes'], 'As the body rolls, the loaded tyre leans; camber keeps its contact patch working.'],
      ['Inner, middle and outer temperatures across a tyre help you judge…', ['Camber and pressure', 'Gear ratios', 'Fuel load'], 'A hot inside edge suggests too much camber; a hot middle suggests pressure too high.']]],
    [['Hot pressures that are too high usually mean…', ['A smaller contact patch and less grip', 'More grip', 'Lower tyre temperatures'], 'Over-inflated tyres bulge in the middle, so less rubber touches the road.'],
     ['Why does the out-lap from the pits feel slow in many cars?', ['The tyres and brakes are below their operating temperature', 'The fuel tank is empty', 'The engine has a rev limit in the pits'], 'Cold tyres and brakes grip less until they are brought up to temperature.']]],
  ['Racecraft & Overtaking', 'Clean racing, starts, passing and defending', 'racecraft',
    ['Race wheel-to-wheel cleanly and leave racing room', 'Survive the start and gain places on lap one', 'Set up overtakes with a better exit and defend within the rules'], [
    [['Mirrors, radar or spotter set up', 'Leave a car\'s width at the exit when side by side', 'No moves under braking without an overlap', 'Target: 12 clean laps in a row'],
      ['A car with a significant overlap alongside you into a corner should be…', ['Left racing room: a car\'s width', 'Squeezed off the track', 'Brake-tested'], 'Once there is a real overlap, both cars are entitled to space through the corner.'],
      ['Safety-rating systems mostly reward…', ['Clean driving without incidents', 'Winning races', 'Fast lap times'], 'Safety rating measures incidents per corner, not results.']],
    [['Practise launches: clutch and revs', 'Pick a car to follow into turn one', 'Brake earlier on lap one than in qualifying', 'Survive turn one'],
      ['On lap one, you should generally brake…', ['A little earlier, because cold tyres and traffic reduce your margin', 'Later than ever', 'At your qualifying marker'], 'Cold tyres, full tanks and cars all around mean less grip and less room.'],
      ['The main goal of the first lap is…', ['Gaining places safely and not losing the race in turn one', 'Setting the fastest lap', 'Saving fuel'], 'You cannot win the race at turn one, but you can lose it.']],
    [['Set up the move a corner early with a better exit', 'Use the slipstream on the straight', 'Commit or abort before the braking zone', 'Throttle skill 60+'],
      ['The best overtakes are usually set up by…', ['Getting a better exit from the corner before the straight', 'Braking as late as possible from far behind', 'Pushing the other car wide'], 'A better exit gives a run down the straight and an easy pass before the braking zone.'],
      ['Slipstreaming works because…', ['The car in front punches a hole in the air, so you have less drag', 'It adds downforce', 'It cools your engine'], 'Less drag behind another car means more speed on the straight.']],
    [['One defensive move per straight', 'Defend the inside before the braking zone', 'Consistent laps under pressure', 'Lap spread under 1%'],
      ['Most racing rules allow how many defensive moves on a straight?', ['One', 'As many as you like', 'None at all'], 'One change of line to defend; weaving or moving in the braking zone is penalised.'],
      ['Covering the inside into a corner usually costs…', ['Exit speed, leaving you exposed on the next straight', 'Nothing', 'Fuel'], 'The tighter defensive line compromises the exit, so the attacker may get a run.']]],
    [['A "dive-bomb" from too far back usually ends with…', ['Missing the apex or causing contact', 'A clean pass', 'Better tyre wear'], 'Without an overlap or the speed to make the corner, the move fails or hits the other car.'],
     ['A blue flag means…', ['A faster car is about to lap you: let it through safely', 'The track is wet', 'The session is stopped'], 'Blue flags warn of a faster car approaching to lap you.']]],
  ['Setup Engineering & Telemetry Self-Analysis', 'Read data like an engineer and test one change at a time', 'telemetry',
    ['Read speed, brake and throttle traces against a reference lap', 'Use your theoretical best to find where time is lost', 'Run fair A/B setup tests with one change at a time'], [
    [['Record a clean reference lap', 'Overlay speed and brake traces', 'Find the corner with the biggest minimum-speed loss', 'Choose one corner to fix'],
      ['In a speed trace, the lowest point in a corner shows…', ['The minimum corner speed', 'The braking point', 'Top speed'], 'Minimum speed is a key comparison: a higher minimum usually means a faster corner.'],
      ['Comparing your brake trace with a faster lap mainly shows…', ['Where and how hard you brake compared with them', 'Your fuel use', 'Your tyre pressures'], 'Brake traces reveal braking point, peak pressure and how you release.']],
    [['Know your theoretical best (best sectors)', 'Pick the sector with the biggest loss', 'Change one thing per run', 'Gap to theoretical under 0.6 s'],
      ['Your theoretical best lap is…', ['Your best sectors (or segments) combined into one lap', 'The track record', 'Your average lap'], 'It shows what you have already proven you can do, just not all in one lap.'],
      ['Why change only one thing at a time?', ['So you know which change caused the difference', 'Because it is a rule', 'To save tyres'], 'Two changes at once can cancel out or hide each other.']],
    [['Baseline setup saved', 'One change only (for example the rear anti-roll bar)', 'Same tyre condition for run A and run B', 'Compare five-lap averages, not one lap'],
      ['Softening the rear anti-roll bar generally…', ['Increases rear grip and reduces oversteer', 'Increases oversteer', 'Raises top speed'], 'A softer bar lets that axle roll more and keep more grip, moving the balance toward understeer.'],
      ['To compare two setups fairly, use…', ['An average of several laps on similar tyres and fuel', 'Your single best lap', 'The first lap only'], 'Averages remove one-off good or bad laps.']],
    [['Review telemetry between runs', 'Fix the biggest loss first', 'Five laps within 1%', 'Gap to theoretical under 0.5 s'],
      ['Adding rear wing usually gives…', ['More rear downforce and stability, with more drag', 'Less drag', 'More front grip only'], 'Wing adds downforce at the cost of straight-line speed.'],
      ['A throttle trace with many small dips mid-corner suggests…', ['You are unsure of the grip and lifting to balance the car', 'Perfect technique', 'An engine fault'], 'Dips are hesitation; a confident trace is one smooth squeeze.']]],
    [['Lowering tyre pressure (within the window) typically…', ['Enlarges the contact patch and can add grip, but builds more heat', 'Always reduces grip', 'Has no effect'], 'Lower pressure flattens the patch; too low overheats and wears the tyre.'],
     ['The car understeers only in slow corners. A sensible first change is…', ['Soften the front anti-roll bar (or stiffen the rear)', 'Add rear wing', 'Raise all tyre pressures a lot'], 'Slow-corner balance is mechanical, so the anti-roll bars are the right tool; wing works at speed.']]],
  ['Endurance & Stint Management', 'Tyres, fuel and strategy over a full stint', 'stint',
    ['Hold a consistent pace that protects the tyres', 'Hit a fuel target with lift and coast', 'Plan pit windows, in-laps and out-laps'], [
    [['Plan the stint length before you start', 'Smooth inputs to protect the tyres', 'Check temperatures every five laps', 'Lap spread under 1%'],
      ['Over a long stint, being smooth matters because…', ['It keeps tyre temperatures and wear under control', 'It looks better', 'It makes the fuel tank bigger'], 'Aggressive inputs overheat and wear the tyres, so pace falls away later.'],
      ['Tyre degradation shows up in the data as…', ['Lap times slowly rising and less grip on exits', 'Higher top speed', 'Lower brake temperatures'], 'Worn tyres give less traction, so exits and lap times suffer.']],
    [['Avoid wheelspin to save the rear tyres', 'Lift and coast only where planned', 'Target a lap-time window, not maximum pace', 'Spread under 1%'],
      ['The fastest race pace is usually…', ['A consistent pace you can hold for the whole stint', 'Flat out until the tyres give up', 'As slow as possible'], 'A pace you can repeat wins over one that collapses late in the stint.'],
      ['Wheelspin on exits over a stint will…', ['Overheat and wear the driven tyres faster', 'Improve grip', 'Save fuel'], 'Spinning tyres scrub rubber and add heat.']],
    [['Know your fuel use per lap', 'Lift and coast: lift 50–100 m before the braking marker', 'Short-shift on straights if needed', 'Hit the fuel target'],
      ['Lift and coast saves fuel by…', ['Lifting off the throttle before the braking point, so the engine burns less', 'Braking later', 'Using a lower gear'], 'You lose a little time at the end of the straight but save fuel every lap.'],
      ['To work out fuel for a race you need…', ['Fuel used per lap × laps, plus a safety margin', 'The tank size only', 'Your top speed'], 'Per-lap use times distance, plus a margin for formation laps and safety cars.']],
    [['Plan the pit window', 'In-lap and out-lap at full attack', 'Track position vs tyre advantage', 'Spread under 0.8% over the stint'],
      ['An undercut works when…', ['Fresh tyres after an earlier stop gain time on a rival who stays out', 'You stop later than the rival', 'You never stop'], 'New tyres are faster; the laps on them can be enough to come out ahead.'],
      ['Why do in-laps and out-laps matter so much?', ['Time gained or lost there decides who comes out ahead after the stops', 'They do not count', 'They are always run behind the safety car'], 'The stop itself is fixed; the laps around it are where you win or lose places.']]],
    [['"Double stinting" tyres means…', ['Running one set of tyres for two fuel stints', 'Using two sets at once', 'Two drivers sharing one stint'], 'Saving a tyre change saves pit time if the tyres can last.'],
     ['A fuel-saving target of about 2% per lap is easiest to hit by…', ['Lifting a little earlier before the biggest braking zones', 'Driving slower everywhere', 'Switching the engine off on straights'], 'Lift and coast into heavy braking zones saves the most fuel for the least time.']]],
  ['Wet Weather & Changeable Grip', 'Rain lines, spray and the dry-tyre crossover', 'wet',
    ['Find grip off the dry line when it rains', 'Brake and accelerate smoothly when grip is low', 'Judge the crossover between wet and slick tyres'], [
    [['Check the forecast and track grip before you go out', 'Lower force feedback slightly to feel slides early', 'Hydration and posture for 30 minutes', 'Smooth inputs from lap one'],
      ['In the wet, the normal racing line is often slower because…', ['Rubber laid on the dry line becomes very slippery when wet', 'It is longer', 'It runs closer to the pit wall'], 'Rubber and oil on the dry line turn greasy in the rain; the grip is often off-line.'],
      ['Aquaplaning happens when…', ['A film of water lifts the tyre off the road surface', 'The tyres are too warm', 'You brake too late'], 'Standing water can build up under the tyre faster than the tread clears it.']],
    [['Leave extra gap in spray: you see less', 'Mirrors before every braking zone', 'Brake earlier and more gently', 'Clean laps in traffic'],
      ['In spray, the safest following gap is…', ['Larger than in the dry, because you see less and stop less quickly', 'The same as in the dry', 'Closer, to stay in the tow'], 'Visibility and braking grip are both reduced, so you need more room.'],
      ['When grip is low, your inputs should be…', ['Smoother and more progressive', 'Quicker', 'Bigger'], 'Low grip punishes sudden inputs; gentle ones keep the tyres within their limit.']],
    [['Search for grip off the dry line (try wider lines)', 'Brake in a straight line with a lower peak', 'Avoid painted kerbs and white lines', 'Lock-ups under 0.3 per lap'],
      ['Painted lines and kerbs in the rain…', ['Are very slippery: avoid them when braking or accelerating', 'Give extra grip', 'Dry out first'], 'Paint does not drain or grip like tarmac, so it is slippery when wet.'],
      ['A drying track means…', ['A dry line appears and grip changes lap by lap', 'Grip falls', 'Nothing changes'], 'As the line dries, grip rises quickly where cars run, so references keep moving.']],
    [['Re-check grip every lap as conditions change', 'Know the crossover point for slicks', 'Consistent laps through changing grip', 'Target: 25 clean laps in a row'],
      ['The "crossover" in changeable conditions is…', ['The point when slicks become faster than wets (or the other way round)', 'A type of overtake', 'A pit-lane penalty'], 'Changing tyres at the crossover is where races are won or lost.'],
      ['Wet tyres on a drying track will…', ['Overheat and wear quickly', 'Last longer', 'Get grippier'], 'Soft wet compounds need water to cool them; on a dry line they overheat.']]],
    [['Braking in the wet should be…', ['Earlier, with a lower peak pressure and a smooth release', 'Later and harder', 'Done with the handbrake'], 'Lower grip means less braking force is available before the tyres lock.'],
     ['Why use a higher gear out of slow corners in the wet?', ['Less torque at the wheels reduces wheelspin', 'It adds downforce', 'It saves the brakes'], 'A higher gear softens the power delivery so the tyres can grip.']]],
  ['Qualifying Execution', 'Routines, out-laps and one committed lap under pressure', 'quali',
    ['Follow the same preparation routine every session', 'Prepare tyres on the out-lap and find space', 'Deliver one clean, committed lap under pressure'], [
    [['Same pre-session routine every time', 'Out-lap: warm tyres and brakes progressively', 'Find clear track before the push lap', 'Four laps within 1%'],
      ['A good qualifying out-lap…', ['Brings tyres and brakes up to temperature and finds a gap in traffic', 'Is driven flat out', 'Is not needed'], 'The push lap is only as good as the preparation and the space around you.'],
      ['A pre-race routine helps because…', ['It makes your preparation automatic so you can focus under pressure', 'It is a rule', 'It saves fuel'], 'Routines remove decisions, so attention goes to driving.']],
    [['One mistake does not end the session', 'Focus on process: markers and inputs, not the lap time', 'Breathe on the straights', 'Seven laps within 1%'],
      ['Focusing on "process" under pressure means…', ['Concentrating on markers and inputs rather than the result', 'Thinking about the championship', 'Watching the timing screen'], 'Process keeps your attention on the things that make the lap time.'],
      ['For many cars, the best grip from a new set of tyres comes…', ['On the first one or two push laps, so they must count', 'Only after ten laps', 'At the end of the race'], 'Fresh tyres peak early in many cars, which is why qualifying runs are short.']],
    [['Low fuel for qualifying', 'One out-lap, one push lap', 'Use a tow only if planned', 'Two valid flying laps'],
      ['Qualifying on low fuel is faster because…', ['The car is lighter', 'The engine makes more power', 'The tyres run colder'], 'Less weight means better braking, cornering and acceleration.'],
      ['In qualifying, a lap that breaks track limits…', ['Is usually deleted, so a slightly safer clean lap beats a fast invalid one', 'Counts with a small penalty', 'Is fine'], 'Deleted laps score nothing; a valid lap always beats an invalid one.']],
    [['Know your target lap time', 'Clean, committed push lap', 'Gap to theoretical under 0.35 s', 'Six laps within 1%'],
      ['In a two-part qualifying (Q1/Q2), the main risk in Q1 is…', ['Being knocked out by not setting a safe lap early', 'Using too much fuel', 'Overheating the engine'], 'Bank a safe lap first, then improve.'],
      ['Using a tow (slipstream) in qualifying needs…', ['A gap big enough that dirty air does not ruin your corners', 'Following bumper to bumper', 'No planning at all'], 'Too close and you lose downforce in the corners; too far and there is no tow.']]],
    [['Why do many drivers set their best lap on the final run?', ['The track rubbers in and grip rises through the session', 'The fuel gets heavier', 'The tyres cool down'], 'More cars lay more rubber, so the track gets faster as the session goes on.'],
     ['A Hyperpole-style shootout rewards…', ['One perfect lap under pressure', 'Long-run pace', 'Fuel saving'], 'A shootout is a single-lap test of execution.']]],
  ['Final Assessment & Graduation', 'Prove it on telemetry and graduate', 'radar',
    ['Show consistent, top-split pace on real telemetry', 'Give clear engineering feedback and coach yourself', 'Pass the final braking, trail-braking and consistency assessment'], [
    [['Top-split pace check: lap spread under 0.6%', 'Same routine as qualifying', 'Record the session for review', 'Write down three strengths'],
      ['A lap spread under 0.6% shows…', ['Very consistent pace close to your best', 'Fast single laps only', 'Slow laps'], 'Tight spread is the mark of a driver who can repeat their best.'],
      ['The best way to measure progress over months is…', ['Comparing telemetry and lap data with your earlier sessions', 'Memory', 'Forum posts'], 'Data does not forget; compare like with like.']],
    [['Feedback names the corner, the phase and the symptom', 'Same words every time (entry, mid, exit)', 'One change per run', 'Write the debrief'],
      ['Good feedback to an engineer sounds like…', ['"Turn 3, mid-corner, the front pushes wide on throttle"', '"The car feels bad"', '"Make it faster"'], 'Location, phase and symptom tell the engineer exactly what to change.'],
      ['Splitting a corner into entry, mid and exit helps because…', ['Each phase has different setup causes and fixes', 'It sounds professional', 'It is required'], 'Entry problems and exit problems are solved with different changes.']],
    [['Pick the biggest loss from the telemetry', 'Write one fix and drive it', 'Potential under 0.6 s', 'Review: did it work?'],
      ['A good self-coaching loop is…', ['Measure, pick one fix, drive it, review', 'Drive more laps without changes', 'Change the setup every lap'], 'A closed loop with one variable is how professionals improve.'],
      ['Potential (the gap to your theoretical best) under 0.6 s means…', ['Your laps are close to your best sectors combined', 'You are slow', 'You have no data'], 'A small gap means you are putting your best sectors together.']],
    [['Warm-up routine done', 'Know the braking, trail-braking and consistency targets', '15 clean laps in a row', 'Calm, process focus'],
      ['What does the final assessment check from telemetry?', ['Braking, trail braking, consistency and clean laps', 'Only top speed', 'Only fuel use'], 'The final drill is scored on real telemetry from your session.'],
      ['After graduating, the best next step is…', ['Keep a training routine and race in competitive leagues', 'Stop practising', 'Only drive time trials'], 'Skills fade without practice; racing others keeps them sharp.']]],
    [['For a fast, clean race, what comes first?', ['Consistency and clean laps, then pace', 'Pace only', 'Overtaking only'], 'You cannot use pace you cannot repeat or keep on the track.'],
     ['A driver brakes early, coasts, then picks up the throttle late. What should they fix first?', ['The brake release into the throttle (no coasting)', 'Top speed', 'Gear ratios'], 'Removing the coasting phase is the biggest and simplest gain.']]]
]

export const MODULE_EXAM_PASS = 8
export const MODULE_EXAM_SIZE = 10
export const ACADEMY_MODULES: AcademyModule[] = SRC.map(([title, theme, diagram, objectives, weeks, exam], i) => {
  const month = i + 1
  const m = PROGRAMME[i]
  return {
    month, code: `AMA-${String(month).padStart(2, '0')}`, title, theme, colour: m.colour, diagram, objectives,
    weeks: weeks.map(([checklist, q1, q2], w) => { const weekId = m.weeks[w].id; return { weekId, checklist, questions: [arrange(`${weekId}-aq1`, q1), arrange(`${weekId}-aq2`, q2)] } }), // "aq" ids: old auto-quiz answers (-q1..-q3) are not counted as these questions
    examOnly: exam.map((q, k) => arrange(`exam-m${month}-x${k + 1}`, q))
  }
})
export const academyModule = (month: number) => ACADEMY_MODULES[Math.max(1, Math.min(12, month)) - 1]
export function academyWeek(weekId: string): AcademyWeek | undefined {
  for (const m of ACADEMY_MODULES) { const w = m.weeks.find((x) => x.weekId === weekId); if (w) return w }
  return undefined
}
/** Authored quiz for a programme week (replaces the old auto-generated key-point quiz). */
export const weekQuiz = (w: Pick<Week, 'id'>): AcademyQuestion[] => academyWeek(w.id)?.questions ?? []
export const weekQuizIds = (w: Pick<Week, 'id'>) => weekQuiz(w).map((q) => q.id)
/** The 10-question Module Exam: the module's eight week questions + two exam-only questions, in a stable shuffled order. */
export function moduleExam(month: number): AcademyQuestion[] {
  const m = academyModule(month)
  const all = [...m.weeks.flatMap((w) => w.questions), ...m.examOnly]
  return [...all].sort((a, b) => hash(`exam${month}${a.id}`) - hash(`exam${month}${b.id}`))
}

// ───────────────────────────── progress

export interface ExamResult { score: number; total: number; passed: boolean; at: string }
export interface AcademyProgress { exams: Record<string, ExamResult>; checklists: Record<string, string[]>; graduatedAt?: string }
export const academyOf = (p: Pick<Progress, 'academy'>): AcademyProgress => ({ exams: { ...(p.academy?.exams ?? {}) }, checklists: { ...(p.academy?.checklists ?? {}) }, graduatedAt: p.academy?.graduatedAt })
/** Score a module exam from answers (question id → option index). */
export function scoreExam(month: number, answers: Record<string, number>): { score: number; total: number; passed: boolean } {
  const qs = moduleExam(month)
  const score = qs.filter((q) => answers[q.id] === q.correct).length
  return { score, total: qs.length, passed: score >= MODULE_EXAM_PASS }
}
/** Record an exam attempt: the best attempt is kept (a pass is never overwritten by a fail, and a worse fail never replaces a better one). */
export function recordExam(p: Progress, month: number, answers: Record<string, number>, at = new Date().toISOString()): Progress {
  const a = academyOf(p)
  const r = scoreExam(month, answers)
  const prev = a.exams[String(month)]
  // v1.5.38 audit: a failed retake used to overwrite a better failed score (the Skill Radar and "Best" chip went down)
  const keep = !!prev && (prev.passed ? !r.passed || prev.score >= r.score : !r.passed && prev.score >= r.score)
  const exams = { ...a.exams, [String(month)]: keep ? prev : { ...r, at } }
  const next: Progress = { ...p, academy: { ...a, exams } }
  return graduationStatus(next).graduated && !a.graduatedAt ? { ...next, academy: { ...next.academy!, graduatedAt: at } } : next
}
export function toggleChecklist(p: Progress, weekId: string, item: number): Progress {
  const a = academyOf(p)
  const key = String(item)
  const cur = new Set(a.checklists[weekId] ?? [])
  cur.has(key) ? cur.delete(key) : cur.add(key)
  return { ...p, academy: { ...a, checklists: { ...a.checklists, [weekId]: [...cur].sort() } } }
}
export const checklistDone = (p: Progress, weekId: string) => { const w = academyWeek(weekId); return !!w && (academyOf(p).checklists[weekId]?.length ?? 0) >= w.checklist.length }
export const examsPassed = (p: Pick<Progress, 'academy'>) => Object.values(academyOf(p).exams).filter((e) => e.passed).length
/** Months whose module exam is passed (used by the licence centre). */
export const examPassedMonths = (p: Pick<Progress, 'academy'>) => Object.entries(academyOf(p).exams).filter(([, e]) => e.passed).map(([m]) => Number(m))

export const FINAL_DRILL_ID = 'm12w4-drill'
export function graduationStatus(p: Progress): { graduated: boolean; exams: number; finalDrill: boolean; drillsVerified: number; missing: string[] } {
  const exams = examsPassed(p)
  const passed = new Set(p.drillResults.filter((d) => d.passed).map((d) => d.drillId))
  const finalDrill = passed.has(FINAL_DRILL_ID)
  const drillsVerified = PROGRAMME.flatMap((m) => m.weeks).filter((w) => passed.has(w.drill.id)).length
  const missing: string[] = []
  if (exams < 12) missing.push(`${12 - exams} module exam${12 - exams === 1 ? '' : 's'} to pass`)
  if (!finalDrill) missing.push('the Month 12 final drill to pass on telemetry')
  return { graduated: exams >= 12 && finalDrill, exams, finalDrill, drillsVerified, missing }
}

/** Stamp the graduation date the first time every requirement is met (called after a drill or exam is recorded). */
export function markGraduation(p: Progress, at = new Date().toISOString()): Progress {
  const a = academyOf(p)
  return !a.graduatedAt && graduationStatus(p).graduated ? { ...p, academy: { ...a, graduatedAt: at } } : p
}

export interface RadarAxis { id: string; label: string; months: number[]; value: number }
const AXES: { id: string; label: string; months: number[] }[] = [
  { id: 'braking', label: 'Vision & Braking', months: [1, 3] }, { id: 'line', label: 'Line Theory', months: [2] }, { id: 'control', label: 'Car Control', months: [4, 5] },
  { id: 'thermal', label: 'Tyres & Brakes', months: [6] }, { id: 'racecraft', label: 'Racecraft', months: [7] }, { id: 'engineering', label: 'Engineering', months: [8] },
  { id: 'stint', label: 'Stint Management', months: [9] }, { id: 'wet', label: 'Wet Weather', months: [10] }, { id: 'quali', label: 'Qualifying', months: [11, 12] }
]
/** Module mastery 0..1: 40% week questions answered correctly, 30% module exam score, 30% drills passed on real telemetry. */
export function moduleMastery(p: Progress, month: number): number {
  const m = academyModule(month)
  const qs = m.weeks.flatMap((w) => w.questions)
  const quiz = qs.filter((q) => p.quizzes?.[q.id] === true).length / qs.length
  const ex = academyOf(p).exams[String(month)]
  const exam = ex ? ex.score / ex.total : 0
  const passed = new Set(p.drillResults.filter((d) => d.passed).map((d) => d.drillId))
  const drills = PROGRAMME[month - 1].weeks.filter((w) => passed.has(w.drill.id)).length / 4
  return Math.round((quiz * 0.4 + exam * 0.3 + drills * 0.3) * 100) / 100
}
export function skillRadar(p: Progress): RadarAxis[] {
  return AXES.map((a) => ({ ...a, value: Math.round((a.months.reduce((s, m) => s + moduleMastery(p, m), 0) / a.months.length) * 100) / 100 }))
}
