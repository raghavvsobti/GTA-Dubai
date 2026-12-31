# Gameplay

## The story

A new player picks the story, Explore Dubai or a first driving lesson. The story opens with the wheel in your hands: your own car on Sheikh Zayed Road, one year later, for 85 seconds. Then it goes back to the airport and the wrong suitcase. You find a flat, get your visa and Emirates ID, and earn the licence: eye test, lectures, theory test, yard test, road test. Your friend Arjun calls and writes, also while you drive. The phone keeps messages, documents, the licence steps and the to-do list.

- Before the licence you drive only with an instructor, in a car with the learner sign. The map, free roam, missions and the showroom stay closed.
- Yard: parallel, garage and 60 degree parking, hill start, emergency brake. The yard is part of the game and not on the real map.
- A failed test costs the story nothing. You take it again.
- After the licence comes a used car with a dent, and all missions open.
- Settings lets you leave the story at any time. You then get the full licence.

Details: [STORY.md](STORY.md), [LICENCE_JOURNEY.md](LICENCE_JOURNEY.md), [THEORY_TEST.md](THEORY_TEST.md), [YARD_TEST.md](YARD_TEST.md).

## Modes

| Mode | What you do |
|---|---|
| Explore Dubai | No score, no rewards. The police chase you for what a patrol car sees, and a fine follows only when they catch you. Setting "Police": on, calm or off. Open from the first start, without a licence. See below |
| Race | 28 closed courses on roads, in the city, on a track and in the desert. See below |
| Free roam | Drive where you like. The game notes new districts and landmarks |
| Navigation | Pick any place in Dubai and follow lane guidance |
| Learn my commute | Repeat your own route. Guidance fades as you learn it |
| Driving school | 11 lessons, one skill each |
| Practice test | 4 scored drives. Not an official RTA test |
| Mission | 12 journeys, one daily, one weekly |
| Parcel shift | Three parcels to three doors inside a wide time window. See below |
| Memory | A known route with no guidance |
| Hazards | 4 drives with planned surprises |
| Parking | 6 bays: straight, angle, reverse, parallel, garage, mall |

### Explore Dubai

Exploring Dubai is the heart of the game. Nobody teaches or warns here: lessons and rules belong to the story and the driving school.

- It is open from the first start: "Play now", then "Explore Dubai". No licence and no part of the story is needed. The story waits on the menu.
- Nothing is counted: no coach, no score, no fines, no black points, no list of mistakes, no result at the end. The speedometer shows the limit as information. Traffic lights work for the traffic.
- Nothing is won: no XP, no money, no achievements, nothing for the skills. So speed and danger bring no reward.
- What stays: the places of the 99 that you pass count as seen, and districts and roads fill your map. A place counts when you pass it within the limit or stop at it, as in every mode.
- You choose the place (any of the 99 places, a district, a road, a point on the map), any car of the game, the hour and the weather. The first drive starts at the Burj Khalifa at dusk in clear weather. The pause menu has "Fast travel" for a new place, car or sky.
- The world stays solid: a wall is a wall, the car takes damage and sounds like it. The reset key puts the car back on the road and repairs it for free. The cars of your garage take no wear.
- The mode "Free roam" with rules and score stays for players with a licence.
- The desert: the chip "Lahbab desert" starts on the sand beside the road along the south side of the field. The car looks north west, against the wind and beside the setting sun, at the steep side of a high dune in shade, a little over 200 m away. The chip sets the Patrol. The sheet says "Dune shapes are estimated." The dunes are a field of 2 by 2 km: long winding crests, most of them 15 to 24 m high, a soft side of 9 degrees to the wind, a steep side of 24 degrees behind. Nothing is won there, not for speed and not for a jump. Every car may drive on the sand and climbs the soft side of the highest dune. The steep side needs four driven wheels. Sand has its own table (`SAND` in `src/core/ground.ts`, estimated values): four driven wheels have grip 0.62 and drag 0.07, two have grip 0.50 and drag 0.11, and 0.04 more at a standstill that is gone at 15 km/h. The sand never takes more than 70 % of what the driven wheels can push, so no car gets stuck for good. Land without a shape in the map counts as sand, in the town too.
- The map ends 7 km east of that start. The car is turned back 150 m before the last piece of the map, with a note.

