# The story

One expat, one friend on the phone, one licence. The script is in `src/game/story/script.ts`, its drives in `src/game/story/missions.ts`, the types in `src/game/story/types.ts`. The engine that plays it is `src/game/story/engine.ts`. The facts behind the licence steps are in [LICENCE_JOURNEY.md](LICENCE_JOURNEY.md).

## The arc

The game opens one year later: your own car on Sheikh Zayed Road at dusk, the towers lit, Arjun on the speaker. It is about 2 km from the Downtown exit to the Burj Khalifa, any end counts, nothing is scored, and a Skip button stands on the screen. Then the card "One year earlier" and the airport. Day 1 is a Sunday in early September.

| Chapter | Days | What happens | What changes for the player |
|---|---|---|---|
| Landing | 1 | The wrong door of the taxi, a short ride to the hotel in Deira | You are a passenger |
| First week | 2 to 7 | Contract, a paid trial in the closed yard of the school, blood sample, X-ray, a paid shift with the company pickup, fingerprints, another shift. Each of the three desks is one step | You drive in a closed yard from day 3, and you are paid |
| A place to live | 9 to 12 | Three partitions to choose from, the first night behind a thin wall, a late shift | First decision that costs money |
| The learner | 31 to 46 | Visa, Emirates ID at the counter, traffic file with the choice of hours, first lesson on the road, eye test, lectures, lane lesson, a shift, theory test | Learning permit, and a lesson right after it |
| Behind the wheel | 49 to 75 | Signals, roundabouts, money home, night lesson, yard training, yard test | You drive with Salma |
| The road test | 75 to 94 | Internal assessment, highway, examiner Yousuf | Full licence |
| Your car, your door | 95 to 115 | Arjun lends his car for a drive to the Burj Khalifa and sells it to you, first commute with Joel on the speaker: the wall has no permit. A club night, the first studio, a desert safari: Saif asks whether you drive his second Land Cruiser behind him over two dunes or ride with him | Own car, own door |
| Your Dubai | 122 to 160 | Rain on the way to the airport, your mother visits, Global Village, fog at Hatta, a raise, the next home, Leena asks you for help | You are the friend who explains |

Lessons, assessment and highway stand in the order of the 2026 roadmap of a real institute: night lesson and yard test first, then the assessment, then the highway, then the road test.

Five threads run through the whole story. Keep them alive when you add beats.

- **The wrong door.** In India the driver sits on the right. You walk to the wrong door on day 1, again on day 55, your mother does it, and Leena does it at the end.
- **Three seconds of signal.** Salma taught it to Arjun, Arjun and Salma teach it to you, you teach it to Leena.
- **Exit, lane, building.** The advice of the taxi driver on day 2. You repeat it on your first commute.
- **Leena's friend.** Leena has no licence and asks "for a friend". The friend is Leena.
- **The lamp.** Somebody left it on the shelf of the partition for the next person. Joel gives it to you on day 101. It stands at the window of the studio.

## The cast

| Who | Name | Voice |
|---|---|---|
| hero | the player, `{name}` | Polite, a little nervous, funnier with every chapter. No gender in any text |
| friend | Arjun | From the same city, six years in Dubai, lives in Karama. Quick, warm, laughs about himself. Failed the road test twice |
| instructor | Salma | Calm and dry. Short sentences. Praises rarely, so it counts |
| examiner | Yousuf | Correct and fair. Says what comes next |
| hr | Leena | Organised, friendly. Nine years on the metro |
| family | Ma | Asks if you ate. Afraid for you, does not say it until day 122 |
| flatmate | Joel | Baker, sleeps behind the thin wall. His alarm rings at four. Warm, shares the soup |
| guide | Saif | Drives in the desert. Calm, short, funny without a smile |
| clerk, agent, driver | no names | Hotel, counters, institute, flats, taxis |
| system | SMS | Always ends with a line that the message belongs to the game |

## Rules

- Talk happens at the wheel wherever it fits: Arjun, Salma, Joel, Ma and Leena speak during the drives. A part without the wheel is short.
- A line has at most 90 characters in English, at most 120 in Arabic and Hindi. A scene, a call or a chat has at most 4 lines, a drive or a ride 2 to 4, an answer to a choice 1.
- Lines in a drive help with this part of the road. The first line fits the start, the last line fits the end.
- Every text exists in English, Arabic and Hindi. All three say the same thing, not the same words.
- The hero has no gender. Hindi avoids forms such as "गया" and "रहा हूँ" for the hero. Arabic follows the interface and uses the general imperative.
- No romance, no politics, no jokes about religion or a people. The jokes are about parking, pickles and cones.
- Real place names, invented companies. No brand, no logo, no real person.
- Each test says that it is no official RTA test.
- A failed try gives a short, kind text (`retry`) and a new try. Nobody pays for it in the game.
- Fees and hours come from LICENCE_JOURNEY.md. Change them there first.
- Money never falls below zero on any path without any reward from a drive. The test plays all of them with the rules of `src/game/life.ts`.
- Inspectors, owner and agent are no villains. Everybody gets time and the deposit back. Nobody laughs about people who share a flat.
- Nothing rewards alcohol. Who drives, drinks juice. The text before the club names the zero rule and its fine.
- Lessons, rides and tests have a reward of 0. The wage comes from the job, after rent and food.

