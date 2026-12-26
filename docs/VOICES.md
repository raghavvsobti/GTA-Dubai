# Voices

The people of the story, the coach in the car and the tour guide speak with recorded clips. The clips are made ahead of time by two free speech models that run on our own machine. The game ships the clips, not the models. A line without a clip is silent: the player reads it on the screen. The voice of the device reads one thing only, a turn of the navigation that names a street or a distance.

## What speaks with a clip

| Text | Source | Clips |
|---|---|---|
| Lines of the story and the outings in a scene, a call, a task, a ride, a drive and the yard | `src/game/story/script.ts`, `outings.ts` | one for each line, speaker and language |
| Sentences of the coach for a mistake | `coach` in `src/ui/lang/*.ts` | all 29 |
| Sentences of the yard | `YARD_TEXT` in `src/game/yard.ts` | all without a gap to fill |
| Hints for the roundabout, fog, reverse gear on touch and gamepad | `src/game/text.ts` | 6 |
| "The limit is 80 now" and "The next road has a limit of 80" | `src/game/text.ts` | for each of the 12 limits of the map |
| Lines of the tour guide | `TOURS` in `src/game/sightsText.ts` | all |
| Navigation without a street and a distance: "Turn right now", "Take the second exit at the roundabout now", "Move two lanes to the left when it is safe", "You have arrived" | `say` in `src/ui/lang/*.ts` | 39 |

Not recorded:

- Navigation that names a street or a distance: "In 300 metres, turn right onto Al Wasl Road". The voice of the device reads it, because no closed list of clips can hold every street. This is the only use of the device voice. To turn it off too, pass `false` in the one call `this.voice(speak(e.phrase, ...), ..., true)` in `src/game/game.ts`.
- The reverse hint for the keyboard, because it names the keys the player chose, and a mistake that has no coach sentence and uses the long text of the rule. They are text on the screen, without a voice.

The hero has no voice. Chats and the answers to a choice are written messages and have none.

## Models and licences

| Language | Model | Licence of the model and its voices | Runs with | Licence of the runner |
|---|---|---|---|---|
| English, Hindi | Kokoro-82M v1.0, by hexgrad | Apache 2.0 | kokoro-onnx 0.7.0 | MIT |
| Arabic | Supertonic 3, by Supertone Inc. | OpenRAIL-M: free, commercial use allowed, harmful uses forbidden | sherpa-onnx 2.0.4 | Apache 2.0 |

Things to know before the game is sold:

- **Kokoro** is clean. The model card says the training sound was permissive or free of copyright, or made by other speech programs. The Hindi voices `hf_alpha`, `hf_beta`, `hm_omega`, `hm_psi` are part of the same model. It has no Arabic.
- **Supertonic 3** is free and its weights are open, but OpenRAIL-M is not an open source licence in the strict sense: it comes with rules of use. A licence of this family forbids to break the law with the model, to harm or deceive people, to pass computer speech off as a real person, and to harass or defame anyone. A game with its own lines and invented people is none of that. **Not read here: the full text of the licence.** The README inside the model files names the licence ("The accompanying model is released under the OpenRAIL-M License"), the `LICENSE` file beside it is the MIT licence of the code. The text of the model licence is on huggingface.co, which this machine may not reach. So the list of rules above is the usual one of OpenRAIL-M and not a quote. Read the text once before the first sale: `https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE`. Source of the model: `https://huggingface.co/Supertone/supertonic-3`, of the code: `https://github.com/supertone-inc/supertonic`.
- **The switch for Arabic:** in `pipeline/voice/cast.json` change `"langs": ["ar"]` of `supertonic` to `"langs": []` and run `make.py`. The Arabic clips go, the list has no Arabic entry, and Arabic lines are text on the screen without a voice. The tests accept that.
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

## Text for the engine

`pipeline/voice/prep.py` turns the text on the screen into the text the engine reads. The text on the screen does not change.

- Numbers become words in each language: `8,500` is "eight thousand five hundred", "आठ हज़ार पाँच सौ", "ثمانية آلاف وخمسمئة". A year in English is read as a year.
- `AED 3,000` is "three thousand dirhams". `km/h` and `km` are spoken out.
- `RTA`, `ID`, `SMS`, `UAE`, `HR` and other letters are read one by one. In Hindi they become Devanagari letters.
- Hindi lines keep place names in Latin letters. `HI_WORDS` holds their Devanagari form. A word without an entry is reported as `latin:<word>` when the clips are made.
- English place names and names of people have a spelling that leads the engine to the local sound, in `EN_WORDS`: Deira, Al Quoz, Burj Khalifa, Arjun, Saif.
- `{name}` is left out, because one clip has to fit every player: "{name}! Welcome to Dubai." is spoken as "Welcome to Dubai." The screen still shows the name. A line where no rule fits is reported as `name`. Keep the name at the start or the end of a spoken line.
- Quotes go, a dash becomes a comma, the danda becomes a full stop for Kokoro.

