# PRD: Light and dark mode switch, with a circular reveal

Written Nov 30, 2026. This adds to the main handoff (`../PRD.md`, `../DESIGN.md`). The dark mode colours themselves are already specified: the "Dark" mode of the Intuition UI tokens (`../tokens.css`, `../tokens.json`) and the Figma Screens section "C2. Dark mode, all screens". This document covers how the switch happens.

## What the owner sees

The owner picks Light or Dark. The new theme does not fade in or snap. It grows out of the control they pressed, as a circle that spreads until it fills the screen. A thin band of blue light runs along the circle's edge, broken into a fine dot pattern, like sand catching light. In about half a second the whole app is in the other theme. Switching back plays the same reveal in reverse colours.

The reference recording is arthur's screen capture. Key frames are beside this file:

| File | Moment |
|---|---|
| `ref-01-0_95s.png` | The click. The circle is just starting at the control. |
| `ref-02-1_10s.png` | The circle is about 200 px across, with the glowing dotted edge clearly visible. |
| `ref-03-1_25s.png` | The circle has passed the top of the screen and is accelerating. |
| `ref-04-1_40s.png` | The new theme fills the screen and the edge has left the viewport. |
| `ref-05-dark-to-light-3_6s.png` | The same reveal from dark to light: a light circle with the same blue edge. |

The recording is of another site. Copy its motion only, never its look: the colours, type and layout stay Intuition's.

## Where the control lives

- In the business menu, the one that opens from "Ruben's Store" at the top of the sidebar, above Sign out, add a segmented control labelled "Light" and "Dark".
  - The two segments are equal width. Corners are square, text weight is 400, and labels are in sentence case.
  - The selected segment uses `surface/selected`. There are no icons.
- The first time someone visits, follow the operating system (`prefers-color-scheme`). Once they pick, remember the choice per account and on the device.
- The reveal always starts from the centre of the segment that was pressed. If the theme changes without a click (for example the OS changes it, or the theme is restored on load), switch instantly with no reveal.

## The reveal, step by step

Total time is 500 ms.

1. **0 ms:** the press. Read the pointer position, or for a keyboard press the centre of the segment. That is the circle's centre (cx, cy).
2. **0 ms:** take a snapshot of the current screen. Apply the new theme underneath it, by switching the token mode on `<html>` (`data-theme="dark"` or `"light"`). The page's layout, scroll and focus must not move.
3. **0 to 500 ms:** the new theme is revealed through a circle clip that grows from radius 0 to the distance from (cx, cy) to the farthest corner of the viewport.
   - The easing is ease-in: `cubic-bezier(0.55, 0, 0.75, 0.1)`. The circle grows slowly for the first 150 ms, then speeds up until it leaves the screen.
   - This deliberately breaks the app's usual ease-out curve. The reveal should feel like a wave building, and it should finish off-screen, not settle in view.
4. **The edge, for the whole 500 ms:** a ring about 40 px wide rides just inside the circle's edge.
   - It is focus blue `#146381`, glowing out to Mist `#D8E8EC`, drawn as a fine halftone of square dots. The dots are 2 px at about 4 px spacing, and they shrink toward the inner and outer sides of the ring.
   - The ring fades in over the first 60 ms and is fully visible after that.
   - It stays 40 px wide; it does not scale with the circle.
   - In both directions it is the same blue on the same pattern.
5. **500 ms:** remove the snapshot and the ring. The page is now simply in the new theme.

Nothing else animates during the reveal. Panels do not slide, text does not fade, and charts do not redraw.

## How to build it

- Use the View Transitions API where it is supported:
  - Call `document.startViewTransition(() => setTheme(next))`.
  - Animate `::view-transition-new(root)` with `clip-path: circle(r at cx cy)` from `0px` to the corner distance.
  - Set `::view-transition-old(root)` to `animation: none`, so the old screen stays put under the growing circle.
- Draw the ring as one overlay element above the view transition, with `pointer-events: none`.
  - It can be a `radial-gradient` ring masked by a repeating square dot pattern (`repeating-conic-gradient` or a small tiled SVG).
  - Or it can be a canvas that draws the ring in square dots, reusing the grain drawing from the landing sand field (`../start-sand-panel/sand-field-reference.js`, `draw()`).
  - The ring's radius follows the same easing and duration as the clip.
- Fallback where View Transitions are missing: skip the reveal and switch instantly.
- Apply the theme before first paint on page load to avoid a flash. Use an inline script in `<head>` that reads the saved choice and sets `data-theme`.
- Colour sources that are not tokens must switch too:
  - Lost income area gradient: Deep blue `#214352` at 32% to 4% in light, and Mist `#D8E8EC` at 30% to 4% in dark. The legend swatch is Deep blue at 32% in light and Mist at 40% in dark.
  - The dashed usual sales line is bound to `chart/highlight`, so it switches with the tokens.
  - Canvases and SVGs that read colours in script must re-read them after the switch.
- The landing page and the start screens' sand panel are always black. They have no theme control and ignore the setting.

## Accessibility

- With `prefers-reduced-motion: reduce`, or when motion is off in the app, switch instantly with no circle and no ring.
- The segmented control is a radio group: arrow keys move between Light and Dark, and Enter or Space selects. Announce the change as "Dark mode on" or "Light mode on" in a polite live region.
- Keep focus on the control the whole time, and keep the focus ring visible through the reveal.
- Repeated clicks during a reveal: finish the current reveal instantly, then start the new one from the new press.

## Acceptance checks

1. From the dashboard in light mode, pressing Dark grows a dark circle from the Dark segment. It covers the whole screen in 500 ms, and a dotted blue edge is visible while it grows.
2. Pressing Light plays the same reveal with a light circle.
3. The circle starts slowly, then speeds up, and its edge leaves the screen rather than stopping in view. Compare with the reference frames.
4. Scroll position, open panels, typed form input and focus are unchanged after the switch.
5. Every screen in the C2 dark set matches its Figma frame after the switch, including the lost income chart gradient.
6. Reloading keeps the chosen theme with no flash of the other one.
7. With reduced motion on, the switch is instant.
8. In a browser without View Transitions, the switch is instant and nothing breaks.

## Out of scope

- New dark mode colours. They are already final in the tokens.
- Theme switching on the landing page or the start screens.
- Following the OS automatically after the owner has made a choice.
