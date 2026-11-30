# PRD: Live sand panel on the start screens

Written Nov 30, 2026. This is a small change on top of the main handoff (`../PRD.md`, `../DESIGN.md`). If anything here conflicts with those files on this panel, this file wins.

## What and why

The start screens are Create account, Sign in and Check your email. Each one has a brand panel on the left. Today that panel is drawn as a still image.

This change makes the panel the same live sand as the landing page: black, with grains of sand on a vibrating plate that settle into resonance patterns. Someone who arrives from the landing should feel they are still in the same place. The motion stops at the setup screens, which are quiet work screens.

## Screens in scope

| Route | Figma (Current flow) | Reference PNG |
|---|---|---|
| Create account | `1 Create account` (102:3848) | `01-create-account.png` |
| Sign in | `1b Sign in` (128:2339) | `01b-sign-in.png` |
| Check your email | `2 Check your email` (102:3893) | `02-check-your-email.png` |

The Figma file key is `6W8LdZaMCEits8KEq1scce`. On page "4.0 Screens", the same screens are A2, A3 and A4, and the Brand panel layer on each carries an annotation with these rules. In Figma, the panel is the component "Ownership sand / ambient loop" (variants Rest, Pulse and Settle), which stands in as a still of the motion.

The form side of these screens does not change.

## Layout

- The page is split in two: the brand panel is 640 px wide on the left, and the form side fills the rest. At 1440 px wide, the form side is 800 px.
- The panel fill is `#080808` (`palette/black`). It is black in light mode and in dark mode.
- The canvas covers the panel edge to edge and is clipped to it. It never spills onto the form side.
- One line of copy is pinned to the bottom left, 64 px from the left edge, with its top 832 px down a 960 px panel (64 px of space below): "You own your data. We work for you, not the insurer." It is TWK Lausanne 400, 26/32, colour `#F2F2EE`, at most 440 px wide.
- Quiet zone: the sand must not cross the copy and make it hard to read. Fade the grains out behind the line. For example, apply a vertical mask so grain alpha goes to about 25% across the bottom 200 px. The copy must keep at least 4.5:1 contrast over any frame.
- There is no logo, button or other text in the panel. The logo stays at the top of the form side.
- Below 900 px wide, hide the panel completely. The form fills the screen on the canvas colour. Do not run the animation while the panel is hidden.

## Motion

Reuse the landing's sand engine. Do not write a new one. The source is the `Field` class in the prototype. A verbatim copy is in `sand-field-reference.js` beside this file, and the live prototype is https://claude.ai/artifact/HWc92X7FP6wAYGsuyj822r (route `#landing`).

How it works, in short:
- Particles sit on a virtual plate.
- Each frame, every grain is pushed along the gradient of the plate's displacement squared. Grains therefore drift to the still nodal lines.
- Grains get jitter in proportion to how much the plate moves under them.
- The drive is a steady hum with a soft beat on top: `beat = max(0, sin(T*PI*1.25))^6`, `drive = 0.32 + 0.5*beat + 1.3*boost`.
- Every 6.5 s the plate moves to the next mode in the list. The two modes cross-fade over 1.4 s, and the drive gets a short boost so the sand travels between patterns.
- Grains are drawn as 1.4 px squares, or 1.2 px when the panel is under 860 px. They come in three tones:
  - silver `#A7ACAF` at 55%
  - Mist `#D8E8EC` at 75%, inside a slow band of light that drifts over the panel
  - paper `#F2F2EE` at 95%, for fast-moving grains

What to change for the panel:

1. **Make the field mount in a container, not on the whole page.** The landing field is a fixed, full-viewport canvas prepended to `body`, sized to `innerWidth` × `innerHeight`. Refactor it so it takes a host element, sizes itself to that element with a `ResizeObserver`, and works out pointer positions relative to the host. The landing keeps working by passing the page as its host.
2. **Use the circular plate.** On the landing, the circular plate plays behind "You own your data". The panel shows the same line, so use the same modes: `[{c:1,n:4,k:15},{c:1,n:6,k:19},{c:1,n:2,k:23}]` (the landing's `MODES.s5`). It is centred on the panel and cycles every 6.5 s.
3. **Set the grain count for the panel area.** The landing uses `min(18000, w*h/80)`. For a 640 × 960 panel, that is about 7,700 grains, which is right. Keep the same density rule.
4. **Do not play the opening shimmer.** The panel starts already formed on the first mode. To do this, call the engine's `settle()` pass once before the first paint, then start the loop. Someone arriving from the landing has already seen the intro.
5. **No pointer play.** The landing scatters grains near the cursor. Turn that off in the panel, because the panel sits beside a form and should not compete with it.
6. **Keep the sand going between screens.** Create account, Sign in and Check your email share one panel instance. Moving between them must not remount or reset the sand: keep the field in the shared layout around these three routes. Each route can call `go()` with a different mode, so the sand travels to a new pattern as the screen changes:
   - Create account: `n:4`
   - Sign in: `n:6`
   - Check your email: `n:2`

## Accessibility and performance

- The canvas is decorative: `aria-hidden="true"`, with no focusable elements.
- With `prefers-reduced-motion: reduce`, run `settle()` once, draw one still frame, and never start the loop. Do the same if motion is turned off in the app.
- Pause the loop when the tab is hidden (`visibilitychange`) or when the panel is hidden below 900 px.
- Cap the device pixel ratio at 2, as the landing does.
- The loop must hold 60 fps on a 2020 MacBook Air in Chrome, and must not delay typing in the form. If it does, lower the density on that device.

## Acceptance checks

1. At 1440 × 900, all three screens show the black panel with moving sand that forms rings and spokes (the circular plate). The Figma still shows straight lines because it is a placeholder image; build the circular plate.
2. Going Create account → Sign in → Create account never blanks or resets the sand. It travels to the new pattern instead.
3. The ownership line reads clearly on every frame, and the sand is faint behind it.
4. At 899 px wide, the panel is gone, the form is centred, and no canvas is running. Check this in the performance panel.
5. With reduced motion on, the panel shows a still formed pattern and nothing animates.
6. Typing in the email field has no noticeable delay while the sand runs.
7. The landing page still works exactly as before after the field refactor.

## Out of scope

- Any change to form copy, validation or the magic link flow.
- The setup screens (3 to 9). They keep their plain top bar.
- Sound. The plate metaphor is visual only.