## Size

| Language | Clips | Size | Speech |
|---|---|---|---|
| English | 285 | 5.9 MB | 15.9 min |
| Arabic | 285 | 6.7 MB | 18.2 min |
| Hindi | 285 | 7.1 MB | 19.4 min |
| All | 855 | 19.7 MB | 53.4 min |

A player fetches only the clips of the chosen language, and only those of the parts that are played, about 25 kB a line. The offline pack takes all clips of the chosen language.

## Sound of a clip

Mono, 24 kHz, MP3 at 48 kbit/s. MP3 is the one format that Chrome, Firefox, Safari from 16.4, the Android WebView and Electron all play without a condition. AAC in an M4A file does not play in a Chromium without the paid codecs or in Firefox on a system without them.

Every clip is treated the same way: silence cut at both ends, a pause inside shortened to 0.45 s, loudness set to -18 LUFS (ITU-R BS.1770), 30 ms fade at both ends. A single peak above -1.5 dBFS is turned down for a few milliseconds, the rest of the clip keeps its level. Nothing else is done to the sound: no pitch change, no compressor, no echo.

## Build

```
python -m venv .venv && .venv/bin/pip install -r pipeline/voice/requirements.txt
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

Useful switches: `--dry` says what would be made, `--langs ar`, `--roles guide`, `--part story` or `--part fixed`, `--limit 50`, `--sample`.

On four cores that other programs share, a clip takes about twice its length with Kokoro and about its length with Supertonic. The engines use two threads.

After a change of the script: run `make.py`, then `npm test`. `tests/voice.test.ts` fails with the list of lines that have no clip.

## In the game

| File | Task |
|---|---|
| `src/game/voice/key.ts` | key of a line: a hash of the speaker and the text on the screen |
| `src/game/voice/player.ts` | `Talk`: plays the clip of a line, stops it when the line changes, loads the next one ahead |
| `src/game/voice/browser.ts` | the browser voice and the choice of the best voice of the device |
| `src/game/voice/manifest.json` | key -> [clip, seconds], loaded as its own small file |

- A clip is fetched whole and played from memory. So the service worker never has to answer a request for a part of a file, which Safari asks for with sound.
- A line without a clip, with a clip that does not load, or on a device that refuses to play it, is silent. The text is on the screen. The old voice of the browser never reads a line of the story or a sentence of the coach.
- The clips of a part of the story are fetched in the background when the story prepares the part, and again when it starts. Nothing waits for them: a part starts with or without its clips, and a clip that comes late starts when it is there, as long as its line is still on. Up to 64 clips stay in memory, about 1.6 MB.
- A turn with a street name goes to the voice of the device. If it has a clip (a turn without a street), the clip plays. A clip and the device voice never speak together: a new line stops both first.
- The switch "Voice guidance" and the volume in the settings count for clips and the device voice alike. The radio turns down while either speaks.
- Phones allow a sound to start by itself only after a touch. The player plays a moment of silence inside the first touch.
- The voice of the device is chosen by name: Natural, Neural, Enhanced, Premium, Google, Siri, in this order, then the default voice of the device. Rate 0.95, pitch 1.
- The offline pack takes the clips of the chosen language. The service worker keeps each clip that was played in the cache `dd-voice`. A clip of another language is never fetched.
- `Talk.seconds(who, text, lang)` gives the length of a clip. The story uses it: a line in a ride, in the yard and in the look ahead stays as long as its clip and a breath more, at most 9 s.
- The settings screen names the two models under Data.

## Checks

`table.py` measures the finished MP3 files and flags: pace under 9 or over 22 characters a second, a sample at full scale, a pause over 0.6 s inside a line, a start or an end that is not silent, loudness more than 1.5 LU off, length over 20 s. It writes no words down from the sound.

`hear.py` is a machine ear, not a listener. Whisper small writes every clip down and the script counts the wrong characters against the text. It finds a clip whose words came out wrong. It cannot say whether a voice sounds natural, and it makes its own mistakes with one word, a name or a number. Supertonic gives a different take each time, so `--retake 4` makes a clip above 25 % again and keeps the best take. Kokoro gives the same take each time.

`tests/voice.test.ts` holds: the exporter finds every line, each language has the same number of texts, the manifest covers every spoken line, every file is there and none is left over, no clip is longer than 20 s, all clips stay under 45 MB, and the player: a clip plays, a line without one is silent, the device voice reads only what the caller allows, a new line stops the old one, the clips of a part are fetched ahead. `tests/test_voice_prep.py` holds the preparation of the text.

## Limits

**Nobody has listened to a single clip.** The machine that made them has no ears and no speaker. Everything below is a measure or a machine check.

What was checked:

- Every one of the 855 clips was measured from the finished MP3 (`pipeline/voice/clips.tsv`): highest peak -0.8 dBFS, loudness -18.1 to -18.6 LUFS, longest pause inside a line 0.45 s, a start and an end under -38 dBFS, longest clip 10.7 s. Five clips are flagged as slow. Two are the single word "Stop!". Three are Arabic lines with numbers, which are longer spoken than written.
- A machine wrote every clip down (`pipeline/voice/heard.tsv`, Whisper small). English: 2.3 % wrong characters on average, and nearly all of them are "10,000" against "ten thousand" and spellings such as "Durams". Arabic: 4.6 %. Eleven Arabic clips were made again and the best take was kept. Two stay above 25 %: a line where the machine wrote "40" for the word, and the single word "قف!" (Stop!), which the machine did not get in any of five takes. That clip is 0.2 to 0.5 s long and is the weakest clip of the game.
- Hindi: the machine got 25 % of the characters wrong on average, and 76 of 285 clips are above 25 %, most of them short sentences of the coach. That number says little: on the same twelve lines Kokoro got 19 to 23 % and the other engine, Supertonic, 21 to 22 %, so the machine ear itself is weak in Hindi. It often writes a plain letter where the text has a breathy or a hard one. The sounds that go into the engine do hold them, so this may be the machine ear or the voice. Nobody can tell without listening. Hindi is the language with the least proof.
- One real browser played clips with the real player under the content policy of the game server: Chromium 159, clips of all three languages from memory, a new line cut the old one, stop worked, a turn with a street name went to the device voice and no clip played with it. Firefox, Safari and the Android WebView were not run. MP3 was chosen because all of them play it.

What is a guess, because nobody heard it:

- Whether a voice fits its person. Above all the mixed voices: Arjun and the taxi driver in English, Ma, Saif, the agent and the tour guide in both Kokoro languages, Joel and the clerks in Hindi.
- The Hindi voices. Kokoro has four of them and its own card rates them lower than its best English voices, because it heard less Hindi. A mix with an English voice in a Hindi line is a second guess on top.
- The Arabic women. Salma and the coach speak with `F1`, Leena with `F4`, the clerks with `F2`, Ma with `F5`. They are true women's voices of the model, measured at 173 to 209 Hz, with no change of pitch. How natural they sound in Arabic, and whether `F5` sounds like an older woman, nobody knows.
- Arabic without vowel marks. The text of the game has few of them, so the engine picks the vowels of a word itself. The machine ear found most words right. A short command of the coach is where a wrong vowel is most likely.
- The Arabic of Supertonic is one kind of Arabic for everybody. Saif does not sound Emirati, Arjun does not sound Indian. In English Arjun has two fifths of a Hindi voice in his mix, which is the only accent in the cast.
- English names with a new spelling for the engine (Sife for Saif, Kooz for Quoz, Dayra for Deira), Hindi place names in Devanagari, and the Arabic numbers in their spoken form.
- The pace. English runs at about 17 characters a second, a quick talking speed. `speed` in `cast.json` slows a person down.

Other limits:

- The licence text of Supertonic 3 was not read, see above.
- Supertonic gives a different take each time. An Arabic clip that is made again sounds a little different, and the best take of today is not kept by a rebuild. Run `hear.py --langs ar --retake 4` after a rebuild.
- A line with `{name}` is spoken without the name.
- A turn with a street name or a distance is read by the voice of the device, in its own voice, beside the recorded coach.
- The lips of a person do not follow the clip.
- The size of the offline pack on the screen does not count the clips: 5.9 MB in English, 6.7 MB in Arabic, 7.1 MB in Hindi.
- The list of clips is one file for all three languages, 31 kB, 17 kB packed. The clips themselves are fetched in the language of the player only.
