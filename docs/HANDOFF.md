# Drive Dubai: handoff


# 1. Goal of the session

Build Drive Dubai: a free, realistic open-world game of the whole Emirate of Dubai that runs in the browser, on phones and on desktop.

- **Heart of the game:** explore Dubai by car, by bike and on foot, on the real street map.
- **Second:** the story of an Indian expat who lands in Dubai, gets papers, a licence, work and better homes.
- **Then:** Race mode, Gangster mode, garage, missions, 99 real places.
- **Focus now:** graphics and movement at the best level a browser gives. The owner compares with GTA 6. Quality is the reference, names, characters and symbols stay our own.

**Goal of the last hours:** ship 0.12.0, then build 0.13.0 from the owner's list of 12 graphics techniques.

# 2. Where we are right now

| Item | State |
|---|---|
| Live game, drive-dubai.vercel.app | Version 0.11.0 |
| Version 0.12.0 | Not released. In run 52840367911 twelve of 14 checks are green. Open: Safari engine and the home screen part of browser (c) |
| Version 0.13.0 (graphics) | Three parts in work, none finished, see section 3 |

**How a release works**

1. Push to `claude/great-johnson-m15pib`. GitHub runs 14 checks.
2. All 14 green: put the same tree on `main` with `[deploy]` in the commit message. Vercel builds only then.
3. Not green: fix the cause. Never raise a limit, skip or weaken a test.

The owner's standing order: each version goes live when all 14 are green, without asking again.

# 3. Files it is working on

The unfinished branches are stored inside the history of `claude/great-johnson-m15pib`. Their changes are not in its files. Get one back with `git switch -c sky1 <commit>`, then bring it on top of the newest version.

| Part | Commit | Main files | State |
|---|---|---|---|
| Sky and light | `ebd8289` | `src/render/skyPhoto.ts`, `sky.ts`, `scene.ts`, `post.ts`, `grade.ts`, `sun.ts`, `wetAir.ts`, `tools/skies.py` | Photo skies show, light the city and blend. Grade begun. Not reviewed |
| Surfaces and glass | `dd5ced1` | `src/render/facade.ts`, `materials.ts`, `streetMat.ts`, `textures.ts` | Asphalt, kerbs, walls and glass changed. Not reviewed |
| Trees and particles | `683d0f2` | `pipeline/blender/plants.py`, `leaves.py`, `src/render/models/sights/drops.ts`, `downtown.ts`, `rain.ts` | First version of fuller trees, leaves, sand and fountain drops. Not reviewed |

Green and surface work both touch `materials.ts` and `streetMat.ts`. Expect a merge conflict there.

# 4. What changed

**Live since 0.11.0**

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

| Technique | Today | Part that works on it |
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
| First 0.12.0 round | Story check failed twice at the last picture of the main menu, over 30 s. Cause in part: the home screen drew up to one million triangles and old figures stayed in memory. Fixed, the new run has to prove it |
| Mean speed in a fresh menu | Same in 0.11.0 and 0.12.0. The slowdown shows only after a long story |
| Lamp light at night | Drew a hard white bar under each lamp. Fixed: the half width of the cone goes to the pixel apart |
| Player's car on Sheikh Zayed Road | Turned black in a test build. One pixel without a valid number in the mirror picture. Fixed, never live |
| First garden walls | Cars drove through. They are solid now |
| Safari engine loses the 3D picture | Repeats in most runs, in the test `start`. First guess, the questions to the card in `src/render/seen.ts`, was wrong. A search on GitHub's Macs: before commit `24d8d54` (night light) 4 of 4 runs passed, with it 5 of 7 failed. Suspects: light strokes on roads (`post.ts`, `wetAir.ts`, STREAK), the check for invalid numbers in `materials.ts`, `halo.ts` |
| Home screen after the story | First 268,895 triangles in 84 calls, after the fix 228,662 in 63. Limit 250,000 and 60. Three calls are left |
| Test drive to the Burj Khalifa | Stood still on Sheikh Zayed Road once, 3.7 km before the goal. Arrived in the seven drives after that. Cause unknown |
| Film of theft and fights on High | About 6.5 s a frame without a graphics card. Recorded on Medium instead |
| Instagram reel as reference | Host is closed for the machine. The owner has to send 3 to 5 screenshots |
| Two MakeHuman repositories, CARLA files | Refused by permission rules. Do not get them another way |
| Live page in an automated browser | Vercel's robot check stops it. Do not work around it |

# 6. What comes next

1. **Finish 0.12.0.** Two checks are open. Safari: the run "safari-search" 52847327528 tests four variants (s = no light strokes in Safari, n = no check for invalid numbers, h = no light cones, snh = none of the three). Their commits are parents of the commit "Search for the line". Take the smallest variant that passes twice. Home screen: three draw calls too many after the story. The owner wants only the failed checks repeated. Then release
2. **Look at what nobody checked in the lighter home screen:** the street after you start a drive from home, the garage, portrait phones, High and Ultra. Street and way back checked on Low and High, both fine. Garage and portrait phones open
3. **0.13.0:** read the three.js skill below, finish the three parts, compare before and after pictures, join them, run the 14 checks, go live. The owner wants to see the pictures first.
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
