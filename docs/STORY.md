# The story

One expat, one friend on the phone, one licence. The script is in `src/game/story/script.ts`, its drives in `src/game/story/missions.ts`, the types in `src/game/story/types.ts`. The engine that plays it is `src/game/story/engine.ts`. The facts behind the licence steps are in [LICENCE_JOURNEY.md](LICENCE_JOURNEY.md).

## The arc

Day 1 is a Sunday in early September.

| Chapter | Days | What happens | What changes for the player |
|---|---|---|---|
| Landing | 1 | Airport, the wrong door of the taxi, a hotel in Deira | You are a passenger |
| First week | 2 to 6 | Metro, contract, medical test, fingerprints, coffee with Arjun | You learn why your Indian licence does not count |
| A place to live | 9 to 11 | A drive with Arjun, a viewing, three homes to choose from | First decision that costs money |
| The learner | 31 to 52 | One month later: visa, Emirates ID, money home, traffic file, eye test, lectures, theory test | Learning permit |
| Behind the wheel | 55 to 75 | Five lessons, yard training, yard test | You drive with Salma |
| The road test | 75 to 94 | Internal assessment, highway, examiner Yousuf | Full licence |
| Your first car | 95 to 100 | Karama to Burj Khalifa, Arjun sells you his car, first commute | Own car |
| Your Dubai | 122 to 160 | Your mother visits, Global Village, Hatta, a raise, maybe a better flat, Leena asks you for help | You are the friend who explains |

Lessons, assessment and highway stand in the order of the 2026 roadmap of a real institute: night lesson and yard test first, then the assessment, then the highway, then the road test.

Four threads run through the whole story. Keep them alive when you add beats.

- **The wrong door.** In India the driver sits on the right. You walk to the wrong door on day 1, again on day 55, your mother does it, and Leena does it at the end.
- **Three seconds of signal.** Salma taught it to Arjun, Arjun and Salma teach it to you, you teach it to Leena.
- **Exit, lane, building.** The advice of the taxi driver on day 2. You repeat it on your first commute.
- **Leena's friend.** Leena has no licence and asks "for a friend". The friend is Leena.

## The cast

| Who | Name | Voice |
|---|---|---|
| hero | the player, `{name}` | Polite, a little nervous, funnier with every chapter. No gender in any text |
| friend | Arjun | From the same city, six years in Dubai, lives in Karama. Quick, warm, laughs about himself. Failed the road test twice |
| instructor | Salma | Calm and dry. Short sentences. Praises rarely, so it counts |
| examiner | Yousuf | Correct and fair. Says what comes next |
| hr | Leena | Organised, friendly. Nine years on the metro |
| family | Ma | Asks if you ate. Afraid for you, does not say it until day 122 |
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
- Money never falls below zero on the poorest path without any reward from a drive. The lowest point is AED 1,800 on day 39.
- Lessons, rides and tests have a reward of 0. The wage comes from the job, after rent and food.

## Beats

The kinds are `card`, `scene`, `call`, `chat`, `choice`, `ride`, `drive`, `theory` and `yard`. The licence checklist on the phone looks for one beat id each that starts with `file`, `eye` and `lecture`. It finds the tests by their kind. Do not use these three words at the start of another id.

`pass` in a drive is the lowest score: 50 to 60 in lessons, 70 in the assessment, 75 in the road test, 0 in private drives. A critical mistake fails any drive.

In scenes two people face each other along the street: the hero 0.65 m behind the spot, the other person 0.65 m ahead. `pair()` in the script sets this up.

### Add a beat

1. Put it at its place in the list of its chapter. The order in the file is the order of the story. Keep the day equal or later.
2. Give it an own id. Saves keep this id, so do not rename a beat after a release.
3. Write `title` and `goal` with `T(en, ar, hi)` and the lines with the voice of the person: `arjun(...)`, `salma(...)`, `me(...)`.
4. A new drive needs a mission in `missions.ts`. Its id starts with `s-`. New places go into `SP` with map metres, x to the east and y to the north. New English texts go into the word list below the missions.
5. A ride has no length over 6 km, because the player only watches.
6. Run `npx vitest run tests/storyScript.test.ts`. It checks ids, days, texts, places, routes, money and the order of the licence steps.

A native speaker has not read the Arabic and the Hindi yet.
