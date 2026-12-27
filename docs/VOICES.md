# Voices

The people of the story, the coach in the car and the tour guide speak with recorded clips. The clips are made ahead of time by two free speech models that run on our own machine. The game ships the clips, not the models. The navigation speaks with clips too. A text without a clip is silent: the player reads it on the screen. The voice of the device reads nothing, unless the player switches it on in the settings.

## What speaks with a clip

| Text | Source | Clips |
|---|---|---|
| Lines of the story and the outings in a scene, a call, a task, a ride, a drive and the yard | `src/game/story/script.ts`, `outings.ts` | one for each line, speaker and language |
| Sentences of the coach for a mistake | `coach` in `src/ui/lang/*.ts` | all 29 |
| Sentences of the yard | `YARD_TEXT` in `src/game/yard.ts` | all without a gap to fill |
| Hints for the roundabout, fog, reverse gear on touch and gamepad | `src/game/text.ts` | 6 |
| "The limit is 80 now" and "The next road has a limit of 80" | `src/game/text.ts` | for each of the 12 limits of the map |
| Lines of the tour guide | `TOURS` in `src/game/sightsText.ts` | all |
| Navigation: every turn "now" and at 12 distances ("In 300 metres, turn right"), the roundabout with exits 1 to 6, lane changes of 1 to 6 lanes, "Your destination is 200 metres ahead", "You have arrived", a new route | `say` in `src/ui/lang/*.ts` | 256 |
| Street names, said after the turn: "Onto Al Wasl Road." | `pipeline/voice/roads.json`, chosen from the map by `roads.mjs` | 380 names, 362 clips in English and Hindi, 281 in Arabic |

Not recorded:

- A street that is not among the 380 names, and a street whose Arabic name on the map is missing or has Latin letters (Arabic only). It is left out in speech and stays on the sign and on the screen.
- The number of an exit ("take exit 41"). The clip says "take the exit on the right".
- The exact distance. The clip says the nearest of the 12 spoken distances.
- The seventh exit of a roundabout or more, a change of more than six lanes.
- The reverse hint for the keyboard, because it names the keys the player chose, and a mistake that has no coach sentence and uses the long text of the rule. They are text on the screen, without a voice.

The voice of the device reads these texts only when the player switches on "Device voice for the rest" in the settings. It is off at first. See "Navigation" below.

The hero has no voice. Chats and the answers to a choice are written messages and have none.

## Models and licences

| Language | Model | Licence of the model and its voices | Runs with | Licence of the runner |
|---|---|---|---|---|
| English, Hindi | Kokoro-82M v1.0, by hexgrad | Apache 2.0 | kokoro-onnx 0.7.0 | MIT |
| Arabic | Supertonic 3, by Supertone Inc. | OpenRAIL-M: free, commercial use allowed, harmful uses forbidden | sherpa-onnx 2.0.4 | Apache 2.0 |

Things to know before the game is sold:

- **Kokoro** is clean. The model card says the training sound was permissive or free of copyright, or made by other speech programs. The Hindi voices `hf_alpha`, `hf_beta`, `hm_omega`, `hm_psi` are part of the same model. It has no Arabic.
- **Supertonic 3** is free and its weights are open, but OpenRAIL-M is not an open source licence in the strict sense: it comes with rules of use. A licence of this family forbids to break the law with the model, to harm or deceive people, to pass computer speech off as a real person, and to harass or defame anyone. A game with its own lines and invented people is none of that. **Not read here: the full text of the licence.** The README inside the model files names the licence ("The accompanying model is released under the OpenRAIL-M License"), the `LICENSE` file beside it is the MIT licence of the code. The text of the model licence is on huggingface.co, which this machine may not reach. So the list of rules above is the usual one of OpenRAIL-M and not a quote. Read the text once before the first sale: `https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE`. Source of the model: `https://huggingface.co/Supertone/supertonic-3`, of the code: `https://github.com/supertone-inc/supertonic`.
- **The switch for Arabic:** in `pipeline/voice/cast.json` change `"langs": ["ar"]` of `supertonic` to `"langs": []` and run `make.py`. The Arabic clips go, the list has no Arabic entry, and the voice of the device reads Arabic, because a language without any clip would have no voice. The tests accept that.
- **espeak-ng** (GPL v3) turns letters into sounds for Kokoro while the clips are made. It is a tool of the build. No part of it is in the game.
- The clips are computer speech. No voice copies a real person.

