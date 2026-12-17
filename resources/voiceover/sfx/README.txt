Sound-effect slots for Apex Sim Coach.

Put one audio file per slot here, named after the slot id, e.g. sfx.win.mp3, sfx.podium.wav, sfx.purchase.ogg.
Supported formats: mp3, wav, ogg, flac, m4a, aac, webm, opus. Any other format will be converted for you.
A slot with no file falls back to the app's earlier synthesised sound (or an older slot) where there was one,
otherwise it stays silent. Missing files never cause an error. Nothing plays while Assetto Corsa is running.

22 slots (1.5.36), all filled with Liam's files in 1.5.37:
  Original 14: sfx.win, sfx.podium, sfx.trophy, sfx.championship, sfx.sponsor, sfx.purchase, sfx.levelup,
               sfx.posgain, sfx.poslose, sfx.tryout, sfx.invite, sfx.confirm, sfx.back, sfx.lightsout
  New in 1.5.36: sfx.garage_door, sfx.repair, sfx.engine_start, sfx.press_camera, sfx.damage_warn,
               sfx.rival_alert, sfx.drill_pass, sfx.mail_in

Slot list, trigger events and fallbacks: docs/VOICEOVER.md.

1.5.37: Liam's compiled SFX pack fills every slot. Files are his MP3s as supplied, except four very quiet clips
(sfx.back, sfx.poslose, sfx.engine_start, sfx.garage_door) which were given a clean gain boost (no clipping).
Licence ceremony clips live in resources/licences/sfx/{reveal,firework,celebrate}.mp3 (celebrate gained -2 dB to avoid clipping).
All sound effects are credited to Liam.

Phase 2 (ambient bed): sfx.paddock_ambient
  An optional looping paddock ambience under the menus and career screens (crowd murmur, distant air tools, PA).
  Put Liam's file here as sfx.paddock_ambient.<ext> (mp3/ogg/wav, ideally 30-120 s and loop-clean). Until then it is
  silent, with no error. Settings → Career → Audio has an on/off toggle and its own volume (default 25%).
  It pauses while Assetto Corsa runs and while the start-up intro is on screen, is never stacked (one player for the
  whole app) and is released when the race tray stops all audio. Not one of the 22 one-shot effect slots above.
  Credited to Liam like every other sound effect.
