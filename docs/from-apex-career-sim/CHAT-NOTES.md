# Session notes

1. Audit of apex-sim-coach. Races did not end at session end. FPS drop on race entry. Work kept on `grok/apex-sim-coach-FIX`, separate from Qwen.
2. Telemetry session-end, coach data, save create/load/delete, and narrator last-said were fixed.
3. Crash, telemetry and performance logging added. Sharp stub added so packaging works.
4. `1.5.2FIX.exe` built from the branch. It does not include later wardrobe work.
5. Clothing: the high-quality GLBs are the source of truth, not a shrinkwrapped shell. They live in `3D-Models/`.
6. A raw bind that hid the driver body looked torn. The app's own bind (SODI shot) is the correct result.
7. Boots are low poly and stop at the foot. Ankles look poor. Armpit stretches in A-pose. A refined mesh extends the boot and eases the pit.
8. Wardrobe tool: drag and drop, 3D viewer, approve, reject, Send to wardrobe. Send writes the piece into the app's wardrobe folder and the repo attire folder, and strips `_1` from bone names.
9. This repo, Apex Career Sim, is the clean pack of that work.
