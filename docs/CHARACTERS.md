# Characters

How the people of the story and the people in the streets are made, and how the game uses them.

## Two files

| File | Content | Used by |
|---|---|---|
| `public/assets/models/cast.glb` | parts for the people of the story: heads, hands, clothes, hair, headwear, skeletons and clips | `src/render/cast.ts` |
| `public/assets/models/people.glb` | ten walkers for the streets in two levels of detail | `src/render/models/peds.ts` |

The game loads `cast.glb` when the first scene of the story opens. A player who drives without the story never downloads it.

## Sources and licence

All shapes, pictures and motions come from code in `pipeline/blender`. There are no scans, no photos, no motion capture files and no downloads. No figure shows a real person. Uniforms have a plain colour and no badge of an authority.

| File | Task |
|---|---|
| `people_sculpt.py` | clay: smooth solids in a grid of distances, and a mesh from them |
| `people_parts.py` | head, ears, eyelids, arms, hands, shoes, skeleton, skin weights, face shapes, skin colour |
| `people_cloth.py` | clothes: a loose shell falls onto the body in the cloth solver of Blender, then gets seams, pockets, collars and buttons |
| `people_hair.py` | hair cards that follow the skull, beards, lashes, eyes, teeth, glasses, headwear |
| `people_anim.py` | clips: goals for hands and feet, and a walk from published joint curves |
| `people_bl.py` | Blender tools: fewer triangles, UV, baked normals, contact shadow |
| `people.py` | runs the steps and writes the raw files |
| `people_pack.mjs` | KTX2 pictures, meshopt and Draco |

Rebuild everything with one command. It takes about 25 minutes of Blender time.

```
BLENDER_PY=<python with bpy, scipy and pillow> BASISU=<basisu> bash pipeline/blender/people.sh
```

Give the names of steps to rebuild one part, for example `cloth shirt pack files`.

## Two builds, many people

There are two bodies: `a` is 177 cm tall and `b` is 164 cm. Each has its own head and skeleton with 37 bones. Clothes exist once and are reshaped for `b`, so both bodies share pictures and UV.

A figure is a list of parts, see `Person` in `src/render/cast.ts`. The colour of skin, hair and each garment is a number in the material. Four face shapes (`wide`, `long`, `nose`, `heavy`) keep people with the same head apart.

`fromLook` turns the choices of the character screen into a `Person`. The numbers and colours match the portraits in `src/ui/story/Face.tsx`, and a test compares them. `fromSeed` makes a passer-by. The same seed gives the same person.

| Person | Look |
|---|---|
| Arjun, friend | short hair, full beard, mustard overshirt on a white T-shirt, jeans |
| Leena, HR | shoulder-length hair, blue blazer |
| Estate agent | side part, short beard, olive blazer |
| Salma, instructor | sand headscarf, glasses, teal blazer |
| Yousuf, examiner | grey moustache, cap, dark uniform shirt without a badge |
| Clerk | hair in a bun, white shirt |
| Taxi driver | moustache, pale green shirt |
| Mother | grey hair in a bun, brick kurta, mustard dupatta |

## Motion

There is one clip for each `Pose`. Code adds the rest in every frame:

- Neck, head and eyes turn to the person who speaks. The speaker looks at the person who spoke before.
- Eyelids close every two to five seconds. The eyes make small jumps.
- The jaw, lips and brows move in syllables while a line is on show. The movement does not follow the sound of the voice.
- A person who starts to speak changes to the `talk` clip and goes back afterwards.

Phone, clipboard, pen, suitcase and chair are simple shapes in `cast.ts`.

## Camera

`Cast.shot` returns the place of the camera for a wide, a medium and a close picture. The buildings are on the right of a spot. The camera never goes further than 1.1 m to that side, it keeps out of people, and it prefers a view that nobody blocks.

## Walkers in the streets

`Crowd` in `src/render/models/peds.ts` draws up to 48 people per walker and level. A picture holds the bones of the step cycle, and the graphics chip bends each figure, so every person has a step of their own. Walkers closer than 26 m use the detailed figure and cast a shadow.

## Sizes

| Item | Value |
|---|---|
| `cast.glb` | 4.9 MB, pictures as KTX2, shapes with meshopt |
| `people.glb` | 210 KB, Draco |
| Person of the story, near | 23,600 to 25,300 triangles for the named people, about 28,400 for the heaviest choice on the character screen, 13 to 14 draw calls |
| Extra in a scene, further than 4.5 m from the camera | under 7,000 triangles |
| Walker in the street | about 1,900 triangles near, 284 far, one draw call per kind and level |

`tests/cast.test.ts` checks these limits, the clips, the bones, the face shapes and the colours of the portraits.

## Limits

- The lips do not follow the words. The game has no recorded voices.
- Clothes bend with the bones. Cloth does not swing.
- A collar shows uneven edges when the camera is closer than about one metre, and the jacket of the instructor cuts a little into her headscarf.
- Walkers do not talk, sit or carry things.
- Every person with the same body has the same height, apart from small differences set in `fromSeed`.
