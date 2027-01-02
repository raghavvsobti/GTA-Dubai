# Yalla Drift: handoff


# 1. Goal of the session

Build Yalla Drift: a free, realistic open-world game of the whole Emirate of Dubai that runs in the browser, on phones and on desktop.

- **Heart of the game:** explore Dubai by car, by bike and on foot, on the real street map.
- **Second:** the story of an Indian expat who lands in Dubai, gets papers, a licence, work and better homes.
- **Then:** Race mode, Gangster mode, garage, missions, 99 real places.
- **Focus now:** graphics and movement at the best level a browser gives. The owner compares with GTA 6. Quality is the reference, names, characters and symbols stay our own.

**Goal now:** 0.24.0 is live. Collect what the owner reports, then the next round, see section 6.

# 2. Where we are right now

| Item | State |
|---|---|
| Live site, drive-dubai.vercel.app | Since 2 January 2027 the website is at `/` and the game at `/play/`, as Yalla Drift, with the full download before the first drive. Before that the game lay at the root: 0.24.0, commit `6954996a`, Vercel deployment `EvuFxN4Wd6xtATJeCbbAkX6XXMab`. To go back, choose *Instant Rollback* to that one in Vercel. Players keep their progress both ways |
| Website | Folder `landing/`, see its README. The apps still pack the plain `npx vite build` |
| Version 0.12.0 | Live before 0.13.0. The last failed part passed in run 52869087078, the other 13 were green in run 52861708939 |
| Version 0.13.0 (graphics) | Live. The iPhone part, browser part (c), quick tests and build passed in run 52878697181. The others were green in run 52872669761 |
| Newest work | `main`. 0.24.0: new steering, cruise control, chauffeur, return to the drive after a graphics loss. Lane assist starts switched off. Checks: run 52978628786, 14 of 14 green, Safari at the second try after the test Mac lost its graphics |
| Light fix | Rain: `wetAir.ts`, `materials.ts`, `post.ts`, `water.ts`. Head lamps: `halo.ts` (cone 17 m to 5 m), `rig.ts` (power 16 to 12) |
| Open pull requests | None with new work. Number 1 is the old one of `claude/great-johnson-m15pib` |
| iPhone check | Fails now and then: the simulator takes the 3D picture away three times in three minutes, the game stops with a message. Seen on 0.13.0, 0.16.0 and 0.23.0, green at the next try. 0.24.0 opens one 3D picture less at the start. Unknown on a real iPhone |
| Memory check of the home screen | It counted before the city was back, with 1 of 8 tiles. The test now waits for the tiles of the first look. The limit is unchanged |

**How a release works**

1. Push to `claude/great-johnson-m15pib`. GitHub runs 14 checks.
2. All 14 green: put the same tree on `main` with `[deploy]` in the commit message. Vercel builds only then.
3. Not green: fix the cause. Never raise a limit, skip or weaken a test.

The owner's standing order: each version goes live when all 14 are green, without asking again.

# 3. Files it is working on

No part is unfinished. `main` holds everything that is live. Take it with `git switch -c next origin/main`. The table shows where the work of 0.13.0 sits.

The single branches are stored inside the history of `claude/great-johnson-m15pib`. Their changes are not in its files. Get one back with `git switch -c sky1 <commit>`, then bring it on top of the newest version.

| Part | Commit | Main files | State |
|---|---|---|---|
| Sky and light | `f3e27d1` | `src/render/skyPhoto.ts`, `sky.ts`, `scene.ts`, `post.ts`, `grade.ts`, `sun.ts`, `wetAir.ts`, `tools/skies.py` | Built, commit f3e27d1 or later. Six Poly Haven skies, bounce light, softer shadows, beams, grade. Weak: dry nights, rain, water mirrors the old clouds. One merge conflict with 0.12.0 |
| Surfaces and glass | `dd5ced1` | `src/render/facade.ts`, `materials.ts`, `streetMat.ts`, `textures.ts` | Built, commit dd5ced1. Better asphalt, kerbs, shop glass. Weak: tower glass and plaster changed little |
| Trees and particles | `683d0f2` | `pipeline/blender/plants.py`, `leaves.py`, `src/render/models/sights/drops.ts`, `downtown.ts`, `rain.ts` | Built. Full crowns, drops, mist, dust. Weak: leaves look blocky up close, trees change shape at 30 m, soil unchanged |

After joining, noon got corrected: blue sky over the roofs, whiter sun, paving less yellow, grass at night less dark.

# 4. What changed

**Live before, 0.11.0**

- New Settings and Your look screens.
- Race: cars get reset, no fire, fairer rivals.

**New in 0.12.0**

- New man: trained body, new face, hands, clothes. Weightier walk, lips follow the voice.
- Front doors open on cars, vans, lorries and buses. Taking a car is one movement with contact. Drivers get thrown out, give up or fight back.
- Punches land on head or body, and the other person reacts to the place.
- Houses with windows and balconies on all sides, garden walls that stop cars.
- Stronger sun, cool shade, wet roads mirror lamps and police lights.
- Phone settings: one list for arrow buttons, steering wheel or motion sensor.
- Lighter home screen on Low: 620,000 to 216,000 triangles, 413 to 142 ms a picture on a machine without a graphics card.
- New home screen pictures.

**Audit of the 12 techniques**