Checked and **not used**:

| Model | Why not |
|---|---|
| Piper `ar_JO-kareem` (in the sherpa-onnx model list) | Its model card names the dataset `github.com/AliMokhammad/arabicttstrain` with "License: See URL". That repository has no licence file, so nobody may use the recordings. The voice was also tuned from the English voice `lessac`, whose recordings come with a research licence |
| Piper `ar_JO-SA_miro`, `SA_miro_V2`, `SA_dii` | CC BY-NC-SA 4.0: no commercial use |
| Nabra-82M (Arabic model in the form of Kokoro) | The packed files name no licence |
| MMS, XTTS, F5 | No commercial use |

The credits a player can open are in `public/assets/voice/LICENSE.txt` and in the README.

## Cast

`pipeline/voice/cast.json` says who speaks with which voice. A Kokoro voice can be a mix of two voices of the model, which gives more people than the model has voices. Nothing changes the pitch after the model.

| Role | English (Kokoro) | Hindi (Kokoro) | Arabic (Supertonic 3) |
|---|---|---|---|
| Arjun, the friend, a warm young Indian man | `am_puck 60 % + hm_omega 40 %` | `hm_omega` | `M1` |
| Salma, the instructor, calm | `af_heart`, speed 0.96 | `hf_alpha`, speed 0.97 | `F1` |
| coach in the car, the voice of Salma | `af_heart`, speed 0.96 | `hf_alpha`, speed 0.97 | `F1` |
| Leena of HR | `af_bella`, speed 0.94 | `hf_beta` | `F4` |
| clerks at the counters, friendly | `bf_emma` | `hf_alpha 50 % + hf_beta 50 %` | `F2` |
| Ma, the mother, older and soft | `hf_beta 50 % + bf_isabella 50 %`, speed 0.95 | `hf_beta 60 % + bf_isabella 40 %`, speed 0.95 | `F5`, speed 0.96 |
| Yousuf, the examiner, formal | `bm_george`, speed 0.97 | `hm_psi`, speed 0.97 | `M3` |
| agent of the flat | `bm_george 50 % + am_michael 50 %` | `hm_omega 50 % + bm_george 50 %` | `M4`, speed 1.03 |
| taxi driver | `hm_psi 50 % + am_michael 50 %` | `hm_psi 50 % + hm_omega 50 %` | `M4`, speed 0.97 |
| Joel, the flatmate | `am_michael` | `hm_omega 60 % + am_michael 40 %` | `M5` |
| Saif, the desert guide, older and slow | `am_fenrir 50 % + am_onyx 50 %`, speed 0.9 | `hm_psi 60 % + am_onyx 40 %`, speed 0.93 | `M2`, speed 0.95 |
| tour guide of the 99 places | `bm_george 60 % + bm_lewis 40 %`, speed 0.96 | `hm_psi 70 % + bm_george 30 %`, speed 0.96 | `M3`, speed 0.97 |

Names of the voices: in Kokoro `a` is American, `b` British, `h` Hindi, then `f` for a woman and `m` for a man. In Supertonic `F1` to `F5` are women and `M1` to `M5` are men. The pitch of each Supertonic voice was measured here: the women speak at 173 to 209 Hz, the men at 98 to 140 Hz. So an Arabic woman has a woman's voice of the model and no pitch trick. The base speed of Supertonic is 1.08.

Salma and the coach share a voice on purpose: in a lesson she sits beside you, and later her voice stays in your ear.

## Navigation

An instruction is one or two clips, played one after the other: the turn with its distance, then the street.

