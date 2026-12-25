# Route check: Al Karama to Burj Khalifa

Mission `karama-burj`, 8,239 m, no Salik gate. Checked on 25 December 2026 against the OpenStreetMap planet file of 21 December 2026 and Overture 2026-12-16.

Nobody has driven this route for the project. "Mapped" means that a volunteer entered the value in OpenStreetMap. It does not mean that the value is right today. "Estimate" means that the map has no value, or contradicts itself. The game marks estimates.

- Lane count mapped on 7,857 m, 95 %.
- Speed limit mapped on 6,507 m, 79 %.
- Turn arrows mapped on 641 m.

## Segments

Metres count from the start. Lanes count one direction.

| Metres | Road | Lanes | Source of lanes | Limit | Source of limit | Signs and arrows | Open question |
|--:|---|--:|---|--:|---|---|---|
| 0 to 34 | 10b Street | 1 | Mapped | 40 | Mapped, from a sign | | |
| 34 to 197 | 17a Street | 1 | Mapped | 40 | Mapped, from a sign | | |
| 197 to 481 | 6a Street | 1 | Mapped | 40 | Mapped | | |
| 481 to 499 | Kuwait Street | 2 | Mapped | 60 | Mapped | | |
| 499 to 569 | Kuwait Street | 3 | Mapped | 60 | Mapped | reverse, through, through | |
| 569 to 696 | Kuwait Street | 4 | Mapped | 60 | Mapped | left, through, through, right | |
| 696 to 725 | Kuwait Street, inside the junction | 2 | Mapped | 60 | Mapped | The map bans the turn into the first carriageway at 696 m | |
| 725 to 738 | Sheikh Khalifa Bin Zayed Street (D88) | 4 | Mapped | 60 | Estimate, next piece | | |
| 738 to 1,455 | Sheikh Khalifa Bin Zayed Street | 4 | Mapped | 60 | Mapped | Side road at 1,130 m: Sheikh Rashid Street | |
| 1,455 to 1,547 | Sheikh Khalifa Bin Zayed Street, bridge | 3 | Estimate, next piece. The map says 6 and contradicts itself | 60 | Estimate, same road | Arrows left out | Question 1 |
| 1,547 to 1,700 | Sheikh Khalifa Bin Zayed Street, bridge | 3 | Mapped 2021 | 60 | Estimate, same road | | Questions 1 and 2 |
| 1,700 to 2,322 | Sheikh Khalifa Bin Zayed Street | 4 | Mapped | 60 | Estimate, same road | At 2,322 m left: Sheikh Zayed Road, Abu Dhabi, E11 (South). Right: 2nd December Street, Zaa'beel Palace Street, D73 | Question 2 |
| 2,322 to 3,125 | Sheikh Khalifa Bin Zayed Street, with an underpass | 2 | Mapped | 80 | Mapped | | |
| 3,125 to 4,106 | Sheikh Zayed Road (E11) | 4 | Mapped | 100 | Mapped | Exit 52 at 3,978 m: Al Ebdaa' Street | Question 3 |
| 4,106 to 5,510 | Sheikh Zayed Road | 5 | Mapped | 100 | Mapped | Exit 50 at 5,510 m: Financial Centre Street, Burj Khalifa, The Dubai Mall, Al Safa Street, Jumeira, Museum of the Future, D71 | Question 4 |
| 5,510 to 5,830 | Ramp of exit 50 | 1 | Mapped | 80 | Mapped | At 5,830 m left: Financial Center Street, Burj Khalifa, The Dubai Mall, Museum of the Future, D71 (East). Right: Al Safa Street, Jumeira, D71 (West) | |
| 5,830 to 6,337 | Ramp | 2 | Mapped | 60 | Mapped | | |
| 6,337 to 6,468 | Ramp, bridge | 3 | Mapped | 60 | Mapped | through, through, right. At 6,468 m left: Burj Khalifa (lower level). Right: The Dubai Mall (Upper Level) | |
| 6,468 to 6,599 | Ramp, bridge | 2 | Mapped | 60 | Estimate, same ramp | | Question 5 |
| 6,599 to 6,647 | Ramp | 2 | Mapped 2020 | 60 | Estimate, same ramp | through, right. At 6,647 m: Financial Center Street, Burj Khalifa, D71 (East). Other branch: Al Sharjah, Sheikh Zayed Road, E11 (North) | Question 5 |
| 6,647 to 6,950 | Ramp | 1 | Mapped | 60 | Estimate, same ramp | | Question 5 |
| 6,950 to 7,215 | Financial Center Street (D71) | 6 | Mapped | 80 | Mapped | left, left, through, through, through, right | |
| 7,215 to 7,330 | Ramp | 1 | Mapped | 40 | Mapped, from a sign | No sign text in the map | Question 6 |
| 7,330 to 7,869 | Sheikh Mohammed bin Rashid Boulevard | 3 | Mapped | 40 | Mapped | | |
| 7,869 to 7,949 | Access road without a name | 2 | Mapped | 40 | Estimate, road class | | Question 7 |
| 7,949 to 8,239 | Access road with two roundabouts | 1 or 2 | Estimate | 40 | Estimate, road class | | Question 7 |

