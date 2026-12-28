# Missions

## Capers

A caper is a short mission with one idea, one rule of its own, a turn in the middle and a picture at the end. All capers are open from the start, without a licence. You find them on the shelf "Capers" of the Explore page, at a yellow sign in the street, on the big map, or somebody rings you.

| Caper | Where | Idea | Turn | Extra | You keep |
|---|---|---|---|---|---|
| The Cake | Al Souk Al Kabeer | A wedding cake of five floors stands on your pickup. The bar shows how it leans. | The same flowers, the wrong bride: the wedding is at another hotel. She asks for the top floor. | All five floors arrive | A tiny cake for your roof |
| Valet | Business Bay | Four guests, four cars, and each parking has its own trouble: a tight bay, tail first, forty seconds, a car that rolls. The mood of the guests is the clock. | One guest forgot which car is his. The horn finds it. | Not a scratch on the yellow car | A valet cap |
| Stunt Double (the film is called The Melon Job) | Dubai Studio City, closed film set | Jump, slide and stop on the star, three takes. | The director wants all of it in one take. | No melon is hurt | A clapperboard |
| The Falcon | The dunes at Lahbab | Follow the falcon and keep her signal. | She lands on your roof. Now drive softly. | The signal never drops below half | A falcon for your roof |
| The Karak Machine | Al Karama | Follow a green van. The bar has two bad ends: lost and seen. | The thief buys flowers, and his mother has the tea machine. | He never looks in the mirror | A tea glass |
| Honk Back | The dunes at Lahbab | A sandstorm. Press the horn, listen, and pull three lost cars together. | The radio mast falls and you are lost as well. The way home is the big fire. | The rope never snaps | An ice cream |
| Behind the Blue Cat | Al Karama | Three hot dinners. The customers describe signs, not addresses. | The last customer does not know where he is and keeps walking. | Every place at the first try | A blue cat |
| The Key | Al Wasl | Bring a car for two million dirhams over the humps without a scratch. | The gull likes the paint. The horn keeps it away. | It arrives as clean as it left | A seagull |
| The Grin | Dubai Autodrome | One lap against Rico, who says that he has never lost. | He runs dry in the last part. | Take him to the finish | Finish flags |
| Camel TV | Al Marmoom side | You drive the camera car of a camel race with robot jockeys. | Number 7 turns round, and the race does not matter any more. | The flowers from close by | A robot jockey |
| Three Riddles | Bur Dubai | No arrow and no route: think, stop at the place, press the horn. | The third answer is closer than you think. | No help | A treasure chest |
| Omar Takes the Metro | Business Bay | You drive, he takes the train of the real timetable. The speed limit counts, a flash costs you 25 seconds. | He sleeps through his station. | Not one flash | A metro train |
| Do Not Tell Dana | Al Karama | Collect the guests with a balloon arch on the roof. Dana sits in a taxi nearby and must not see it. | She goes home, and home is where the party is. | She never looks up | Balloons |
| Seven Ducklings | Al Wasl | Rain, puddles, rubber ducklings on the street. Waves drive them away. | The seventh is a real one. | Not one wave | A captain duck |

Rules that hold for all of them:

- Fast driving, slides and jumps earn something only on closed ground: the film set, the dunes, the Autodrome. On a public road no caper pays for speed.
- To fail costs nothing. "Again" starts a new try at once.
- Three stars pay in full. A better medal pays the difference to the old one, the same medal again pays a tenth. Medals and things you won are keys in `discovered` of the profile (`caper:<id>:<stars>`, `caper:<id>:b`, `item:<item>`), so two devices can be merged and nothing is paid twice.
- The arrows on the road lead to the goal wherever a caper has a route on public roads. Where you have to search, there is no route and there are no arrows.
- A start card shows the first line while the shapes, the lent cars and the shaders of the caper load. Nothing is loaded or built during the drive. `src/render/caperNeeds.ts` lists the shapes, and the tests fail when one is missing there or when a caper needs more than 15 draw calls for its things.
- People and firms in them are invented.

A caper is one file in `src/game/capers/`: its texts in three languages and a script that reads from top to bottom. `run.ts` is what a script can use, `list.ts` is the shelf, `src/render/capers.ts` draws the things. `tests/capers.test.ts` and `tests/capersPlay.test.ts` play every one of them on the real map without a browser.

## Drives

Content lives in `src/game/content.ts` in English. The Arabic and Hindi lines live in `src/ui/lang/content/`, with the English line as the key. When you change an English line, `tests/lang.test.ts` fails until both translations follow. Until then the game shows the English line. A native speaker still has to read both translations.

Routes come from the map at run time, so a map update changes them. The table shows the 2026.12.24 map.