- The turn is a whole sentence from the engine, not two pieces put together, so the melody of the sentence is in one piece: "In 300 metres, turn right." Each turn exists at 12 distances: 50, 100, 150, 200, 300, 400, 500, 600, 800 m, 1, 1.5 and 2 km (`DISTANCES` in `src/game/voice/nav.ts`). The guidance gives any distance. The voice says the nearest of the 12, the screen shows the exact one.
- The street is a short sentence of its own: "Onto Al Wasl Road." in English, "إلى شارع الوصل." in Arabic, the name alone in Hindi. Both clips are in memory before the first one starts. In Chromium 159 the second started 5 to 12 ms after the first ended, measured once for each language.
- A street without a clip is left out. The voice of the device never speaks between two clips.
- `pipeline/voice/roads.mjs` chooses the names, at most 380, in this order: roads with an E or D number, roads that a turn of a fixed mission leads onto, every other road of those routes, then the main roads within 2.5 km of a place where a mission starts. It reads the map (`public/world/names.json.gz`) and plans the routes with the router of the game. Nothing is typed by hand. Run it again after a new map or new missions, then `make.py`.
- Hindi shows a street name in Latin letters, as the sign has it. The Hindi voice reads it with the sounds of English. Arabic takes the Arabic name of the map. A road that has only a number is said as letter and number: "E three eleven".
- The clips of the next two turns are fetched when a turn comes up. So a street name is loaded only for the route that is driven. The offline pack takes all clips of the chosen language, street names included, because any route can be planned offline.
- "Device voice for the rest" in the settings, off at first: when a sentence has a part without a clip (a street outside the list, the number of an exit), the voice of the device reads the whole sentence with the exact distance, and no clip plays. A sentence that the clips say in full is still spoken by the clips. The same switch lets the device read a line of the story or of the coach that has no clip.
- A language that has no clip at all (see the switch for Arabic under "Models and licences") is read by the voice of the device without the setting, or it would have no voice.

## Text for the engine

`pipeline/voice/prep.py` turns the text on the screen into the text the engine reads. The text on the screen does not change.

- Numbers become words in each language: `8,500` is "eight thousand five hundred", "आठ हज़ार पाँच सौ", "ثمانية آلاف وخمسمئة". A year in English is read as a year.
- `AED 3,000` is "three thousand dirhams". `km/h` and `km` are spoken out.
- `RTA`, `ID`, `SMS`, `UAE`, `HR` and other letters are read one by one. In Hindi they become Devanagari letters.
- Hindi lines keep place names in Latin letters. `HI_WORDS` holds their Devanagari form. A word without an entry is reported as `latin:<word>` when the clips are made.
- English place names and names of people have a spelling that leads the engine to the local sound, in `EN_WORDS`: Deira, Al Quoz, Burj Khalifa, Arjun, Saif.
- `{name}` is left out, because one clip has to fit every player: "{name}! Welcome to Dubai." is spoken as "Welcome to Dubai." The screen still shows the name. A line where no rule fits is reported as `name`. Keep the name at the start or the end of a spoken line.
- Quotes go, a dash becomes a comma, the danda becomes a full stop for Kokoro.
- Street names: "(north)" and other notes in brackets are not spoken, a hyphen between two places is a space, `E311` is "E three eleven" and "إي ثلاثمئة وأحد عشر", `2nd` is "second", `15a Street` is "fifteen A Street", `318 Street` is "three eighteen Street". About 40 Arabic words of street names have an English spelling in `EN_WORDS` (Zayed, Nahyan, Khail, Qudra, Ittihad). Each spelling was checked against the sounds espeak-ng makes of it, not by ear.
- `1.5` kilometres is "one and a half", "كيلومتر ونصف", "डेढ़".

## Size

| Language | Clips | Size | Speech |
|---|---|---|---|
| English | 864 | 12.8 MB | 34.3 min |
| Arabic | 783 | 12.9 MB | 34.5 min |
| Hindi | 864 | 14.6 MB | 39.2 min |
| All | 2,511 | 40.3 MB | 108 min |

