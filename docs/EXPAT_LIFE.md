# From a partition to a home in the sky

Plan and interfaces for the life part of the story. The story itself is in [STORY.md](STORY.md), the licence facts in [LICENCE_JOURNEY.md](LICENCE_JOURNEY.md).

## What the player lives through

| Part | Story day | What the player does |
|---|---|---|
| Paper trail | 2 to 6 | Contract, X-ray (the blood sample is one line there), fingerprints. Each step happens in a room, with the hands of the player, in 30 to 45 seconds. The result of the medical test arrives with the visa |
| Partition | 9 to 109 | A bed behind a thin wall in a shared flat. Rent is small, so money goes home and into the licence |
| Visa and Emirates ID | 31 to 32 | The visa is approved, the card is ready, the player collects it. The Emirates ID opens the traffic file |
| Out of the partition | 101 to 111 | Inspectors check the shared flat. The wall has no permit. The player needs a studio, and has the money from work and missions |
| The ladder | from day 111 | Studio, one bedroom, two bedrooms, then a townhouse, a villa or a penthouse |
| The city at night, the desert by day | 104 and 115, then as often as the player likes | A club night, a desert safari, a dinner on a dhow, the view from the top, a beach club |

Order of the papers: entry permit, contract, medical test, result, fingerprints and photo, visa, Emirates ID.

## Facts

Read as search excerpts on 25 December 2026. Nobody opened the pages. Status: secondary.

