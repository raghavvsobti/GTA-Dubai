# Design system

The interface looks like the roads of Dubai in the evening: asphalt, white lane paint, green and blue sign boards, one yellow lamp. The city fills the screen. Words stand on it in large letters, and boxes are rare. The code is in `src/ui/css/`.

Order of the files: `type` (letters and sizes), `base` (colours and small parts), `screens`, `hud`, `drive` (drive screen on a computer), `front`, `play`, `tiles`, `game` (menu, frames, licence, pause, results, motion, phone sizes). Later files win.

## Colour

| Token | Value | Use |
|---|---|---|
| `--tar` | #15161a | Asphalt: the ground of every screen, `--tar-2` and `--tar-3` one and two steps up |
| `--paint` | #f8f5ed | Lane paint: text, borders, the chosen part of a switch |
| `--amber` | #ffc629 | The one thing to press next, the mark at the chosen word, the route |
| `--board` | #0a6b3a | Green gantry sign: the way ahead, districts |
| `--plate` | #10489c | Blue street plate: the name of the road |
| `--stop` | #c4311f | Critical mistakes, too fast, delete. `--stop-ink` for red text |
| `--sand` | #ecd9b0 | Licence card and soft notes |
| `--shade` | 21 22 26 | The dark over the picture, as `rgb(var(--shade) / .6)` |

`--ink` and `--ink-soft` are the text colours, 4.5 to 1 or better on `--tar`. `--night`, `--creek` and `--accent` are old names for the same colours. Amber marks one action per screen. Red never means decoration. No glow, no coloured gradients.

## Type

`--face` is Overpass, drawn after highway signs, with Noto Kufi for Arabic and Khand for Hindi. It carries titles, numbers and signs in weight 700 to 900. Readex Pro and Mukta carry running text. All five are open fonts and ship with the game.

Five sizes: `--t-hero` for the first word of the menu, `--t-title` for the name of the thing on the screen, `--t-head`, `--t-mid` and `--t-small`. The root size grows on large monitors, so use `rem`, also for icons.

## Screens

- `Status` shows the hour, the level and the money in the same corner of every screen, in this order.
- `Words` is a list of big words. The yellow arrow of the lane marks the chosen one. A closed word says why.
- `Frame` is the screen for choosing one thing out of many: picture behind everything, name and facts at the side, one yellow button, a row of small pictures at the bottom. Garage, showroom, homes, going out, places and missions use it.
- `Sheet` is for reading and for settings.
- `Step` chooses one of several values with arrows. `Hints` shows the keys that work now.
- The menu has two levels. Explore Dubai is first, the story second, the garage third. Everything else is in the line under the lane paint. Everything with rules and a score is in one place there, School and missions.
- Progress is a driving licence with street plates and stamps.

## Drive screen

While you drive, the road stays free. The next turn hangs from the top as a gantry sign. The street plate is under the small map, speed and limit are at the other side. No score and no rules in Explore Dubai. `tests/e2e/hud.mjs` checks that nothing covers the car or the road.

## Motion

150 to 350 ms, only position and opacity, always as an answer to a press or a new screen. With less motion on, nothing moves.

## Access

- Keys and gamepad reach every control. The focus starts on the next thing to press and is always visible. `src/ui/focus.ts` moves it, `src/ui/click.ts` gives the sound.
- Text scale from 85 to 140 %, high contrast, a mode for colour blindness, less motion.
- Arabic mirrors the interface. Maps, speed and road signs keep their direction.
- Colour never carries meaning alone. Marks have a number, an icon or a word.
- Every spoken line shows as text. Touch targets are at least 48 px.
- Check new screens at 740 x 360, 412 x 915, 1280 x 720, 1920 x 1080 and 3840 x 2160, in three languages and with 130 % text.
