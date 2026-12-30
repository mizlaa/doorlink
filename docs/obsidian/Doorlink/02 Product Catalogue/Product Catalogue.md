---
project: Doorlink
tags: [doorlink, catalogue]
updated: 2026-12-30
---

# Product catalogue

Back to [[Doorlink]]. Every option is listed in [[Products and options]].

## What can be designed

| Product | Width (mm) | Height (mm) | Has a motor choice |
| --- | --- | --- | --- |
| Sectional door | 1800 to 6000 | 1800 to 3000 | Yes |
| Roller door | 1800 to 6000 | 1800 to 3000 | Yes |
| Tilt door | 1800 to 6000 | 1800 to 3000 | Yes |
| Sliding gate | 2000 to 12000 | 900 to 2400 | Yes |
| Swing gate, single or double | 1000 to 8000 | 900 to 2400 | Yes |
| Pedestrian gate | 800 to 1500 | 900 to 2400 | Yes |
| Fence | 1000 to 30000 | 600 to 2400 | No |
| Window shutter | 400 to 4000 | 400 to 3000 | Yes |
| Shop shutter | 1000 to 10000 | 1500 to 6000 | Motorised or by hand |

These are the sizes the designer can draw. They are not a manufacturer's limits. For anything outside them the app suggests a measure.

## Motors

- Gate and shutter motors are matched on the weight and size ratings published by their makers. Brands loaded so far include Benincà, BFT, FAAC, Merlin, Grifco, Nice, DEA, Somfy, Simu, CWP and Maximus.
- A weight is an estimate from size and material. The installer confirms it.
- Real garage door openers are not in the catalogue with ratings yet, so the designer says the installer will suggest one. See [[Development Roadmap]].

## Checks before a design can go ahead

- A sliding gate needs clear space as long as itself to run back.
- A swing gate leaf needs room to turn.
- A full-glass door can't also have separate windows.

Everything else, such as headroom, side room, slope and power, is listed as a question for the installer. The app never makes up a clearance. The code is in [src/lib/configurator/checks.ts](https://github.com/mizlaa/doorlink/blob/main/src/lib/configurator/checks.ts).
