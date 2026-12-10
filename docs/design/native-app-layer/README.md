# Native-app layer of the reader redesign (work in progress)

Design only. Nothing here changes production code. When the owner approves it, this work joins the redesign package (`../reader-redesign/`) as new frames from F352, a rules section 19 "Native apps" and a build slice S8, delivered to the coder as Update 3.

## Status

| Item | State |
|---|---|
| iPhone Duo side rail, before vs after (`mockups/rail-before-after.png`) | Approved 10 December 2026 with one rail on both screens: ← library, edition, Aa, ⁂ chat, ▶, t |
| Everything else in the brief | Not started; plan agreed 10 December 2026 |

## Owner rulings so far (10 December 2026)

- Layouts are chosen by available space, not by device. This is design only for now.
- Sleep timer: native apps only; not added to the web reader for now.
- Side rail on iPhone Duo: yes, the same rail on the closed and the opened screen, carrying ← library, edition (closed-book icon), Aa, ⁂ chat, ▶ and t. Chat stays in the t menu too. The chapter running head opens contents.

## Sources

- Apple HIG, "Designing for iPhone Duo" (new page, 9 September 2026), and the developer overview "Preparing your app for iPhone Duo", read through Apple's documentation JSON.
- iPhone Duo display sizes come from the App Store screenshot specifications: outer 1398×2034 px, inner 2853×2007 px. At 3× these are 466×678 pt and 951×669 pt. The scale factor and the width and side of the system's rail are assumptions until the app runs on the device or in the simulator.

## Rebuilding a mock-up

```
python3 -I mockups/make-rail.py mockups/ch1.json      # run inside mockups/
node mockups/render.cjs rail-before-after.html rail-before-after.png
```