| Fact | Source |
|---|---|
| The medical test for a first visa has a check-up, a blood test and a chest X-ray | [Gulf News](https://gulfnews.com/living-in-uae/visa-immigration/uae-residence-visa-medical-fitness-test-requirements-explained-1.1731411606564) |
| A regular result takes about 24 working hours, a premium centre about 30 minutes | [Gulf News](https://gulfnews.com/living-in-uae/visa-immigration/medical-fitness-test-for-uae-residence-visa-how-to-complete-it-in-30-minutes-in-dubai-and-abu-dhabi-1.1694099301884) |
| Law No 4 of 2026 regulates shared housing: permits, a limit of people, inspections, fines up to AED 500,000 | [Khaleej Times](https://www.khaleejtimes.com/uae/dubais-shared-housing-law-up-to-dh500000-fines-permits-rules-explained), [The National](https://www.thenationalnews.com/news/uae/2026/09/03/what-dubais-new-shared-housing-law-means-for-tenants-landlords-and-operators/) |
| A dividing wall needs a permit of Dubai Municipality | [Gulf News](https://gulfnews.com/living-in-uae/housing/dubais-crackdown-on-illegal-room-partitions-what-renters-need-to-know-1.500180604) |
| Yearly asking rents 2026: studio in Deira 40,000, studio in JVC 54,000, one bedroom in JVC 79,000, in the Marina 103,000, two bedrooms in JVC 113,000, in the Marina 157,000 | [Bayut H1 2026](https://www.bayut.com/mybayut/dubai-rental-market-report-h1-2026) |
| Zero alcohol at the wheel. A fine of AED 20,000 to 100,000, prison or both | [The National](https://www.thenationalnews.com/news/uae/2026/08/17/drunk-abu-dhabi-driver-jailed-for-six-months-and-fined-dh100000-for-driving-on-wrong-side-of-road/) |
| Alcohol from the age of 21, in licensed places | [Virgin Radio Dubai](https://www.virginradiodubai.com/trending/uae/lawyers-explain-uaes-zero-tolerance-approach-to-dui/), one source without a date |
| Safari cars drive with low tyre pressure, belts on. Guides need a permit | [Khaleej Times](https://www.khaleejtimes.com/uae/kt-for-good-never-drive-alone-in-the-desert) |

No source gave a rent for a partition. That price belongs to the game.

## Homes

Prices are a month in the game. They follow the yearly figures above, divided by twelve and rounded.

| Step | id | Home | Rent | Room model |
|---|---|---|---|---|
| 1 | `part-rigga` | Partition, Al Rigga | 1,300 | `partition` |
| 1 | `part-karama` | Partition with a window, Al Karama | 1,600 | `partition` |
| 1 | `part-intl` | Partition, International City | 1,000 | `partition` |
| 2 | `deira` | Studio, Deira | 3,300 | `studio` |
| 2 | `jvc-studio` | Studio, Jumeirah Village Circle | 4,500 | `studio` |
| 3 | `jvc-one` | One bedroom, Jumeirah Village Circle | 6,600 | `onebed` |
| 3 | `marina-one` | One bedroom, Dubai Marina | 8,600 | `onebed` |
| 4 | `jvc-two` | Two bedrooms, Jumeirah Village Circle | 9,400 | `twobed` |
| 4 | `marina-two` | Two bedrooms, Dubai Marina, 40th floor | 13,100 | `twobed` |
| 5 | `mirdif`, `bay`, `marina`, `jumeirah`, `palm`, `downtown` of `PROPERTIES` | to buy | | `penthouse` |

The five small homes of older versions are no longer for sale. Who owns one keeps it.

To move, the player pays the first month and a deposit of five percent of the year, and must keep two more months of rent in the account. The deposit of the old home comes back. The wage is 8,500, after the raise 10,000. Food, phone and metro cost 1,700, a car 900 more. After the story one drive is one day. Every 30 days the wage comes in and rent and food go out. Money never falls below zero: who cannot pay twice moves one step down, with a friendly call from Arjun.

An average player drives one own mission between two drives of the story. `tests/life.test.ts` plays this: the first studio after 8 drives with a licence, one bedroom after 16, two bedrooms after 26. Who drives only the story needs 4, 10 to 13 and 23 to 26, because more wages lie between the drives.

Two devices: every month and every bought home has a key in `LifeState.months`, so a merge counts it once. When both devices moved, the newer home stays and the other move costs nothing.

Older saves: a player before the first commute gets the partition of the same district and the difference back. Everybody else keeps the home.

## Going out

| id | What | Where | Cost |
|---|---|---|---|
| `club` | A night in an invented club on a roof in Business Bay. Doors from 21 | Business Bay | 250 |
| `safari` | Pick-up, air out of the tyres, dunes at sunset, camp with dinner, camel and stars | Desert near Al Lahbab | 220 |
| `dhow` | Dinner on a wooden dhow | Dubai Marina | 180 |
| `skydeck` | The view from the top at blue hour | Downtown | 190 |
| `beachclub` | A day by the sea | Jumeirah | 200 |

Rules for the content:
- Before the club the player decides: drive and drink juice, or take a taxi both ways. After a drink the car stays shut. Arjun holds the key. The text names the zero rule. Nothing rewards alcohol.
- The desert guide drives. The player learns why nobody goes alone.
- Decent for everybody: people dance and talk. No sexual content, no brands, no real club, no real person.

## Interfaces

`src/game/story/types.ts` holds them. Do not change a name without telling the others.

- The story does not use `medical-hall` any more: the waiting hall with the token was cut for pace. The room and its files stay.
- `RoomId`: `medical-hall`, `blood-room`, `xray-room`, `id-counter`, `partition`, `studio`, `onebed`, `twobed`, `penthouse`, `club`, `camp`.
- A `scene` beat with `room` plays in that room, not on the street. `right` and `ahead` of the cast count from the mark of the room.
- A new beat `task` is a scene with things to do: `steps`, each with `do`: `press` (one tap), `hold` (keep pressed for `sec` seconds), `fingers` (four fingers, then the thumb), `look` (hold still for a photo), `sign`. Each step has a line of the person in the room. Every step also works with one key or one tap, and without any time limit.
- `src/render/rooms.ts` exports `class Room { static open(id: RoomId, scene, tier): Promise<Room>; mark: {x,y,z,h}; act(step: string): void; step(dt): void; close(): void }`.
- `Base.month`, `Base.when` and `home` of an option: see STORY.md.
- `Story.visit()` plays an evening out beside the story. The price goes out at its end. The menu ends it without a price.
- `src/game/life.ts` owns homes to rent, months and outings: plain functions on `LifeState`, no DOM, no three.js.
- `Profile.life?: LifeState` goes into the save file and the cloud.

## Look

Rooms are built in Blender with real sizes, soft light baked into a light map, PBR materials with 4096 pixel textures on the two upper tiers, 2048 on medium, 1024 on low. Glass, metal and tiles reflect. One room downloads at most 12 MB on high and 3 MB on low. People in a room keep the figures of the story.
