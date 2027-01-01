# Apex Career Sim Beta 1.0.9

AI difficulty no longer jumps by about ten seconds a lap.

In Beta 1.0.8 the field centre was your try-out level, and then three extra bonuses were added on top:

- event tier, up to +3
- European championship +2, International +4
- front-runners up to +3, and driving style could push that to +4

A top-five finish also raised the whole field by 1, with no check against your lap time, until the level sat on 92. In Assetto Corsa one AI point is about 0.7% of a lap (about 1 second on a 2:20 lap). Ten stacked points is the gap that takes you from racing in the top five to being ten seconds off them.

## What 1.0.9 does

- Each series has its own AI level. A new class starts from a related class you have already raced, or from your average, or from the try-out. Changing tier or region does not add AI points.
- After a real race the level moves from your clean pace (best lap blended with your median clean lap) against the edge of the top 3 in your class. Qualifying is used when Assetto Corsa recorded those laps.
- The step is symmetric and smoothed over the last 3 races. A new class can move by at most 4 points in a race. After that the cap is 2 points (about 1.4 seconds on a 2:00 lap, about 2 seconds on a 2:20 lap).
- A gap bigger than 3% on a wet, retired, or one-lap sample is ignored. A clean gap that large is clamped to 3% and then to the step cap.
- The fastest AI is at most 2 points ahead of the class centre. Driver skill order is unchanged. Ballast and restrictor still only even out small car differences.
- A Beta 1.0.8 save whose level had walked well above the try-out is brought back into that band for the next race.
- Settings → Career shows the class level, a manual trim from −10 to +10, and a lock. The weekend grid states the level and why it last changed.

AI level stays inside Assetto Corsa's 70–100 range.

## Crashes and damage

Practice, Qualifying and Race now keep crash damage for the player's car even when the session ends as a DNF or Assetto Corsa closes early. AI cars' crashes are recorded as well. A wrecked rival's lap is not used as their pace, so a crash cannot jump AI difficulty or turn a finished session into a DNF.

## 2REAL 2.2.17

The traffic app Apex installs is `2REAL_App_2.2.17-early-access.zip` (`TrafficTool/` goes to `apps\lua\TrafficTool`). A previous install is removed first (`apps\lua\TrafficTool`, `cache\lua` and `cache\lua_shaders`). Shutoko `traffic.json` files are copied only onto a Shutoko track that is already installed, and an existing `traffic.json` is left alone. `2REAL_Carpack_2.2.zip` is installed after the app, into `apps\lua\TrafficTool\data`. The old folder is not deleted until the app zip is available.

Installer: `Apex-Career-Sim-Beta-1.0.9-Setup.exe` (pre-release, same as 1.0.8, so it does not replace a stable Latest release).
