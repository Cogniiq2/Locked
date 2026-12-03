# Register — the Locked design system

Locked keeps one count: the consecutive days on which you did everything you said you would.
The interface is a ledger for that count. It is built from one typeface on two axes, paper and ink,
one signal colour, and a single primitive: **the bar**.

## 1. Direction

Three directions were built as rendered screens before any product code (`design/explorations/`).

| | A — Register | B — Chronograph | C — Monolith |
|---|---|---|---|
| Idea | Swiss editorial ledger on paper | Machined dial instrument, graphite and amber | Athletic poster, pigment colour fields |
| Originality | High: no fitness product looks like a ledger | Low: the category default | High |
| Usability | High: one column, one reading order | Medium: the dial is slower to read than a list | Low: breaks on long titles and many standards |
| Scalability | High: rows, hairlines, numerals take any content | Medium: every feature becomes another panel | Low: each screen is a one-off composition |
| Emotional impact | Medium, quiet | Medium | High |
| Recognition without a logo | High: the two-bar insignia | Low | Medium |

**Chosen: A, with two things taken from the others.** From C, monumental scale for the moments that
deserve ceremony (a locked entry, a closed day, standing). From B, timing precision, redrawn as a
linear rule instead of a dial so it stays inside the bar language. B was rejected as a base because
it is the dark dashboard the category already ships.

## 2. The bar

| Mark | Meaning |
|---|---|
| Two hollow bars | Open |
| Upper bar filled | Locked: your word |
| Lower bar part-filled | Awaiting your witness |
| Both filled | Witnessed |
| Lower bar red with a gap | Returned by your witness |
| Vertical bars (tally), fifth as a strike | Standing: Entered 1, Held 7, Set 30, Fixed 90, Locked 365 days |

The same shape is the day rule under the count, the hold-to-lock control, every gauge, the focus
chronograph, the onboarding steps, the navigation indicator and the app mark. Nothing is rounded.

## 3. Colour

| Token | Paper appearance | Ink appearance | Use |
|---|---|---|---|
| `--paper` | `#ECE8DF` | `#121110` | Ground |
| `--paper-2` | `#E1DCD0` | `#1C1A17` | Recess (image wells) |
| `--ink` | `#15140F` | `#E9E5DB` | Text, bars |
| `--mute` | `#68635A` | `#9C968A` | Secondary text, 4.5:1 or better on ground |
| `--signal` | `#B93416` | `#F0623A` | Only for a break: overdue, returned, broken, error, erase |
| `--hair` / `--faint` | ink at 16% / 34% | same | Hairlines / unfilled outlines |

There is no brand accent. Emphasis is made by **inversion**: adding `.invert` swaps paper and ink.
It marks ceremony only: a day that is held, an entry once locked, a session while it runs, the
standing block. In the ink appearance, inversion turns to paper, so a held day always looks different
from an ordinary one.

## 4. Type

Archivo Variable (weight and width axes) and IBM Plex Mono, both self-hosted, no third-party requests.

| Role | Class | Setting |
|---|---|---|
| Numeral | `.num` | width 62, weight 800, tabular, tracking −0.035em, line-height .78 |
| Ceremony word | `.word` | width 62, weight 800, capitals |
| Figure | `.fig` | width 62, weight 700, 34px, unit as `small` |
| Heading | `.h` | 26px, weight 500 |
| Title | `.t` | 17px, weight 500 |
| Body | `.p` | 15px, max 34 characters wide |
| Label | `.x` | width 125, weight 600, 9.5px capitals, tracking .16em |
| Stamp | `.m` | Plex Mono 11px, for times, dates, indices |

Every screen has exactly one numeral or word at monumental size. It is sized from the column width
(`--cw`) so it fills the measure on any device without overlapping its label.

## 5. Layout

- 4px unit, 24px margins, 66px rows, 1px hairlines, 1.5px rules. No cards, no shadows, no radii.
- Phone: one column, the action and the index docked to the lower edge inside the safe area.
- From 1024px: an editorial spread. The focal numeral holds the left column, the register the right;
  the index moves to the head of the page.
- Touch targets are 44px or more.

## 6. Iconography and photography

Nine glyphs, 1.5px square-ended strokes on a 20-unit grid (`Glyph` in `src/ui/parts.tsx`). Icons never
carry status; the insignia does.

Photography is the user's own proof. It is shown in monochrome with crop marks and a mono time stamp,
in the viewfinder as well, so what is framed is what the record shows. Originals are stored unaltered.

## 7. Motion and haptics

| Motion | Spec |
|---|---|
| Bolt (a bar or word closing) | 320 to 760ms, `cubic-bezier(.2,.8,.2,1)`, left to right |
| Hold | Linear fill over 900ms (1400 to begin, 2000 to erase); releases snap back in 200ms |
| Screen entry | 220ms, 6px rise |
| Reduced motion | All durations collapse to 1ms; holds still work |

Haptics use the Vibration API: a tick per quarter of a hold, a double pulse on lock. iOS Safari has no
such API, so the setting says so instead of showing a switch that does nothing.

## 8. Interaction rules

- Anything that closes or destroys is **held**, never tapped. Assistive technology activates directly.
- Destructive actions start as a quiet underlined link that reveals a red hold.
- Errors are one line beside the control, in signal red with a broken-bar glyph, in plain words.
- Closed days cannot be edited. Today's entries can be struck.

## 9. Voice

Declarative, short, no encouragement, no exclamation marks. Vocabulary: standard, lock, entry, witness,
countersign, return, strike, held, broken, record, standing, mark.

## 10. Accessibility

Text contrast is 4.5:1 or better in both appearances. Status is never colour alone: each state has a
distinct shape and an accessible name. Focus is a 1.5px ink outline. Timer, progress and alerts carry
roles. `prefers-color-scheme` and `prefers-reduced-motion` are respected; appearance can be forced.

## 11. Visual QA

`design/qa/shoot.cjs` renders 39 screen states (three phone sizes, desktop, both appearances, empty,
long content, camera denied/live/review); `design/qa/flow.cjs` drives the real flows with pointer holds
and a forced storage failure. Contact sheets from the three passes are in `design/qa/sheets/`.
