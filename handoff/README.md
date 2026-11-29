# Intuition handoff package

Everything needed to build the Intuition frontend. Prepared Nov 29, 2026.

## Read in this order

1. `PRD.md`: what the product does, who it is for, scope, requirements per screen, success metrics.
2. `DESIGN.md`: hard rules, tokens, components, every screen with its link map, the lost income chart, glass backdrop, motion and copy rules. This is the build spec.
3. `screens/`: PNG exports of the Figma Current flow, numbered in flow order. Use them as visual reference.
4. `tokens.css` and `tokens.json`: drop-in design tokens.
5. `demo-data.json`: the Ruben's Store demo claim. Every number on every screen derives from it.
6. `prototype/intuition-prototype.html`: the clickable prototype's source. Behaviour and copy reference, not production code.

## When sources disagree

`DESIGN.md` wins, then the PNGs, then the prototype. The PNGs were exported from the final Figma Current flow on Nov 29. Known gaps:
- The prototype's Claim details shows section values inside each card; build the Figma version (title and Edit only).

## Fonts

TWK Lausanne is licensed and not included. Get `TWKLausanne-300` and `TWKLausanne-400` from the project's private font folder. Convert them to woff2 for the app, and keep them out of public repos and CDNs. To run the prototype locally, put the two .otf files in `prototype/fonts/`.

## Live links

- Prototype: https://claude.ai/artifact/HWc92X7FP6wAYGsuyj822r
- Figma design system and Current flow: file key `6W8LdZaMCEits8KEq1scce`, page "4.1 Current flow"
- Figma brand: file key `VjgtSkaJYIo1Tr89koAmXe`