## Paid shifts and the used car

- Between the contract and the licence the hero is paid for driving where no licence is needed: closed yards only (`job` on a `yard` beat, `JOB` in `src/game/shifts.ts`). No part has him drive on a public road without a licence. AED 300 for finishing and up to 100 for care, a quarter less for each fault or extra try. Speed is never paid.
- The pay of the shifts is noted in `profile.shifts`. AED 1,500 of it is the down payment of a used Sunny (2011, 212,000 km), about four shifts. The garage and the showroom show a bar with the shifts that are missing. It is taken with a full licence.
- After the licence the menu offers two short shifts, a parcel and a passenger (`SHIFTS` with `rates` in `src/game/content.ts`): 150 to 210 seconds for a careful drive, AED 400 at most, 150 for each leg and 50 more for a leg without a finding. Every door has to be served: the drive does not end without it, a passed door waits and the route leads back, and without the passenger there is no pay. `tests/shortShifts.test.ts` drives each one.
- A save of 0.3.0 gets no shift that lies behind its place (`tests/saves030.test.ts`).

## Beats

The kinds are `card`, `scene`, `task`, `call`, `chat`, `choice`, `ride`, `drive`, `theory` and `yard`. A `task` is a scene with things to do. Its steps are `press`, `hold`, `fingers`, `look` and `sign`. A scene or a task with `room` plays in a room, with `live` in a place of an outing.

Three fields change what a beat does. `month: true` ends a month: the wage comes in, rent, food and car go out, counted by `src/game/life.ts`. `when` plays the beat only after a certain answer. `home` in an option rents a home from `RENTS`; `money` of the option is minus the first month and the deposit, and the old deposit comes back by itself. The licence checklist on the phone looks for one beat id each that starts with `file`, `eye` and `lecture`. It finds the tests by their kind. Do not use these three words at the start of another id.

`pass` in a drive is the lowest score: 50 to 60 in lessons, 70 in the assessment, 75 in the road test, 0 in private drives. A critical mistake fails any drive.

In scenes two people face each other along the street: the hero 0.65 m behind the spot, the other person 0.65 m ahead. `pair()` in the script sets this up.

### Money on the way

Without any reward from a drive, in AED, after the beat. Least spent: the cheapest partition and studio, 10 training hours. Most spent: the dearest ones, 20 training hours, taxi to the club.

| Beat | Day | Least spent | Most spent |
|---|---|---|---|
| `contract` | 2 | 8,965 | 8,965 |
| `first-home` | 9 | 7,365 | 6,405 |
| `visa` | 31 | 13,165 | 11,605 |
| `file-open` | 34 | 9,720 | 6,960 |
| `eye-test` | 37 | 9,560 | 6,800 |
| `half-way` | 62 | 15,360 | 12,000 |
| `money-home` | 66 | 13,860 | 10,500 |
| `licence` | 94 | 13,540 | 10,180 |
| `payday-three` | 96 | 19,340 | 15,380 |
| `first-car` | 98 | 12,340 | 8,380 |
| `club-way` | 104 | 12,090 | 8,060 |
| `first-studio` | 108 | 7,410 | 1,820 |
| `studio-keys` | 110 | 7,190 | 1,600 |
| `safari-camp` | 115 | 6,970 | 1,380 |
| `airport-drive` | 122 | 9,570 | 2,780 |
| `raise` | 152 | 16,670 | 8,680 |
| `your-dubai` | 160 | 16,670 | 8,680 |

### Pace

The story has 60 parts, two of them only after a choice (the drive to the club, the stretch over the sand), and about 160 lines. `tests/storyScript.test.ts` holds these limits, at a reading speed of one second for a line and one more for every 15 letters:

