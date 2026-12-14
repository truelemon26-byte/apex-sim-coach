# 3D Models

Source of truth for driver clothing. These are the high-quality GLBs.
`src/renderer/src/assets/attire3d/` holds the smaller meshopt copies the app ships.

```
suits/    one GLB per suit, Mixamo rig, same bind pose as the driver
gloves/   one GLB per glove set
boots/    one GLB per boot set
```

A piece binds by bone name onto the driver. The app hides `Slot_suit`,
`Slot_gloves` or `Slot_boots` and attaches the piece. Do not shrinkwrap
these onto a new body. If a file will not bind, its bone names carry a
`_1` suffix (`mixamorigHips_1`). Strip that suffix so they match
`mixamorig:Hips` on the driver.
