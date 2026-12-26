# Theory test

The theory test in the game is a practice test of this game. It is no official RTA test and no copy of one. The screen says so on every page of the test except in the clip part. We wrote every question ourselves. No question comes from an official or commercial question bank.

## Levels

| Level | Meaning |
|---|---|
| verified_primary | We read the official text. |
| verified_secondary | We read it in a second-hand source, or as a search excerpt of an official page. |
| unverified | Sources disagree, are too old, or do not state it. |

We checked the facts below on 25 December 2026. The service page of RTA and two pages of u.ae opened, and we read the facts marked verified_primary there. Four things did not work: dlp.dubai.gov.ae closed the connection, uaelegislation.gov.ae refused automated visitors, the old u.ae page on emergencies no longer exists, and we know the press pages only as search excerpts. We did not work around a refusal.

## How the RTA knowledge test works

| Fact | Level | Source |
|---|---|---|
| 40 questions, at least 30 right to pass | verified_primary | [RTA, driving test appointment](https://www.rta.ae/wps/portal/rta/ae/home/rta-services/service-details?serviceId=510), questions and answers at the end of the page |
| You need a valid learning permit and your Emirates ID. The knowledge test costs AED 200 and AED 20 on top | verified_primary | RTA, driving test appointment |
| The 40 include hazard video questions, and all of these must be right | verified_secondary | Excellence Driving, October 2025 |
| Eight hours of theory lectures come first for a light vehicle | verified_primary | RTA, driving test appointment |
| You choose the language when you book. Remote interpretation needs a booking five days ahead | verified_primary | RTA, driving test appointment |
| You arrive 30 minutes early. The training file is suspended after six months without a test | verified_primary | RTA, driving test appointment |
| Hazard part: five clips of about 25 seconds from a larger bank, since 1 July 2015 | verified_secondary, report of 2015 | [Khaleej Times](https://www.khaleejtimes.com/uae/transport/now-clear-yet-another-test-to-obtain-your-driving-licence-in-dubai), [The National](https://www.thenationalnews.com/uae/transport/risk-awareness-test-for-new-drivers-in-dubai-1.84284) |
| How a candidate answers a clip today: a press at the right moment, or a choice of answers | unverified | The RTA page does not mention clips |
| Time limit | unverified | The RTA page states none. Unofficial practice sites say 30 minutes |
| 35 questions with 23 right | unverified | Unofficial practice sites. This contradicts the RTA page, so we do not use it |
| 11 languages: Arabic, English, Urdu, Pashto, Hindi, Persian, Russian, Chinese, Bengali, Tamil, Malayalam | unverified for today | Press reports of about 2015. The RTA page says you choose a language and lists none |
| From 1 January 2027 theory and practical tests need at least 75 percent | verified_secondary | Khaleej Times on Cabinet Resolution 174 of 2026. We did not read the resolution |

## What the game does

| Part | In the game | Follows |
|---|---|---|
| Marks | 40 | RTA |
| Two tests | The player chooses: like the real test, or a short test of 10 questions from 10 topics | Our own choice, for the pace of the game |
| Pass mark, long test | 30 of 40. A missed clip costs one mark | 30 of 40 follows RTA. Driving schools say that every clip has to be right in the real test. The game tells the player so after a missed clip and lets the marks decide |
| Pass mark, short test | 7 of 10, no clips, 10 minutes | Our own setting |
| Split | 35 questions and 5 clips | Five clips are reported. The split into 35 and 5 is our reading |
| Time | 30 minutes for the 35 questions | Our own setting. The clock stops while the page is hidden |
| Hazard answer | One press when the hazard develops, or the same situation as a choice of three answers | Our own design |
| Languages | English, Arabic, Hindi | The languages of the game |

Marks for a clip: 5 for a press in the first fifth of the window, then one less for each further fifth, 0 outside the window. A clip counts toward the 40 when it has at least 1 mark. One wrong press is forgiven. Three or more presses give 0. With less motion switched on, the picture changes once per second and the window is one second longer.

A practice round has 10 questions, explains each answer at once and names the source. It passes at 75 percent.

## Questions

153 questions in 13 topics. A test takes a fixed number from each topic: signs 7, priority 4, markings 3, speed 3, people on foot 3, parking 2, distance 2, lights and weather 2, documents and fines 2, safety 2, roundabouts 2, highway 2, vehicle checks 1. RTA does not publish its own split, so these numbers are ours.

Each question names either a rule of `data/rules/uae-dubai.v1.json` or an entry of `src/game/theory/sources.ts`. The screen shows that source under the explanation, with the words "Secondary source" for everything below verified_primary. No question uses an unverified rule. Some questions on general driving skill rest on foreign official guides, such as the UK Highway Code, because we found no Dubai text. These answers describe good practice and not UAE law.

The minimum age is not a question: the law of 2024 sets 17 according to press reports, but [u.ae](https://u.ae/en/information-and-services/transportation/Driving-and-licensing/get-a-driving-licence) lists 18 for cars, updated on 28 October 2026.

The length of an answer gives nothing away: in each language the right answer is the longest option in at most 35 percent of the questions and the shortest in 20 to 45 percent. A test holds these limits.

We left out answers that change with Cabinet Resolution 174 of 2026 on 1 January 2027 and with the end of the 20 km/h radar buffer on 1 March 2027, or we state the date in the question.

Sign drawings follow common UAE designs. They are our own drawings and no copies of the official sign manual, which we did not open.

## Files

- `src/game/theory/engine.ts`: draws a paper from a seed, marks it, scores clips, keeps the time
- `src/game/theory/bank/`: the questions. The first option is the right one, the engine mixes the order
- `src/game/theory/clips.ts`: 14 hazard clips as data
- `src/game/theory/pictures.ts`, `describe.ts`: pictures as data and in words
- `src/ui/signs/`: draws signs, junctions, roads and clips
- `src/ui/screens/Theory.tsx`, `src/ui/css/theory.css`: the screen
- `tests/theory.test.ts`