### Race

Race opens from the home screen, without a licence. The road is closed for it: no traffic, no speed limit, no toll and no advice. On open roads nothing changes, and speed brings no reward there.

- 28 courses in four groups: roads, laps in the city, track and desert. The desert courses need a car that suits sand, with road tyres or soft tyres.
- You choose the length, the car, clear sky, clouds, rain, fog, storm or sandstorm, the time from dawn to night, 1 to 7 rivals and one of four levels.
- Places 1 to 3 bring gold, silver or bronze and a small sum. A course that already gave this medal pays a quarter. The race of the day pays AED 200 more for a podium, once a day.
- The game keeps your best time for each course, length and weather, and shows that drive as a ghost. "Watch it" shows the race again.
- Courses, teams and barriers are our own design and no real events.

### Parcel shift

One shift for now: three parcels from Noor Freight in Business Bay to three doors (`SHIFTS` in `src/game/content.ts`, the pay in `src/game/shift.ts`). It is in the list of missions and needs the licence.

- The car has to stand at a door for a moment. A door you only pass gets no parcel.
- AED 45 for each parcel handed over inside the window. AED 15 more for each leg without a finding of the coach. The best shift pays AED 180.
- Nothing is paid for being early. The window is the route time of a calm driver times 1.6, plus 20 seconds for each door. A parcel after the window pays nothing.
- A leg with speeding, or with any other finding, loses its bonus. A critical mistake ends the shift without pay, as in every mission.
- The goal line counts the parcels and the minutes left. The result card says what the shift paid and what is still missing for the next home up ("AED 180. 1,420 to ..."): first rent, deposit and two months in reserve, or the price of the cheapest home to buy.

### Photo spots

Your own picture of each of the 99 places: "Photo of this place" in the pause menu (`src/game/photos.ts`).

- The car has to stand, one of the 99 places has to be near, and the place has to be within 40 degrees of the middle of the picture. Otherwise a note says to stop, or which way to turn the car. A part of the place has to be in the frame of the camera with no house in front of it, else a note asks for a free view.
- The profile keeps the numbers of the places with a photo. The pictures themselves (640 pixels) stay in the store of the browser on this device.
- A photo gives no XP and no money. It works in Explore mode too.

## Day, night and weather

The game has its own clock. From sunrise to sunset you drive for two hours, the night after it lasts one hour. The clock runs only while you drive. It stands still in menus, in rooms and in a pause, and it is saved with your profile, so you go on at the same hour on every device.

The weather changes by itself. A spell lasts 10 to 35 minutes and turns into the next over one to two minutes. Every day has clouds, and rain comes at the latest every second day. On the first day of a new game clouds come after about five minutes and rain after 20 to 25. Fog comes only at dawn. Weather and time are made up by the game. They are not live data.

- Kinds: clear, light clouds, overcast, light rain, rain, thunderstorm, haze, fog, dust, sandstorm.
- The road gets wet slowly and dries slowly. Grip falls with the water on it, by up to 30 percent.
- Traffic drives slower and keeps more distance in rain, fog and sand.
- Your wipers start and stop with the rain. The key still works.
- The car has a light sensor: low beam goes on when it gets dark or the sight gets bad, and off again after that. Your own switch counts more. In lessons, in the yard and in the tests the sensor is off, there the lights are your job from the start. If you drive without light, the instructor asks for low beam at night and in fog. In rain and dust the game only gives a tip, because our rule source names night and fog.
- The line under the small map shows the hour and the weather.

Settings, Driving: "Weather" changes by itself or stays at one kind. "Day and night" moves on or stays at the hour you pick.

