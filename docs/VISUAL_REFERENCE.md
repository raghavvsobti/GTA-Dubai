# Visual reference

This page says where the look of Drive Dubai comes from, what the licences are, and how to rebuild it.

## Satellite colour of the ground

The ground colour comes from Sentinel-2 L2A scenes, bands B04, B03 and B02, at 10 m per pixel. The scenes are public on AWS. They were taken in October and November 2026.

Attribution to show in the game credits: Contains modified Copernicus Sentinel data 2026.

- `public/world/sat/<tile>.webp` holds one picture of 128 by 128 pixels for each map tile. There are 4,900 files. Together they are 6.5 MB. The largest is 2.6 KB.
- `public/world/city/<tile>.webp` holds a second picture for each tile, made by `pipeline/11_satellite_city.py`. The top half keeps the true surface colour with roofs. The bottom half holds the share of green plants, from the near infrared band. All files together are 6.1 MB. The satellite found 152 square km of green.
- Roofs, roads and water are masked out and filled from the open ground near them. The game draws its own roofs and roads.
- `public/world/far.webp` is the horizon picture. It is 3180 by 1700 pixels and 362 KB. It keeps roofs and roads. Open sea far from land is set to one colour, because each scene has its own sun glint.

## Reference photos

The photos are a reference only. No photo pixel is shipped in the game. The image files stay in the cache folder outside the repo. UAE law limits commercial copies of buildings, and many of the licences are share-alike.

| Source | Listed | Fetched |
| --- | --- | --- |
| Google Landmarks v2, photos from Wikimedia Commons | 2,085 | 2,084 |
| Open Images V4, photos from Flickr | 3,901 | 791 |
| Wikimedia Commons, category crawl | 1,766 | 28 |
| Total | 7,752 | 2,903 |

- 3,110 of the Open Images entries are no longer hosted, so they could not be fetched.
- 151 more Landmarks photos carry a Dubai label but have no licence data. They are not in the list.
- The Commons list came from `10_commons_photos.py`. 99 categories stayed unread. The server slowed our downloads, so only 28 pictures arrived. The measured values below do not use them. A later run continues where this one stopped.
- `data/reference/commons.csv` holds the Commons list.
- `data/reference/photos.csv` has the id, title, author, licence, source address and label of every listed photo.
- The Open Images photos are CC BY 2.0. The Landmarks photos have several licences. Most are CC BY, CC BY-SA or GFDL. Read the licence column before any other use.

## Measured colours

`data/reference/palette.json` holds the numbers. The materials and the sky use them.

| What | Value | Measured on |
| --- | --- | --- |
| Sky at the top, clear day, sRGB | 0.46, 0.62, 0.79 | 679 photos |
| Sky at the horizon, clear day, sRGB | 0.59, 0.70, 0.79 | 679 photos |
| Horizon with a low sun, sRGB | 0.71, 0.56, 0.36 | 51 photos |
| Motorway asphalt, linear | 0.116, 0.108, 0.096 | 68,234 satellite samples |
| Pale sand, linear | 0.324, 0.271, 0.216 | satellite |
| Red sand, linear | 0.301, 0.177, 0.111 | satellite |
| Road paint against asphalt | 2.74 times brighter | 133 photos |
| Facade colours | 9 groups | 652 photos |

The photos carry no time or sun height. The sky groups were sorted by colour, not by clock. The final sky keys were then tuned by eye from these values.

## Textures

All 12 sets are made by our own scripts, so they have no outside licence. The sets are worn asphalt, new asphalt, concrete, plaster, pavers, kerb paint, sand, grass, metal, glass and two layers of water waves. Each has a colour map and one packed map. The packed map holds the normal in red and green, roughness in blue and shade in alpha. The waves have a packed map only: slope in red and green, height in blue, breaking crests in alpha. `art/textures/make_water.py` makes them with the ocean modifier of Blender, 100 m and 12.5 m a tile. Metalness is one number per material. Both kinds of asphalt are built from three sizes of stone (18, 10 and 5 mm) in mastic, with pits where stones broke out. Cracks, oil, tyre rubber, ruts, wood grain, the round edges of parts and the waves in plaster are computed in the shader and need no picture.

The masters are 4096 pixels wide. The game files are KTX2. The transcoder is local, so textures work offline.

