---
project: Doorlink
tags: [doorlink, design]
updated: 2026-12-30
---

# Design system

Back to [[Doorlink]]. The source is [tailwind.config.ts](https://github.com/mizlaa/doorlink/blob/main/tailwind.config.ts) and `src/components/ui`.

## Colours

| Name in code | Colour | Used for |
| --- | --- | --- |
| `paper` | #F3F6F8 | The page |
| `rail` | #FFFFFF | Cards, fields, menus |
| `line` | #DCE4EC | Card borders |
| `edge` | #8595A8 | Borders of things you type in or press |
| `graphite` | #17324D | Text |
| `graphite-soft` | #5A6A80 | Secondary text |
| `signal` | #1769D2 | Main buttons, links, what is selected |
| `caution` | #96430A | Needs attention |
| `good` | #256A3A | Done, paid, fine |
| `bad` | #A82C23 | Wrong or failed |

The designer has its own dark navy theme with a brighter blue, #1F7CFF.

## Rules

- White cards on the grey page. Never grey on grey.
- One main blue button on a screen. Other actions are outlined or links.
- Anything you press is at least 44 px high.
- Text on a tinted background reaches 4.5:1 contrast.
- Font is IBM Plex Sans. IBM Plex Mono is only for codes and references.
- Fields are 16 px on a phone, so the screen doesn't zoom in.
- People who ask for less motion get less motion.

## Words

- Short, friendly and plain. Sentence case.
- Say what happens next: "Add a price", not "Submit".
- Never show a customer words about keys, databases or builds.

## Status colours

Amber means *you* need to act. Blue means it is booked or moving. Green means done. Grey means waiting for someone else. The words come from one place, [src/lib/labels.ts](https://github.com/mizlaa/doorlink/blob/main/src/lib/labels.ts).

- [ ] Check new screens at 390 px and 1440 px wide before they ship
