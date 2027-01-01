# Apex Sim Coach 1.5.8

## A new, finger-rigged 3D driver
- Your career driver is now Liam's new Meshy male driver, rigged in Blender with **all 10 fingers** (five three-segment chains plus tip on each hand, skinned and weight-checked). Hands bend with a grip and close into a fist.
- **Quality kept:** original-resolution PBR textures (4096² colour and normal, 2048² metal/roughness, WebP), a high-detail mesh, and meshopt compression. The driver GLB is 6 MB.
- **31 animations at 60 fps**, every keyframe kept (retargeted onto the new skeleton with rest-pose alignment, fingers animated).

## Mix and match: helmets, overalls, gloves, boots
- Each slot is its own 3D piece fitted in Blender to the new driver (no gaps, no clipping, no rotated pieces): 11 helmets, 10 overalls, 4 glove pairs and 3 boot pairs. Any combination works and every piece is bought and equipped independently.
- The driver's own hands and feet hide under gloves and boots; layering is sleeve under glove cuff, trouser leg tucked into boot.
- **New in the shop:** four overalls (Sparco black/orange, Sparco Prime purple, GT heritage white, Yokohama teal), purple Sparco boots and TRUEFORCE strapped gloves, each with a name, description and Apex Credit price.
- **Racewear with no 3D model is gone.** Paid items are refunded once in your ledger and your kit falls back to the free white starter kit.
- **Helmet On / Off** button in the 3D viewer (saved). Off shows the bare head.

## Animations and the Emotes shop
- **3 idle animations** (Idle, Long breathe and look around, Alert) are free and take turns automatically with smooth cross-fades while your driver stands idle.
- **5 base animations** are free: One-hand wave, Big hello wave, Victory fist pump, Both hands up, Big heart.
- **23 Emotes** are sold in Driver & kit → Emotes for 400–3,000 Apex Credits through the ledger. You cannot buy one twice, it plays straight away, and it fades back to the idle loop. Walking and running clips stay on the spot.

## Under the hood
- New `tests/driver-158.test.ts` covers mix and match, purchases and persistence, idles, the base pack, Emotes, and GLB integrity (10 finger chains, 31 clips).
