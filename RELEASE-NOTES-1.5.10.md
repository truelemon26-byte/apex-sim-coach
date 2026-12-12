# Apex Sim Coach 1.5.10

## Clean race overalls: no collar shards, no armpit tearing
- **Root cause:** the scanned overalls had unwelded mesh seams. The seams split apart in raised-arm emotes, which showed as collar shards and torn shoulders and armpits.
- **Fix:** all 10 overalls (Purple Sparco, Sparco Black, Yokohama Teal, Martini GT, Navy Team, Petronas Works, Renault Blue, Sodi Kart, White Team and the starter whites) are rebuilt on one welded, smoothed shell. The shell is made from the driver's own body, has clean cuts at the neck, wrists and ankles, and uses the body's exact bone weights, so it deforms like the body in every animation. Each suit's livery and fabric detail are baked onto this shell.
- **Starter kit:** the driver model's old split torso (the source of the shoulder and collar shards) is never shown whole any more. With no overalls equipped, or on the "driver's own kit" try-on, the driver wears the clean rebuilt starter overalls.
- **Neck:** the fireproof under-layer at the collar now lines up correctly. Before, the quantized model made it invisible, which left a jagged skin edge showing in emotes.

## Helmets fit properly
- All 11 helmets are resized to a realistic 0.255–0.265 m, and the head shrinks slightly inside a worn helmet. There's no bobblehead look and no gap at the chin.

## Attire always loads
- Fixed a load race where quickly switching or equipping gear could leave the driver showing "nothing equipped", with the body poking through.

## Shop
- The Overalls, Gloves and Boots tabs have new 960×720 studio product shots for all 17 pieces.
- Every Shop card is now top-aligned. The Starter Gloves and Starter Boots cards were vertically centred.

## AI rivals progress with you
- AI drivers no longer stay fixed at their starting stats. Every real round develops every AI driver in the series: pace (AI level), racecraft (wheel-to-wheel aggression) and consistency.
- Rising talents develop fastest and veterans slowest. Podiums, wins and racing close to you speed up growth, and so does being beaten by you.
- Growth tapers toward hard caps, so grids stay inside AC's AI band and stay competitive. Progress is saved, follows promoted drivers into the next series, and shows in the rivals panel as "+N (this season)".
