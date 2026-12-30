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
| `public/assets/models/walkers/fine.*` | the same 24 people and 14 more in finer meshes and pictures of 2048 x 1024 pixels, with two boys, a girl, sports clothes, office clothes, a bag and a cap. `fine.bin` has more clips: talk with the hands, listen, wait. Only high and ultra load them, 17 MB |
| `src/render/walkers.json`, `walkersFine.json` | head and body of each of them, and the rows of their clips |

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
| `people_fine.py`, `people_fine.json`, `people_fine.mjs` | the finer people of the streets for high and ultra |
| `people_drape.py` | lays headscarves and ghutras on the shoulders, takes hidden layers of cloth away, matches the colour of face and hands |
| `people_pack.mjs` | far figures, KTX2 pictures, meshopt. It also decides how large each picture is |

Rebuild everything with one command. It takes about two hours.

```
ROCKETBOX=<clone> BLENDER_PY=<python with bpy, scipy and pillow> BASISU=<basisu> bash pipeline/blender/people.sh
```

Give the names of steps and avatars to rebuild one part, for example `heads pictures pack Male_Adult_02`.

## Two bodies, many people

There are two bodies: `a` for men and `b` for women. Each has its own skeleton with 44 bones. All heads and clothes of one body fit together, so a few files give many people.

`Person` in `src/render/castPeople.ts` names a head, a body, and colours for skin, hair, beard and clothes. `fromLook` turns the choices of the character screen into a `Person`. The numbers and colours match the portraits in `src/ui/story/Face.tsx`, and a test compares them. `fromSeed` makes a passer-by. The same seed gives the same person. Staff in the medical rooms depend on the room.

## The player's own figure

New players start with the second figure, a man who trains, in an open overshirt, a tee, jeans and trainers. Its files are `h_hero2_*`, `b_hero2_*` and the hair pictures `o_hero2`. Everything comes from the same library under the MIT licence: the face of `Police_Male_07`, the bare body of `Sports_Male_01`, the shoes of `Male_Adult_01`. The shape of the head is changed by the script, so nobody in the library looks the same. No photo is part of it.

| File in `pipeline/blender` | Task |
|---|---|
| `people_form.py` | the body: muscles laid round the bones, wider shoulders, longer legs, the skeleton that goes with it |
| `people_tailor.py` | cuts tee, shirt and jeans round that body and lets them fall in a cloth simulation |
| `people_outfit.py` | collar, cuffs, pockets, edges with thickness, watch, and one picture for all of it, with relief and shade from the fine cloth |
| `people_thin.mjs` | fewer triangles for medium and low |
| `people_hero2.py` | head, hair and beard as thin cards in layers |

```
python people_tailor.py <tmp> <clone> .9 tee shirt
python people_tailor.py <tmp> <clone> 1. jeans
python people_hero2.py <tmp> <clone> head body
```

`heroRig` in `cast.ts` derives the skeleton from the shared one: legs 4.6 cm longer, each shoulder 9 mm wider, upper arms 6 degrees further out. The numbers in `people_form.py` and `castPeople.ts` must be the same. Four more bones hang on the hips: `cloth_frontL`, `cloth_frontR`, `cloth_backL`, `cloth_backR`. They carry the tail of the shirt, and `follow.ts` lets them swing.

The first figure is still there: files `h_hero_*`, `b_hero_*` and the hair pictures `o_hero`, built by `pipeline/blender/people_hero.py` on a head and a body of the same library. The hair and the beard are cards over a dark shell, the denim jacket, seams and creases are painted by the script. No photo is part of it.

Both are 1.84 m tall. `raise` in `cast.ts` lifts the hips in every clip, less on a seat. A save with the first standard look gets the new one once. Any other look stays as it was. Both figures are at the end of the lists of haircuts and outfits.

How the player moves:

- `src/render/foot/style.ts` lies over the recorded steps after the feet are known, so no foot slides: feet near one line, shoulders against the hips, chin level, elbows bent in a run. In a stand the weight changes sides, and a hand goes to the cuff or the collar.
- `src/render/foot/leap.ts` gives a jump its crouch, the long step in the air when he runs, and the soft landing.
- `src/render/gang/hold.ts` has the numbers of each weapon: grip, fore hand, stock, sight. `punch.ts` brings both hands there. The weapon is drawn from the place of the right hand. `tests/hold.test.ts` measures palms, stock, barrel and finger.

## Motion

There is one clip for each `Pose`. Most of them are recordings of real motion. Code adds the rest in every frame:

- Neck, head and eyes turn to the person who speaks. The speaker looks at the person who spoke before.
- Eyelids close every two to five seconds. The eyes make small jumps.
- Lips and jaw follow the recorded voice. `src/core/heard.ts` reads each clip once: how loud it is, where it hisses and which syllables are pushed. `src/render/speech.ts` turns that into shapes of the mouth, nods, brows and a hand that comes down with the syllable. The shapes are not real phonemes. A line without a clip gets made up syllables.
- Whoever talks or listens looks away for a moment now and then. Listeners nod.
- A person who starts to speak changes to the `talk` clip and goes back afterwards.

### The player on foot

`src/render/foot/` puts code on top of the recorded gaits. No motion comes from another game.