| Tier | Size | Files | GPU memory |
| --- | --- | --- | --- |
| low | 512 | 3.4 MB | 7 MB |
| medium | 1024 | 13 MB | 29 MB |
| high | 2048 | 54 MB | 117 MB |
| ultra | 4096 for 9 sets, 2048 for the rest | 83 MB | 352 MB |

Kerb, metal and glass stop at 2048, because the camera never gets close enough to show more. GPU memory is counted for BC7, which desktop cards use.

## How to rebuild

```
cd pipeline
python 08_satellite.py mosaic
python 08_satellite.py ground
python 08_satellite.py tiles
python 08_satellite.py far
python 09_reference_photos.py meta
python 09_reference_photos.py fetch 900
python 09_reference_photos.py measure
cd ../art/textures
python make_textures.py MASTERS 4096
bash encode.sh MASTERS ../../public/assets/textures BASISU "512 1024 2048 4096"
```

Run `far` after `07_build_far.py`, because that step writes the same file. MASTERS is any folder outside the repo. BASISU is the path of the Basis Universal tool, for example from the npm package `@gpu-tex-enc/basis`, licence Apache 2.0.

## Frame

`src/render/post.ts` finishes the frame. The low tier draws straight to the screen. The medium tier uses 2x MSAA in linear light. High uses 4x and adds a soft glow at night. Ultra adds ambient occlusion. Tone mapping and sRGB happen once, at the end.

## Light

| What | Value | Where |
| --- | --- | --- |
| Sun against open sky by day | the sun has 2.1 times the strength of the table `SKY`, 1.55 times when it stands high, so pale paving keeps its stones | `SUN` in `scene.ts` |
| Shade | cool sky light. Six tenths of the reflection sky go to one colour, eight tenths under a photo, .93 / 1 / 1.07 by day | `REF` in `sky.ts` |
| Light from the ground | 1.45 times the ground colour by day, 1.1 at night | `REF` in `sky.ts` |
| Haze | a thin part that starts near the camera and takes blue first. It is off at night and nearly gone in fog | `FOG` in `materials.ts`, also in `streetMat.ts`, `limitSigns.ts`, `outings/sand.ts` |
| Night | street lamps 1 / .84 / .65, motorway masts 1 / .94 / .84, walls away from lamps get cool light | `materials.ts`, `lamps.ts` |

These are numbers in formulas that ran before.

High and ultra do more:

- **Lights on the road.** The half size mirror pass of `wetAir.ts` also runs on dry nights. For each place on the road it reads 16 places above it (ultra 22) in the small picture of bright things, so lamps, signs and car lights lie on the road as long strokes: strong on a wet road, weak on a dry one.
- **Light in the air.** `halo.ts` draws flat cones under the 44 nearest street lamps and in front of 14 cars. It is one draw call and no light.
- **Contact.** The occlusion has more power and reaches 3.5 m.

- **Light from surface to surface.** `BOUNCE` in `wetAir.ts` runs at a quarter of the size. Each place takes in light from 20 places around it (ultra 32), up to 7 m away by day and 16 m at night. Only what is in the picture gives light. Below high, a weak light from the sunny ground replaces it (`hemi` in `scene.ts`).
- **Soft shadows.** `sunShadow` in `sun.ts` asks the shadow map three times how far away the thing is that throws the shadow, and widens the edge with it.

Medium, high and ultra:

- **Real skies.** `skyPhoto.ts` shows six photos, chosen by the height of the sun and the weather, each turned so that its sun stands at ours. A photo fades into the next in 14 s. Its brightness follows the table `SKY`, so fog, exposure and lamps fit as before. The same photo lights the world and shows in glass. The horizon belongs to our haze, the night to the glow of the city, and thick air hides the photo. `tools/skies.py` makes the files: 30 to 220 KB for each sky, loaded after the start.
- **Film look.** `grade.ts` makes a table of 17 x 17 x 17 colours from a few numbers for each mood (noon, golden, dusk, night, rain) and blends them. Gangster mode takes 1.35 times as much.
- **Beams.** The sun in the air has 8 steps on medium, 14 on high, 20 on ultra, and is stronger while the sun is low.

`src/game/eye.ts` opens the eye by half in tunnels and under bridges by day, on medium and above.