Missions, lessons, tests, the yard and the track keep one sky from start to end, so results stay comparable. Without an hour or weather of their own they get the fair sky of the day, the same for every player.

## Instructor

The instructor speaks before a mistake where it sees one coming: a wrong lane, a limit drop, a red light, a Salik gate, a siren. After a mistake it says one sentence. One message at a time, with pauses. You pick full coaching, mistakes only, or none.

## Score

Eleven skills: lane, speed, indicators, route, following distance, mirrors, signals, braking, steering, hazards, parking. A skill you had no chance to show stays blank.

- Points in the score teach. They are not legal fines. A legal penalty shows apart from the score, with its source and check status.
- A critical mistake caps the result at 45 and fails the drive.
- Two major mistakes cap it at 82.
- A finding that depends on an estimated limit counts half and says so.

## Review

The results screen shows the route with each mistake on it, why it matters, how to fix it and the lesson that trains it.

"Watch the whole drive" opens the replay from the start. "Watch replay" on a mistake opens it six seconds before that mistake. The bar shows the whole drive with a numbered mark for each mistake. Press a mark to jump there. Marks that stand close together share one button, and each press goes to the next one. You turn the camera with one finger or the mouse.

| Key | Replay |
|---|---|
| Space or K | Play and pause. Space presses the button in focus, if there is one |
| Left, Right | Five seconds back or forward |
| Home, End | Start or end of the drive |
| N, P | Next or previous mistake |
| 1, 2, 4 | Speed |
| C | Next view: side, back, front, above |
| Escape | Back to the results |

Time runs from left to right in Arabic too, as in other players. The replay shows only your car, because the game does not record the traffic. It keeps the last hour of a drive.

## Languages

English, Arabic and Hindi cover the whole game: menus, missions, lessons, hazards, rules, advice, achievements, cars and homes. Arabic place names follow the road signs. Hindi keeps place names in Latin letters, because that is what a driver reads on the sign. A line without a translation shows in English. A native speaker still has to read both translations.

## Life

Without the story you start with a small flat in Karama and one car. Drives pay money. You buy and repaint cars, repair damage, and buy homes. Each home moves your start point and garage, and pays rent when you own more than one. There is no real money in the game.

## Progress

Levels, 14 achievements, a daily streak, mastery per district and per road.

## Controls

| Input | Steering and pedals | Other |
|---|---|---|
| Keyboard | Arrows or WASD, Space for the handbrake | All keys change in the settings |
| Gamepad and wheel | Stick or wheel, triggers or pedals | Buttons for signals, camera and mirrors |
| Touch | Wheel, buttons or tilt | Sides swap, size changes |

Mirrors, indicators, belt, lights, wipers, horn and gear selector work, and the monitor reads them.

## Gangster mode: taking a car and fighting

All of this exists only in Gangster mode. The buttons are the ones you know.

**Taking a car.** Press the door button beside a car. The hand goes to the handle, the door swings open, and what follows depends on the driver: he is pulled out by collar and arm and falls, he gives up and climbs out with his hands up, or he lands one blow first. If you are too slow, he may lock the door and drive off. A parked car is tried first, then the elbow goes through the glass and the alarm starts. Riders of motorbikes are pulled off to the side. You can walk away until you have hold of the driver. Hold the door button to be quicker. Afterwards the driver gets up, shouts, and then runs, phones the police or comes after you.

**Fighting.** Blows follow each other by themselves: jab, cross, hook, then to the body and an uppercut. Very near it is a knee, out of a run a kick.

| You do | What happens |
|---|---|
| Raise the guard at the last moment | You step aside. He is open for a second and your next blow counts more. |
| Guard and punch | A shove. With a car or a wall behind him, a throw against it. |
| Punch somebody who can hardly stand | One last heavy blow. |
| Many blows without a pause | You are out of breath, slower and weaker, until you rest. |