- `core/person.ts`: how quickly he starts, stops and turns. Back again out of a run he brakes on one foot, turns on it and pushes off.
- `figure.ts`: feet that stay on the ground, a trunk that leans into a start and swings on after a stop, and a short first step. In a turn the head goes first, then the shoulders, then the hips.
- `style.ts`: hips, shoulders and small differences from step to step, breath and weight while he stands.
- `follow.ts`: elbow and wrist come later than the shoulder. Bones named `cloth_*` swing as small pendulums. A model without them is left alone, and the setting for less movement stops them.
- `notice.ts`: he looks at a loud car or at a person who comes near.
- `leap.ts`: a jump from a stand has a deeper crouch than one from a run, and a high fall bends the knees more.

`tests/motion.test.ts` keeps the numbers: foot slide, times to start and stop, shaking of the hips, lag of the arm, order of a turn. `tests/motionKit.ts` moves the real figure without a browser.

Phone, clipboard, pen, suitcase and chair are simple shapes in `cast.ts`.

## Up close on high and ultra

- `src/render/castTrim.ts` takes loose skin of the source model away from throat and chin.
- `src/render/castStrands.ts` grows single hairs on men whose hair is only painted, and lashes on the lids. They bend, blink and speak with the skin under them. A head of this kind costs about 6,200 more triangles and one more draw call.
- `src/render/castFine.ts` adds pores, light through skin, the wet edge and the light in the eyes, and fluff on cloth.
- `src/render/idle.ts` moves whoever waits: weight on one leg, breath, a look around.

Low and medium do without all of this.

## Camera

`Cast.shot` returns the place of the camera for a wide, a medium and a close picture. The buildings are on the right of a spot. The camera never goes further than 1.1 m to that side, it keeps out of people, and it prefers a view that nobody blocks.

## Walkers in the streets

`Crowd` in `src/render/models/peds.ts` draws 24 different figures with the heads, clothes and motions of the same library. A picture holds the bones of the clips, and the graphics chip bends each figure, so every person has a step of their own. People who wait stand, look around or hold a phone.

- Each figure has three levels: 3,400 triangles up to 24 m, 1,200 up to 62 m, 510 beyond. Head and body are made simpler apart, so the head keeps its shape. Weak devices leave out the first level.
- High and ultra use the finer people with four levels. Neighbours never look the same, some people wear caps, people come out of shops with bags, a child walks with its parents, and somebody waits at the bus stop (`src/core/life.ts`).
- People near the player turn their eyes and heads to them (`src/render/models/pedsFine.ts`). Gowns swing with the step.
- Ways to stand on high and ultra: `pipeline/blender/people_stance.py` puts arms and legs over the breath of a recording: weight on one leg, folded arms, a hand on the hip, hands held in front or behind the back. `clipOf` in `pedsFine.ts` picks one for each person. Women in an abaya or a long scarf and people with a bag get no pose that would push the arms through the cloth.
- Groups of two to four stand in part of a circle (`ring` in `src/core/walkers.ts`), people at a bus stop stand at different depths and some talk.
- `src/core/areas.ts` says which clothes suit a place: suits, dresses, kanduras and abayas in Downtown, DIFC and the Marina, working clothes at mapped building sites, more families in Karama, Bur Dubai, Deira and Satwa. This is a design choice. Nobody within 14 m wears the same clothes.
- `pipeline/blender/people_calm.py` takes half of the painted shade out of the faces, puts a blouse under a low neckline and trousers under a short skirt. Skin keeps the colour of skin in the evening sun, and black cloth gives back 3 percent of the light (`FINE_SKIN`).
- Elbows are joined by a turn and not by the middle of two matrices (`ROUND`), so an arm keeps its volume when it bends.
- Cloth of somebody who has fallen lies on the ground and does not go through it.
- The table `WEAR` holds the colours of the clothes, `MIX` says how often a figure comes and how brown its skin may be.
- `wayOf` in `src/render/models/gaits.ts` says how somebody walks: with what the hands hold, in a gown, at that age and in that hurry. Everybody starts at an own place in the step.
- The files are loaded when the first people are near, not at the start of the game.
- `src/core/strollers.ts` moves the people in the covered lanes of the souks. They stop at the windows.

## Sizes of the pictures

| Who | Computer | Phone |
|---|---|---|
| Main people of the story, the three guests | face 4096, relief and clothes up to 2048 | 1024 |
| Everybody else in a scene | 1024 | 512 |
| People in the streets, high and ultra | 2048 x 1024 with relief | 512 x 256 |
| People in the streets, low and medium | 1024 x 512 for the whole person | 512 x 256 |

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

- The lips follow the loudness and the hiss of a voice, not the words. The voices are recorded clips of computer speech, see [Voices](VOICES.md).
- Clothes bend with the bones. Only gowns of the people in the streets swing, by a formula and not by a simulation.
- A collar shows uneven edges when the camera is closer than about one metre, and the jacket of the instructor cuts a little into her headscarf.
- People in the streets carry a phone, a bag or nothing. Children do not walk alone, and no car can hit them.
- Every person with the same body has the same height, apart from small differences set in `fromSeed`.