- The first part is a drive (`ahead: true`). No talk and no card stands in front of it. The car is already rolling at 86 km/h in its lane (`roll()` in `src/game/explore.ts`): without a pedal it slows down, with the foot down it keeps its speed.
- The wheel is back within four minutes after it (the paid trial in the yard), and the first lesson on the road starts within eight minutes of play, the paid shifts not counted. At most 14 parts stand before the first lesson, the paid shifts not counted.
- Up to the drive to the Burj Khalifa no stretch without the car is longer than about a minute, by the estimate of `src/game/story/pace.ts`. `tests/pace.test.ts` writes the table to `test-results/story-pace.txt`.
- After the first lesson the wheel is never more than two parts away, on every way through the story.
- No part without the wheel lasts longer than 40 seconds, a task for the hands no longer than 45.
- A ride ends by the clock after 25 seconds at the latest, also when not every line was said.
- A line by the clock (ride, yard, look ahead) stays as long as its recorded voice plus 0.4 s, at most 9 s. The game gives the length (`spoken` of the host), without it a rule of thumb from the letters holds.
- Every drive of the story starts near its goal: 1.7 to 3.8 km, the highway lesson 7 km.
- After the licence no two drives in a row have the same hour, weather and voice beside you. Rain on the way to the airport, fog at Hatta, haze before the desert, night at the club. The drive to the desert is in Arjun's Patrol (`car` on a drive: a lent car, no wear on your own).
- Three drives after the licence have a small stop on the way (`stop` on a drive, `src/game/story/stop.ts`): a parcel at the Galleria on the first commute, fuel in Al Karama with Ma, a photo for Ma at Al Wadi Park on the way to Hatta. The route leads past it with a detour under 900 m. The car has to stand there for a moment. Nothing is won and the drive passes without it.
- Bad connection: a room or a street of a part that does not load is asked for two more times (after 0.7 s and 1.5 s, the pieces of the city every 4 s). Then the part plays in front of a dimmed photo of the nearest of the 99 places, or a plain dark ground when none is within 4 km (`src/game/story/still.ts`, `backdrop` in the API). The steps and lines work as always, the car of the menu is not shown. The next part tries its own room again. A file that hangs counts as failed after 12 s without a byte (`alive`), a street after 12 s without a new piece of the city.
- Parts follow each other without a stop at the menu. One press ends a talk. After a part the game shows what it brought and what is next (`opens`, and the goal of the next part).
- The stretch over the sand (`sand` on a drive, `src/game/sandrun.ts`, `tests/sandrun.test.ts`): after the drive to the desert Saif asks (`safari-way`). "I ride with you" leads to the camp as before. "I drive behind you" gives the wheel of his second Land Cruiser for about 610 m in the dune field near Al Lahbab, whose dune shapes are estimated (docs/WORLD_GENERATION.md). Saif drives ahead on a fixed line: flat sand, up the soft side of a dune, at walking pace over the crest and down the steep side, up the next soft side, where he turns along its ridge and stops: a photo stop at sunset (17:50 on the clock of the drive). The view turns to the west. "Take the picture" keeps it as a file, "Go on to the camp" skips it. Both cars leave ruts and throw sand. On this drive only (`slides` in `src/core/vehicle.ts`) the tyres give way sideways on sand, so the car slides a little in a bend and down a side slope. On every drive over sand the wheel heights are read again after each step (`settle`), so no car lags into a steep side: `tests/sandrun.test.ts` holds both cars within 10 cm of the sand. The ground is drawn 12 cm under the height of the physics (`GROUND_DROP`), so a car on loose sand is drawn by `seat()` in `src/core/ground.ts`: on the drawn ground, each wheel on its own spring, within 3 cm on the whole route. The small map shows the track of Saif and his car. He goes 32 km/h at most, starts when you start, slows down when the gap grows over 34 m and stands at 56 m. His car is solid and he does not drive into a car in front of his nose. There is no route, no score, no time and no money: nothing is won for speed or for a jump, and the first note says so. The photo stop opens when he stands at the end and you stand within 30 m of him, and the part ends after the picture or the button. A driver who follows needs about 80 seconds. The camp is a scene 2.6 km away: nobody drives there. A player who is more than 70 m from him reads how far he is, and "Put the car back" sets the car on the line 24 m behind him. Ending the drive early is the other answer: Saif drives the rest and the story goes on at the camp, so nobody stays on the sand for good. What Saif says on the way are three of his lines from the evening safari, so each has its recorded voice.
- The card "January" is gone: with the question of Saif it was the third part in a row without the wheel for a player who rides with him. The drive to the airport opens the winter and ends its month, under the old name of the month, so nobody is paid twice.

Saves from the longer script go on: `moved` in the script names the part that took over from each removed part, and `heal()` in the engine gives the papers that the earlier parts hand over. Parts that moved in front of the place of a save are played, parts that are done are not repeated.

### Add a beat

1. Put it at its place in the list of its chapter. The order in the file is the order of the story. Keep the day equal or later.
2. Give it an own id. Saves keep this id, so do not rename a beat after a release.
3. Write `title` and `goal` with `T(en, ar, hi)` and the lines with the voice of the person: `arjun(...)`, `salma(...)`, `me(...)`.
4. A new drive needs a mission in `missions.ts`. Its id starts with `s-`. New places go into `SP` with map metres, x to the east and y to the north. New English texts go into the word list below the missions.
5. A ride has 2 to 4 lines and ends after 25 seconds. A drive starts 2 to 4 km before its goal.
6. Run `npx vitest run tests/storyScript.test.ts`. It checks ids, days, texts, places, routes, money and the order of the licence steps.

A native speaker has not read the Arabic and the Hindi yet.
