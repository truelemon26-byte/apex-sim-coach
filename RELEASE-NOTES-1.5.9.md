# Apex Sim Coach 1.5.9

## Race attire rebuilt: no holes, no shredding
- **Root cause:** the old fitting step unposed each scanned overall from an A-pose to a T-pose. That pulled the torso sides into arm "wings". It then deleted the faces bridging arm and torso, the legs and the cuffs, so the shoulders, armpits and groin went missing. A cleanup pass deleted even more. The viewer hides the driver's body under worn gear, so every hole showed straight through to the background.
- **Fix:** all 10 overalls, 4 glove pairs and 3 boot pairs are rebuilt from the driver's own body surface for that slot. They are watertight and skinned to the same skeleton, so they can't tear in any animation. The colour and detail are baked from the original scans. The 10-finger rig, the 11 helmets with Helmet On/Off and all 31 animations are unchanged.
- The Overalls, Gloves and Boots shop tabs now match the Helmets listings: warm dark studio product shots and the same card layout. The "3D piece" pill is gone, and the Renault card's Legends button no longer clips.

## Garage: green upgrade preview
- In the Engine bay (3D), selecting, hovering or focusing a part (or pressing **Preview upgrade**) shows a green segment past the current fill on Acceleration, Top speed and Handling, with a green **+N** beside the number. The values come from the real next-level upgrade maths, and nothing shows at the top level.

## Manufacturer clubs
- There are 15 new one-make club series modelled on the VW Club: Alfa Romeo, Honda, Peugeot, Audi, Ford, Toyota, Mercedes-Benz, Hyundai, Renault, Opel, BMW, Lotus, McLaren, Porsche and Ferrari.
- **Entry:** you must own one of that brand's eligible cars. The AI race in the same brand's cars, and costs and payouts follow the club's parent series.
- **Prize:** the champion wins the brand's flagship car, delivered to the Garage. If you already own it or the garage is full, you get its resale value instead. The VW Club now awards its flagship too.
- Season planner: a series picker for your car's own series and its club, plus club cards showing the entry cars and the prize.

## ElevenLabs is the only narration voice
- Menus, briefings, the race engineer, debriefs and driver names all use ElevenLabs only. The Windows, browser, Kokoro and Piper voices are never used.
- With no key, offline with nothing cached, or on an error, narration stays silent. Settings shows a clear notice.

## Soundtrack: 8 new tracks
- Redline on the Asphalt, Claim We Crown, Velocity of Dawn, Blue Lights Run, Fast Lane Payday, Built From The Frame, Luxury Cruise and Drifting Cars, all with cover art.