## Errors found and fixed

All of them were in our own code. The fixes change the whole map.

| Error | On this route |
|---|---|
| A segment took the tags of its first OSM way only | Kuwait Street had 2 lanes before the U-turn lane, now 3. Sheikh Zayed Road changed from 4 to 5 lanes at 4,830 m, now at 4,106 m. The ramp at 6,337 m had 2 lanes, now 3. Two sets of arrows were missing |
| The same error gave some limits to pieces without one | 1,455 to 2,145 m on D88 showed 60 as mapped. The map has no limit there. It is now an estimate |
| An estimate looked at the road class, not at the rest of the same road | D88 at 2,145 m and the ramps from 6,468 m showed 80. They now take the 60 of the same road |
| Sign names came in alphabetical order | Exit 50 now reads as in the map |
| English road names were missing | D88 from 2,322 m had only the Arabic name |
| Arrows and lanes that end at once | The D88 bridge would have 6 lanes with left and right arrows, but no road to turn into. Its two carriageways lie 10 m apart, so 6 lanes each way cannot fit. In a test drive an oncoming car drove on our side. Both carriageways now have 3 lanes, marked as an estimate |
| Guidance ignored the "left" arrow before a road with two carriageways | On Kuwait Street the game advised the two straight lanes, although the route turns left 80 m later. It now advises the left lane from 156 m before the turn |

No manual correction was needed or possible. We found no outside evidence that is better than the map, so `data/overrides` stays empty.

## Test drives

The test driver arrives in all nine traffic patterns without a new route. Grades: 7 A, 2 B, no Fail. With the first map: 6 A, 1 B, 2 Fail. The mission pattern itself gives 96, grade A.

## Photos

The reference photos do not settle any open question. `gldv2 c23e0f718d02b709` shows a sign with limit 100 and minimum 60 on Sheikh Zayed Road near exit 47, outside this route and with an unknown date. It fits the mapped 100. `gldv2 abbc133c9ff22d36` and `openimages 0f236f3241ff99dc` show the road between the Trade Centre and the Financial Centre while the Metro was being built, so before about 2010. The overhead signs in them cannot be read.

## What to check on the ground

1. D88 bridge over Sheikh Rashid Road, 1,455 to 1,700 m. How many lanes does it have? The map says 6, then 3, then 4. It also has arrows for a junction that the bridge passes over. We suspect that these tags belong to the road below. We cannot prove it.
2. D88 from 1,455 to 2,322 m. Which limit do the signs show? The road before has 60, the road after has 80.
3. Sheikh Zayed Road at 3,125 m. D88 joins with 2 lanes and the main road stays at 4 lanes. Do the lanes merge, or is there a fifth lane before 4,106 m?
4. Exit 50. Is there a lane that only leaves? The map has no arrows for it. The advice to keep in the right lane is an estimate.
5. Ramps from 6,468 to 6,950 m. Which limit do the signs show?
6. The ramp at 7,215 m from Financial Center Street to the boulevard. What does its sign say?
7. The last 370 m to the Burj Khalifa entrance. Lanes, limit, and whether private cars may use this road.

A person who checks a point sends a correction through the admin tool, with a photo or a date as evidence.
