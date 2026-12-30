---
project: Doorlink
tags: [doorlink, features]
updated: 2026-12-30
---

# Interactive features

Back to [[Doorlink]].

## The designer

Open `/configure`. Six steps: product, size, style, colour, motor, review. Going back loses nothing, and each product keeps its own choices. The review lists everything chosen and what to check on site. It can be printed, saved as a PDF, saved to an account or shared as a link.

## The preview remote

Every product that opens has a handset with Open, Stop and Close.

> [!important] It is a simulation
> It moves the picture and nothing else. It says "Preview only. Not connected to a real motor." Never remove that line.

What it does:

- shows closed, opening, open, stopping, stopped or closing, and how far open
- does one thing at a time: pressing Close while opening stops first, waits, then closes
- can stop part way: a walk-through gap for sliding gates, halfway for shutters
- closes by itself after 5 or 15 seconds, if asked
- has a safety beam: put something in the way and a closing door stops and opens again
- can lose motor power, and then says how it would be moved by hand
- runs quick, or at a speed closer to life
- opens double gates one leaf after the other

How it is built: one drive, [src/lib/motion/drive.ts](https://github.com/mizlaa/doorlink/blob/main/src/lib/motion/drive.ts), holds the position from 0 to 1. The handset sends it commands and the 3D model reads it on every frame, so they can't disagree. Speeds are for show and are not a maker's figures.

## The 3D view

- Quality steps down by itself on slower devices.
- Without 3D support, people see a drawing moved by the same drive.
- 2D shows a flat front view. Gates, fences and shutters carry size lines.
- The picture stops drawing when nothing moves, to save battery.
- Motors, tracks and arms are generic drawings, not any maker's measurements.
- On screen, black looks a little lighter than the real paint and white a little darker.

## Other tools

| Page | What it does |
| --- | --- |
| `/rules` | Rules by state and product. See [[Legislation and Compliance]] |
| `/quote` | Compares prices from local businesses |
| `/measure` | Asks for a site measure |
| `/manuals` | Searches installation and wiring manuals |
| `/tools/spring-calculator` | Torsion spring sums for trades |
| `/find/unknown` | Two questions to work out what a customer has |