| Technique | In 0.12.0 | Improved in 0.13.0 by |
|---|---|---|
| HDRI sky | Missing in 0.12.0 | Sky and light |
| Water shader | In | |
| Planar reflection | In on High and Ultra | |
| Textures | Partly, flat walls and kerbs left | Surfaces |
| Normal maps | Half: roads, rooms, people | Surfaces |
| Soft shadows | In, edges need work | Sky and light |
| Ambient occlusion | In from Medium up | |
| Particles | Half | Trees and particles |
| Environment map | In, weak on Marina glass | Surfaces |
| Volumetric light | In on some levels | Sky and light |
| Path tracing | Rooms have light calculated in advance. Outside: one bounce planned | Sky and light |
| Color grade | Simple | Sky and light |

# 5. What it tried and failed

| Tried | Result |
|---|---|
| First 0.12.0 round | Story check failed twice at the last picture of the main menu, over 30 s. Cause in part: the home screen drew up to one million triangles and old figures stayed in memory. Fixed, and proven in the last run |
| Mean speed in a fresh menu | Same in 0.11.0 and 0.12.0. The slowdown shows only after a long story |
| Lamp light at night | Drew a hard white bar under each lamp. Fixed: the half width of the cone goes to the pixel apart |
| Player's car on Sheikh Zayed Road | Turned black in a test build. One pixel without a valid number in the mirror picture. Fixed, never live |
| First garden walls | Cars drove through. They are solid now |
| Safari engine loses the 3D picture | Solved. A search on GitHub's Macs found the line: the question for invalid numbers (`isnan`) in `src/render/materials.ts`. Without it 3 of 3 runs passed, with it 7 of 9 failed. Safari no longer gets it. Do not add `isnan` to shaders for Safari again |
| Home screen after the story | Solved. Two tiles of the last story street stayed loaded, and a tower that was seen once was never asked again. Now 216,200 triangles in 56 calls, limits 250,000 and 60. The check itself stopped after 90 s, while GitHub's machine draws two pictures a second and needs up to 100 s to load. It waits longer now, the limits are the same |
| Release over new work on main | Nearly wiped out the Google Play preparation (pull request 2). Caught before the release and joined. Before each release: `main` has to be inside the branch |
| iPhone app of 0.13.0 | Stopped with an error once: the phone took the 3D picture away in the middle of a shader. Fixed in `src/game/game.ts`, `fail()`: the game starts again by itself. New test in the `context` part |
| Test drive to the Burj Khalifa | Stood still on Sheikh Zayed Road once, 3.7 km before the goal. Arrived in the seven drives after that. Cause unknown |
| Film of theft and fights on High | About 6.5 s a frame without a graphics card. Recorded on Medium instead |
| Instagram reel as reference | Host is closed for the machine. The owner has to send 3 to 5 screenshots |
| Two MakeHuman repositories, CARLA files | Refused by permission rules. Do not get them another way |
| Live page in an automated browser | Vercel's robot check stops it. Do not work around it |

# 6. What comes next

1. **0.12.0 is done.** 0.13.0 is done too. Watch what the owner reports from the live game.
2. **Look at what nobody checked in the lighter home screen:** the street after you start a drive from home, the garage, portrait phones, High and Ultra. Garage and portrait phones are still unchecked.
3. **Weak points of 0.13.0:** trees look blocky up close, dry nights are dark, tower glass changed little, water mirrors the old clouds, no speed numbers from a real graphics card.
4. **Seen in the last film:** people in the shade are too dark, asphalt looks plain, trees look like dark tangles, dry nights look brown.
5. **Later:** more people in Karama, road from Al Safa to Jebel Ali, a new test player aged 14, documents, then the video of story and gameplay.

**Skills the owner suggested, checked on 30 December 2026**

Checked by reading their pages. Nothing is installed yet.

| Skill | Verdict | Use |
|---|---|---|
| cloudai-x/threejs-skills | Yes, first | Teaches three.js r188, the version of the game. Shaders, post-processing, speed. MIT. For 0.13.0. Skip its WebGPU and React parts |
| lottiefiles/motion-design-skill | Yes | Rules for timing and easing. MIT, adds nothing to the download. For menus, cards and camera moves |
| jakubantalik/transitions.dev | Yes, in part | Small CSS transitions for menus and Settings. Only the 51 free ones, no Pro sign-in. Look at every change it makes |
| heygen-com/hyperframes | Yes, last step | Titles and captions for the trailer, rendered on our machine. Apache 2.0. No paid Studio, no login. The owner's command had a typo: the name is `hyperframes` |
| remotion-dev/skills | No | Does the same as HyperFrames. Its licence page was not readable, paid terms are likely for companies |
| greensock/gsap-skills | Not now | Free, but the game has its own movement code. Adds download size for little gain |
| zanwei/design-dna | Not now | Copies a style from pictures into menus. Useful if the owner sends a style to follow |
| genjutsu.athevon.dev | Open | Page not reachable from the machine. Not judged, do not install unseen |

Before an install: read the skill files, install for this project only, keep it out of the public repository.

**Waiting for the owner**

- Screenshots of the Instagram reel.
- Which sounds feel wrong, and which new roads are missing.
- Yes or no to a public download page for Windows and Mac. Do not create one without a yes.

**Rules that stay**

- The owner is the only author. No assistant or co-author lines in commits.
- The repository is public. No private data, no photo of the owner, no keys.
- No em dashes in texts for the owner. Short, plain sentences.
- Never call simulated weather, traffic or time live. The game is no official RTA product.
- No paid service without approval. Every source needs a licence and a line in the credits.
- Gangster mode: nobody gets hit at schools, mosques or hospitals, no blood, no children.
- dl.polyhaven.org is allowed for CC0 skies.

**Commands**

```
npm install
npm run dev        # game on your computer
npm test           # all tests
npm run build
npm run e2e        # full drive in a real browser
```

Full history of versions: `docs/CHANGELOG.md`. Known limits: `docs/KNOWN_LIMITATIONS.md`.
