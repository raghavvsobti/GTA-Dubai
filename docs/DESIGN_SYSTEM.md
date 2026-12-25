# Design system

The interface borrows from Dubai's road signs: a painted field, a thin inset border, two languages on one line. The code is in `src/ui/css/`.

## Colour

| Token | Value | Use |
|---|---|---|
| `--night` | #0b2a33 | HUD plates, text on light panels |
| `--creek` | #0e5a60 | Sign field: direction and titles |
| `--creek-lift` | #147078 | Hover on signs |
| `--haze` | #e7ebe6 | Reading panels |
| `--paint` | #fbfcf8 | Sign text and borders |
| `--amber` | #f5a623 | The one thing to press next, and the route |
| `--stop` | #c93a2c | Critical mistakes and destructive actions |

Amber marks one action per screen. Red never means decoration.

## Type

Readex Pro for Latin and Arabic, Mukta for Hindi. Both are open fonts and ship with the game. Numbers use equal widths.

## Layout

- While you drive, the road stays free: guidance at the top, speed at the bottom, map at the side.
- The menu is a gantry over the real scene.
- Arabic mirrors the interface. Maps, speed and road signs keep their direction.

## Access

- Every control works with a keyboard and shows focus.
- Text scale from 85 to 140 %, high contrast, a mode for colour blindness, less motion.
- Colour never carries meaning alone. Marks have a number, an icon or a word.
- Every spoken line shows as text.
- Touch targets are at least 48 px.
