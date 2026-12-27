# Characters

How the people of the story and the people in the streets are made, and how the game uses them.

## Source and licence

The people come from Microsoft Rocketbox (https://github.com/microsoft/Microsoft-Rocketbox), a library of avatars and recorded motions. Licence: MIT, Copyright (c) 2020 Microsoft. The licence text is beside the models in `public/assets/models/cast/LICENSE.txt`.

No figure shows a real person. The pipeline removes badges, brands and word marks from the pictures. The game does not use the avatars with military or police kits.

## Files

| File | Content |
|---|---|
| `public/assets/models/cast/rig.glb` | two skeletons, all clips, eyes, glasses, iris, beard and threads of cloth |
| `public/assets/models/cast/h_<name>_<tier>.glb` | one head with hair or headwear |
| `public/assets/models/cast/b_<name>_<tier>.glb` | one body with clothes and hands |
| `public/assets/models/cast/512`, `1024`, `2048`, `4096` | the large pictures. The faces of the main people have 4096 pixels |
| `src/render/castFiles.json` | sizes, skin tones and mean colours of all pieces |
| `public/assets/models/outings_clips.bin` | dances and other motions of the outings |
| `public/assets/models/foot_clips.bin` | five gaits of the player on foot from a stroll to a fast run and a look around, with the metres of each step, from `foot_clips.py` |
| `public/assets/models/walkers/` | 24 people for the streets: meshes, pictures in two sizes, steps. `gaits.bin` has seven more ways to walk for each body, from `people_gaits.py`: at ease, old, in a hurry, on the phone, typing, with a bag, in a gown |
| `src/render/walkers.json` | head and body of each of them, and the rows of their clips |

The tiers are `high`, `medium` and `low`. The game loads a piece when a scene needs it. A player who drives without the story never downloads the cast.

## Pipeline

| File | Task |
|---|---|
| `people_cast.json` | list of the avatars, and the places of marks that must go |
| `people_fbx.py` | reads meshes, face shapes and motions from FBX files |
| `people_rig.py`, `rig.json` | the two skeletons |
| `people_avatar.py` | fits an avatar to its skeleton, cuts it into head and body, rounds the outline |
| `people_pictures.py`, `people_tiles.py` | skin, hair and cloth pictures, iris, beard, threads |
| `people_mocap.py`, `people_clips.py`, `people_anim.py` | recorded and coded clips |
| `people_make.py` | runs the steps |
| `people_crowd.py`, `people_crowd.json` | the 24 people of the streets and their steps |
| `people_pack.mjs` | far figures, KTX2 pictures, meshopt. It also decides how large each picture is |

Rebuild everything with one command. It takes about two hours.

```
ROCKETBOX=<clone> BLENDER_PY=<python with bpy, scipy and pillow> BASISU=<basisu> bash pipeline/blender/people.sh
```

Give the names of steps and avatars to rebuild one part, for example `heads pictures pack Male_Adult_02`.

## Two bodies, many people

There are two bodies: `a` for men and `b` for women. Each has its own skeleton with 44 bones. All heads and clothes of one body fit together, so a few files give many people.

`Person` in `src/render/castPeople.ts` names a head, a body, and colours for skin, hair, beard and clothes. `fromLook` turns the choices of the character screen into a `Person`. The numbers and colours match the portraits in `src/ui/story/Face.tsx`, and a test compares them. `fromSeed` makes a passer-by. The same seed gives the same person. Staff in the medical rooms depend on the room.

## Motion

There is one clip for each `Pose`. Most of them are recordings of real motion. Code adds the rest in every frame:

- Neck, head and eyes turn to the person who speaks. The speaker looks at the person who spoke before.
- Eyelids close every two to five seconds. The eyes make small jumps.
- The jaw, lips and brows move in syllables while a line is on show. The movement does not follow the sound of the voice.
- A person who starts to speak changes to the `talk` clip and goes back afterwards.

Phone, clipboard, pen, suitcase and chair are simple shapes in `cast.ts`.

## Camera

`Cast.shot` returns the place of the camera for a wide, a medium and a close picture. The buildings are on the right of a spot. The camera never goes further than 1.1 m to that side, it keeps out of people, and it prefers a view that nobody blocks.

## Walkers in the streets

`Crowd` in `src/render/models/peds.ts` draws 24 different figures with the heads, clothes and motions of the same library. A picture holds the bones of the clips, and the graphics chip bends each figure, so every person has a step of their own. People who wait stand, look around or hold a phone.

- Each figure has three levels: 3,400 triangles up to 24 m, 1,200 up to 62 m, 510 beyond. Head and body are made simpler apart, so the head keeps its shape. Weak devices leave out the first level.
- The table `WEAR` holds the colours of the clothes, `MIX` says how often a figure comes and how brown its skin may be.
- `wayOf` in `src/render/models/gaits.ts` says how somebody walks: with what the hands hold, in a gown, at that age and in that hurry. Everybody starts at an own place in the step.
- The files are loaded when the first people are near, not at the start of the game.
- `src/core/strollers.ts` moves the people in the covered lanes of the souks. They stop at the windows.

## Sizes of the pictures

| Who | Computer | Phone |
|---|---|---|
| Main people of the story, the three guests | face 4096, relief and clothes up to 2048 | 1024 |
| Everybody else in a scene | 1024 | 512 |
| People in the streets | 1024 x 512 for the whole person | 512 x 256 |

`sizes()` in `people_pack.mjs` is the one place that sets them. All files of the cast stay under 120 MB, and a test checks it.

## Sizes

| Item | Value |
|---|---|
| One head | 230 to 520 KB without the large pictures |
| One body | 200 to 350 KB without the large pictures |
| Person near | under 60,000 triangles on high, 25,000 on medium, 12,000 on low, fewer than 18 draw calls |
| Person far | under 7,000 triangles |

`tests/cast.test.ts` checks these limits, the clips, the bones, the face shapes, the licence file and the colours of the portraits.

## Limits

- The lips do not follow the words. The voices are recorded clips of computer speech, see [Voices](VOICES.md).
- Clothes bend with the bones. Cloth does not swing.
- A collar shows uneven edges when the camera is closer than about one metre, and the jacket of the instructor cuts a little into her headscarf.
- People in the streets do not talk or sit. A phone is the only thing they carry.
- Every person with the same body has the same height, apart from small differences set in `fromSeed`.