Of this, per language: story, coach and tour guide 5.1 to 6.2 MB, navigation 4.2 to 4.8 MB, street names 2.2 to 3.1 MB. The limit is 45 MB, so 4.7 MB are left. A new distance costs about 1 MB, 100 more street names about 2.4 MB (`MOST` in `roads.mjs`).

A player fetches only the clips of the chosen language, and only those of the parts that are played and of the turns that come up: about 25 kB a line of the story, 17 kB a turn, 9 kB a street. The offline pack takes all clips of the chosen language.

## Sound of a clip

Mono, 24 kHz, MP3 at 48 kbit/s. MP3 is the one format that Chrome, Firefox, Safari from 16.4, the Android WebView and Electron all play without a condition. AAC in an M4A file does not play in a Chromium without the paid codecs or in Firefox on a system without them.

Every clip is treated the same way: silence cut at both ends, a pause inside shortened to 0.45 s, loudness set to -18 LUFS (ITU-R BS.1770), 30 ms fade at both ends. A single peak above -1.5 dBFS is turned down for a few milliseconds, the rest of the clip keeps its level. Nothing else is done to the sound: no pitch change, no compressor, no echo.

## Build

```
python -m venv .venv && .venv/bin/pip install -r pipeline/voice/requirements.txt
node pipeline/voice/roads.mjs                        # only after a new map or new missions: chooses the street names
python pipeline/voice/make.py --models <folder>      # makes what is missing
python pipeline/voice/table.py                       # measures every clip, writes pipeline/voice/clips.tsv
python pipeline/voice/hear.py --whisper <folder>     # optional: a machine writes every clip down, writes pipeline/voice/heard.tsv
```

The folder of the models holds:

| File | From |
|---|---|
| `kokoro-v1.0.onnx`, `voices-v1.0.bin` | `github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0` |
| `sherpa-onnx-supertonic-3-tts-int8-2026-05-11/` | `github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models`, unpacked |

For `hear.py` only, in a folder of its own: `small-encoder.int8.onnx`, `small-decoder.int8.onnx`, `small-tokens.txt` of `sherpa-onnx-whisper-small` from `github.com/k2-fsa/sherpa-onnx/releases/tag/asr-models` (Whisper by OpenAI, MIT). It is a tool of the check, nothing of it is in the game.

The models stay out of the repository. Node and ffmpeg must be on the path.

How it works:

1. `export.mjs` loads the TypeScript sources through Vite and writes every text with its speaker and its key. No text is copied by hand.
2. `make.py` prepares the text and gives each clip a name: a hash of the model, the voice, the sound settings and the prepared text. A file with that name is never made twice. A changed line or a changed voice gets a new name, so a browser never plays an old clip.
3. It writes `public/assets/voice/<lang>/<hash>.mp3` and `src/game/voice/manifest.json`, which maps the key of a line to its clip and its length in seconds. A full run removes clips that no line uses.

Useful switches: `--dry` says what would be made, `--langs ar`, `--roles guide`, `--part story` or `--part fixed`, `--src nav,road`, `--limit 50`, `--sample`.

On four cores that other programs share, a clip takes about twice its length with Kokoro and about its length with Supertonic. The engines use two threads.

After a change of the script: run `make.py`, then `npm test`. `tests/voice.test.ts` fails with the list of lines that have no clip.

## In the game

| File | Task |
|---|---|
| `src/game/voice/key.ts` | key of a line: a hash of the speaker and the text on the screen |
| `src/game/voice/player.ts` | `Talk`: plays the clip of a line or the clips of an instruction one after the other, stops them when the line changes, loads the next ones ahead |
| `src/game/voice/nav.ts` | the words of an instruction of the navigation: the turn at a spoken distance, the street, the clips of the turns ahead |
| `src/game/voice/browser.ts` | the browser voice and the choice of the best voice of the device |
| `src/game/voice/manifest.json` | key -> [clip, seconds], loaded as its own file |