| Mission | From | To | Route | Free flow | Junctions | Salik gates | Level |
|---|---|---|--:|--:|--:|---|--:|
| Al Karama to Burj Khalifa | Al Karama | Burj Khalifa | 8.2 km | 11 min | 19 | none | 1 |
| BurJuman to Dubai Mall | BurJuman | Dubai Mall | 8.6 km | 12 min | 16 | none | 1 |
| Al Mankhool to Airport Terminal 1 | Al Mankhool | Dubai International Airport Terminal 1 | 8.4 km | 12 min | 15 | Al Maktoum Bridge | 2 |
| Deira City Centre to Dubai Marina | Deira City Centre | Dubai Marina Mall | 32.0 km | 31 min | 11 | Al Garhoud Bridge, Al Safa North, Al Safa South, Al Barsha | 3 |
| Business Bay to JBR | Business Bay Metro Station | The Walk JBR | 23.7 km | 22 min | 18 | Al Safa North, Al Safa South, Al Barsha | 3 |
| Mall of the Emirates to Palm Jumeirah | Mall of the Emirates | Atlantis The Palm | 16.3 km | 23 min | 27 | Al Barsha | 2 |
| International City to Downtown Dubai | International City | Dubai Mall | 19.6 km | 23 min | 19 | none | 3 |
| Al Karama to Dubai Internet City | Al Karama | Dubai Internet City Metro Station | 22.7 km | 20 min | 14 | Al Safa North, Al Safa South, Al Barsha | 3 |
| Dubai Marina to Global Village | Dubai Marina Mall | Global Village | 23.9 km | 33 min | 19 | none | 4 |
| Dubai to Hatta | Dubai Festival City Mall | Hatta Heritage Village | 124.8 km | 84 min | 45 | none | 6 |
| Jumeirah coast road | Jumeirah Mosque, by Jumeira Street | Burj Al Arab | 14.6 km | 26 min | 5 | none | 1 |
| Mirdif to Expo City | Mirdif City Centre | Expo City Dubai | 55.7 km | 51 min | 41 | none | 5 |

### Driving school

- Move off and stop: Belt, lights, mirrors, then move. Stop smoothly at each signal.
- Hold your lane: Stay in the centre of one lane.
- Mirror, signal, move: Change lanes in the right order: mirror, signal, look, move.
- Signals and turn lanes: Read the arrows on the road and pick the lane that goes your way.
- Roundabouts: Give way, pick the lane for your exit and signal right when you leave.
- Join a highway: Use the slip road to match the speed, then merge.
- Leave a highway: Move right in time and slow down on the ramp, not before it.
- Keep a safe gap: Hold two seconds or more behind the car ahead.
- U-turns: Turn round only where the road allows it.
- Drive at night: Use low beam and leave a longer gap.
- Drive in rain: Grip falls and stopping takes longer.

### Practice tests

- City practice test: A scored city drive modelled on published UAE rules. It is not an official RTA test.
- Highway practice test: Join, pass, hold a gap and exit. Not an official RTA test.
- Night practice test: Lights, distance and lane discipline after dark. Not an official RTA test.
- Full practice test: City, bridge, highway and Downtown in one drive. Not an official RTA test.

### Hazards

- Cut-ins: Drivers change lanes in front of you. See it early and lift off.
- Sudden braking: Cars ahead stop hard. Your gap decides the result.
- People on foot: Old Dubai at a busy hour. Read the pavement as well as the road.
- Sandstorm: You see less than you need at normal speed. Drive to what you see.

### Parking

- Drive into a bay: A practice bay next to a real street. The bay is ours, not a real marking.
- Angle bay: A practice bay next to a real street. The bay is ours, not a real marking.
- Reverse into a bay: A practice bay next to a real street. The bay is ours, not a real marking.
- Parallel parking: A practice bay next to a real street. The bay is ours, not a real marking.
- Garage space: A practice bay next to a real street. The bay is ours, not a real marking.
- Mall car park: A practice bay next to a real street. The bay is ours, not a real marking.

### Daily and weekly

Each day has a drive between two places, with weather and time picked from the date. Each week has a longer tour. Every device shows the same one, with no server.

## What a mission holds

The briefing shows start, destination, route on the map, length, time, tolls, goals, the junctions to prepare for with their lanes, expected signs, likely hazards and the reward.

## When a mission is complete

1. The car stops near the legal access point of the destination, after all waypoints.
2. The score is final. A grade of A needs 92, B needs 82, C needs 70, D needs 55.
3. A critical mistake, such as a red light, a wrong way, a hard collision or a person at risk, fails the mission. The reward is then zero.

A parking lesson is complete when the car stands still inside the bay. It scores angle, centring and distance to the lines.

## Rewards

XP follows distance and score. Money follows the mission's reward and the grade. Time never counts, so a fast drive earns no more than a calm one. `tests/profile.test.ts` checks this.
