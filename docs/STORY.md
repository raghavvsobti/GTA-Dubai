# The story

One expat, one friend on the phone, one licence. The script is in `src/game/story/script.ts`, its drives in `src/game/story/missions.ts`, the types in `src/game/story/types.ts`. The engine that plays it is `src/game/story/engine.ts`. The facts behind the licence steps are in [LICENCE_JOURNEY.md](LICENCE_JOURNEY.md).

## The arc

Day 1 is a Sunday in early September.

| Chapter | Days | What happens | What changes for the player |
|---|---|---|---|
| Landing | 1 | Airport, the wrong door of the taxi, a hotel in Deira | You are a passenger |
| First week | 2 to 6 | Metro, contract, medical centre with token, blood sample and X-ray, the result, fingerprints, coffee with Arjun | You learn why your Indian licence does not count |
| A place to live | 9 to 12 | A drive with Arjun, a viewing, three partitions to choose from, the first night behind a thin wall | First decision that costs money |
| The learner | 31 to 52 | One month later: visa, the Emirates ID at the counter, money home, traffic file, eye test, lectures, theory test | Learning permit |
| Behind the wheel | 55 to 75 | Five lessons, yard training, yard test | You drive with Salma |
| The road test | 75 to 94 | Internal assessment, highway, examiner Yousuf | Full licence |
| Your car, your door | 95 to 115 | Karama to Burj Khalifa, Arjun sells you his car, first commute. The wall has no permit, a club night, the first studio, a desert safari | Own car, own door |
| Your Dubai | 122 to 160 | Your mother visits, Global Village, Hatta, a raise, a plan for the next home, Leena asks you for help | You are the friend who explains |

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

- Arjun writes or calls before a new kind of step. He says what comes next and why.
- A line has fewer than 140 characters. A talk has 3 to 12 lines, a drive 2 to 6 lines.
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

## Beats

The kinds are `card`, `scene`, `task`, `call`, `chat`, `choice`, `ride`, `drive`, `theory` and `yard`. A `task` is a scene with things to do. Its steps are `press`, `hold`, `fingers`, `look` and `sign`. A scene or a task with `room` plays in a room, with `live` in a place of an outing.

Three fields change what a beat does. `month: true` ends a month: the wage comes in, rent, food and car go out, counted by `src/game/life.ts`. `when` plays the beat only after a certain answer. `home` in an option rents a home from `RENTS`; `money` of the option is minus the first month and the deposit, and the old deposit comes back by itself. The licence checklist on the phone looks for one beat id each that starts with `file`, `eye` and `lecture`. It finds the tests by their kind. Do not use these three words at the start of another id.

`pass` in a drive is the lowest score: 50 to 60 in lessons, 70 in the assessment, 75 in the road test, 0 in private drives. A critical mistake fails any drive.

In scenes two people face each other along the street: the hero 0.65 m behind the spot, the other person 0.65 m ahead. `pair()` in the script sets this up.

### Money on the way

Without any reward from a drive, in AED, after the beat. Least spent: the cheapest partition and studio, 10 training hours. Most spent: the dearest ones, 20 training hours, taxi to the club.

| Beat | Day | Least spent | Most spent |
|---|---|---|---|
| `contract` | 2 | 8,925 | 8,925 |
| `first-home` | 10 | 7,325 | 6,365 |
| `visa` | 31 | 13,125 | 11,565 |
| `money-home` | 33 | 11,625 | 10,065 |
| `hours` | 37 | 8,180 | 5,420 |
| `eye-test` | 39 | 8,020 | 5,260 |
| `half-way` | 62 | 13,820 | 10,460 |
| `licence` | 94 | 13,500 | 10,140 |
| `payday-three` | 96 | 19,300 | 15,340 |
| `first-car` | 98 | 12,300 | 8,340 |
| `club-way` | 104 | 12,050 | 8,020 |
| `first-studio` | 108 | 7,370 | 1,780 |
| `studio-keys` | 110 | 7,150 | 1,560 |
| `safari-camp` | 115 | 6,930 | 1,340 |
| `winter` | 122 | 9,530 | 2,740 |
| `raise` | 152 | 16,630 | 8,640 |
| `your-dubai` | 160 | 16,630 | 8,640 |

### Add a beat

1. Put it at its place in the list of its chapter. The order in the file is the order of the story. Keep the day equal or later.
2. Give it an own id. Saves keep this id, so do not rename a beat after a release.
3. Write `title` and `goal` with `T(en, ar, hi)` and the lines with the voice of the person: `arjun(...)`, `salma(...)`, `me(...)`.
4. A new drive needs a mission in `missions.ts`. Its id starts with `s-`. New places go into `SP` with map metres, x to the east and y to the north. New English texts go into the word list below the missions.
5. A ride has no length over 6 km, because the player only watches.
6. Run `npx vitest run tests/storyScript.test.ts`. It checks ids, days, texts, places, routes, money and the order of the licence steps.

A native speaker has not read the Arabic and the Hindi yet.