Several opponents take turns: one strikes, the others go round you. There is no blood, and children are never part of it.

## Cheat codes

Press L while you play, type the code and press Enter. On a phone or with a controller, open Pause and then Cheats. The codes work in Explore, free drives and Gangster mode, not in the story. A drive with a cheat brings no records and no rank.

### Your car

| Code | What it does |
|---|---|
| GARAGE | Your car is repaired at once. Dents, fire, glass and tyres. |
| CARWASH | The car is clean and shines. |
| TURBO | Double power. |
| GLUE | Tyres grip like glue. Fast bends work. |
| DRIFTKING | Little grip. Long slides. |
| TANKCAR | Nothing dents your car. |
| HOPHOP | The car jumps when you press the horn. |
| CARPET | The car flies. Gas climbs, brake sinks. |
| SEABREEZE | The car drives over water. |
| RAINBOW | The paint changes colour all the time. |
| GOLDSOUK | Gold paint. |

### Bring something

| Code | What it does |
|---|---|
| CHOPPER | A helicopter comes for you. You fly it. |
| FASTLANE | A supercar. |
| BIGDUNE | A large 4x4 for the sand. |
| TWOWHEELS | A motorbike. |
| PEDALS | A bicycle. |
| YELLOWCAB | A taxi. |
| BIGBUS | A city bus. |
| LONGHAUL | A heavy truck. |
| SHIPOFSAND | A camel to ride. |

### Police

| Code | What it does |
|---|---|
| NOPOLICE | The police forget you at once. All levels are gone. |
| DAYOFF | No police for five minutes. |
| INVISIBLE | The police do not see you for two minutes. |
| SLOWCOPS | Police cars drive at half speed. |
| MORECOPS | One police level more. |
| ALLCOPS | Level 5 at once. |
| HELIHOME | The police helicopter flies home. |

### You

| Code | What it does |
|---|---|
| FRESHKARAK | Full strength at once. |
| NOKHALAS | You do not die. |
| SPRINTER | You run twice as fast. |
| MOONJUMP | You jump very high. |
| DEEPBREATH | You swim and dive without getting tired. |
| BIGHEAD | Everybody has a big head. |

### Gangster mode only

| Code | What it does |
|---|---|
| CASHVAN | AED 10,000 in cash. |
| TOYBOX | Every weapon. |
| ENDLESS | Ammunition never runs out. |
| BOOMFIST | Your punch throws cars. |
| SLOWAIM | Time slows while you aim. |
| FIREWORKS | Your shots end in fireworks. |
| STICKY | Ten sticky bombs. |

### Weather and time

| Code | What it does |
|---|---|
| BLUESKY | Clear sky. |
| RAINYDAY | Rain. |
| SHAMAL | Sandstorm. |
| MORNINGFOG | Fog. |
| THUNDER | Storm with lightning. |
| SNOWDUBAI | Snow in Dubai. |
| HIGHNOON | 12:00. |
| SUNSET | The hour before dark. |
| MIDNIGHT | 00:00. |
| FASTCLOCK | A day lasts five minutes. |
| STOPCLOCK | The time stands still. |

### The city

| Code | What it does |
|---|---|
| EMPTYROADS | No traffic. |
| RUSHHOUR | Heavy traffic. |
| GREENWAVE | All traffic lights are green for you. |
| ONLYTAXIS | Every car is a taxi. |
| DANCEFLOOR | People on the street dance. |
| LOWGRAVITY | Everything falls slowly. |
| SLOWMO | Half speed. |

### Travel and picture

| Code | What it does |
|---|---|
| PINJUMP | You are at the pin on your map. |
| SURPRISE | You are at a random famous place. |
| UNSTUCK | Back on the nearest road. |
| SKYVIEW | View from above. |
| MOVIE | Film camera with black bars. |
| NOTEXT | Hides all signs on the screen. |

### Help

| Code | What it does |
|---|---|
| CHEATSOFF | Every cheat ends. |