- A clip is fetched whole and played from memory. So the service worker never has to answer a request for a part of a file, which Safari asks for with sound.
- A line without a clip, with a clip that does not load, or on a device that refuses to play it, is silent. The text is on the screen. The voice of the device reads it only where the player has switched that on.
- The clips of a part of the story are fetched in the background when the story prepares the part, and again when it starts. Nothing waits for them: a part starts with or without its clips, and a clip that comes late starts when it is there, as long as its line is still on. Up to 64 clips stay in memory, about 1.6 MB.
- A clip and the device voice never speak together: a new line stops both first, and the device voice never reads a sentence of which a clip was heard.
- The switch "Voice guidance" and the volume in the settings count for clips and the device voice alike. The radio turns down while either speaks.
- Phones allow a sound to start by itself only after a touch. The player plays a moment of silence inside the first touch.
- The voice of the device is chosen by name: Natural, Neural, Enhanced, Premium, Google, Siri, in this order, then the default voice of the device. Rate 0.95, pitch 1.
- The offline pack takes the clips of the chosen language, 12.8 to 14.6 MB. The service worker keeps each clip that was played in the cache `dd-voice`. A clip of another language is never fetched.
- `Talk.seconds(who, text, lang)` gives the length of a clip. The story uses it: a line in a ride, in the yard and in the look ahead stays as long as its clip and a breath more, at most 9 s.
- The settings screen names the two models under Data.

## Checks

`table.py` measures the finished MP3 files and flags: pace under 9 or over 22 characters a second, a sample at full scale, a pause over 0.6 s inside a line, a start or an end that is not silent, loudness more than 1.5 LU off, length over 20 s. It writes no words down from the sound.

`hear.py` is a machine ear, not a listener. Whisper small writes every clip down and the script counts the wrong characters against the text. It finds a clip whose words came out wrong. It cannot say whether a voice sounds natural, and it makes its own mistakes with one word, a name or a number. Supertonic gives a different take each time, so `--retake 4` makes a clip above 25 % again and keeps the best take. Kokoro gives the same take each time.

`tests/voice.test.ts` holds: the exporter finds every line, each language has the same number of texts, the manifest covers every spoken line, every file is there and none is left over, no clip is longer than 20 s, all clips stay under 45 MB, every turn has a clip at any distance in three languages, every chosen street has its clips, and the player: a clip plays, a line without one is silent, the turn and the street play one after the other, a street without a clip is left out, the device voice reads only where it is switched on and then the whole sentence, a new line stops the old one, the clips of a part and of the next turns are fetched ahead. `tests/test_voice_prep.py` holds the preparation of the text.

## Limits

**Nobody has listened to a single clip.** The machine that made them has no ears and no speaker. Everything below is a measure or a machine check.

What was checked:

- Every one of the 2,511 clips was measured from the finished MP3 (`pipeline/voice/clips.tsv`): highest peak -0.7 dBFS, loudness -18.1 to -18.7 LUFS, longest pause inside a line 0.45 s, a start and an end under -38 dBFS, longest clip 10.7 s, shortest 0.46 s. 239 clips are flagged as slow and 2 as fast. Nearly all of that is the count and not the voice: "D54" or "28d Street" has few characters on the screen and many when spoken, and "(north)" is on the screen and not spoken. Twelve flags are left without it: "Stop!" in English and Hindi, and ten short Hindi street names such as "Expo Road" in 1.2 s.
- A machine wrote every clip down (`pipeline/voice/heard.tsv`, Whisper small). English: 5.6 % wrong characters on average, 15 of 864 clips above 25 %. Nine of them are street names that the machine spells its own way ("Alconi Road" for Al Khawaneej Road, "Al College Street" for Al Khaleej Street). Whether the name sounds right, nobody knows.
- Arabic: 5.5 %, 11 of 783 above 25 %. Nine are roads with a number, where the machine wrote "دي 55" and the screen has "D55", which is right. About 55 Arabic clips were made again, up to eight takes, and the best take was kept. The street clips are short, 1.3 s on average, and that is where this engine swallows a word most easily: "إلى شارع طرابلس" was 0.6 s long and unclear until its fourth take.
- Arabic "Stop!" is now "قف الآن!" in the yard, on the screen and in the clip. It is 0.53 s long and the machine wrote "فالآن", 17 % wrong. The old "قف!" was not understood in any of five takes. It is still the shortest Arabic sentence, and the first sound may be weak.
- Hindi sentences: 35 % wrong characters on average, 199 of 336 coach and navigation clips above 25 %. As before, that number says little: the machine ear is weak in Hindi, it writes "300" where the text has the word, and on the same twelve lines the other engine got the same score. The sounds that go into the engine are right. Nobody can tell more without listening. Hindi is the language with the least proof.
- Hindi street names are read by the Hindi voice with the sounds of English, and the machine listened for English there: 14 % wrong on average, 70 of 362 above 25 %, against 7 % and 9 of 362 for the English voice on the same names. So these names are less clear than in English, above all the short ones: "E55", "D30", "2b Street", "Marina Mall". A mix of the Hindi voice with an English one was tried on 110 names and brought no gain: the 70 worst names got better (39 to 21 %) and 40 good ones got worse (10 to 14 %), which is what picking the worst and the best does by itself. So the voice stayed the same as the coach.
- One real browser played clips with the real player under the content policy of the game server: Chromium 159, clips of all three languages from memory, a new line cut the old one, stop worked, a line without a clip was silent. Navigation in three languages: the turn played, then the street, 5 to 12 ms after the turn ended, and the device voice was silent. A street without a clip was left out. With the device voice switched on, it read the whole sentence and no clip played. Firefox, Safari and the Android WebView were not run. MP3 was chosen because all of them play it. The game itself was not driven with the new navigation: the hooks in `game.ts` are covered by the type check and the tests of the player and the words, not by a drive.

What is a guess, because nobody heard it:

- Whether a voice fits its person. Above all the mixed voices: Arjun and the taxi driver in English, Ma, Saif, the agent and the tour guide in both Kokoro languages, Joel and the clerks in Hindi.
- The Hindi voices. Kokoro has four of them and its own card rates them lower than its best English voices, because it heard less Hindi. A mix with an English voice in a Hindi line is a second guess on top.
- The Arabic women. Salma and the coach speak with `F1`, Leena with `F4`, the clerks with `F2`, Ma with `F5`. They are true women's voices of the model, measured at 173 to 209 Hz, with no change of pitch. How natural they sound in Arabic, and whether `F5` sounds like an older woman, nobody knows.
- Arabic without vowel marks. The text of the game has few of them, so the engine picks the vowels of a word itself. The machine ear found most words right. A short command of the coach is where a wrong vowel is most likely.
- The Arabic of Supertonic is one kind of Arabic for everybody. Saif does not sound Emirati, Arjun does not sound Indian. In English Arjun has two fifths of a Hindi voice in his mix, which is the only accent in the cast.
- English names with a new spelling for the engine (Sife for Saif, Kooz for Quoz, Dayra for Deira), Hindi place names in Devanagari, and the Arabic numbers in their spoken form.
- The 380 street names. English reads Arabic names by English spelling rules, with about 40 words respelled. How "Al Khawaneej" or "Umm Suqeim" sound, nobody has heard. Numbered streets are said as written: "nineteen Street", "fifteen A Street".
- How the turn and the street sound one after the other. They are two sentences, each with its own melody, and the street follows at once.
- Whether whole sentences sound better than a distance clip and a turn clip put together. The choice rests on how the engines work, not on a comparison by ear.
- The pace. English runs at about 17 characters a second, a quick talking speed. `speed` in `cast.json` slows a person down.

Other limits:

- The licence text of Supertonic 3 was not read, see above.
- Supertonic gives a different take each time. An Arabic clip that is made again sounds a little different, and the best take of today is not kept by a rebuild. Run `hear.py --langs ar --retake 4` after a rebuild.
- A line with `{name}` is spoken without the name.
- The lips of a person do not follow the clip.
- The size of the offline pack on the screen does not count the clips: 12.8 MB in English, 12.9 MB in Arabic, 14.6 MB in Hindi.
- The list of clips is one file for all three languages, 92 kB, 48 kB packed. The clips themselves are fetched in the language of the player only.
