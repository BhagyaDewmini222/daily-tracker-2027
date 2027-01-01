---
name: spooky-branch-borders
description: Builds gnarled, curly dark-fantasy and Halloween tree branch SVG borders and frames for UI cards, modals, and containers. Use when styling dark-theme web components with organic gothic or witchy branch borders.
---

# Spooky Branch Borders

## Goal
Replace standard single-line CSS borders on dark-themed UI containers with crisp, non-obstructive SVG tree-branch frames inspired by gnarled silhouette branches and subtle crescent accents.

## Visual & Design Specifications
- **Color Palette**:
  - Primary Branch Fill: `#090412` (deep obsidian-black)
  - Branch Rim Glow / Stroke: `#7C3AED` or `#9333EA` (1px–1.5px subtle violet highlight so branches stand out against dark backgrounds)
  - Accent Crescents (Optional Corners): `#C084FC` or `#FBBF24` (subtle glowing violet or gold crescent moons tucked into corner forks)
  - Card Surface Background: `#130724` to `#1E0B36` gradient
- **Branch Geometry**:
  - Use organic cubic Bezier curves (`C` / `S`) with tapered widths and spiral/curled tips (`@`-like geometric curls).
  - Keep branches hugging the outer 12px–24px perimeter of the container.
  - Ensure all inner content (text, buttons, progress bars, illustrations) has at least `24px`–`32px` of inner padding so branches never overlap interactive or readable elements.

## Implementation Instructions
1. **Container Setup**:
   - Set `position: relative;` and `overflow: hidden;` (or `overflow: visible;` if twigs extend outward) on the target card/container.
   - Replace default flat borders with a subtle base border (`1px solid rgba(147, 51, 234, 0.35)`).
2. **Overlay Architecture**:
   - Inject an inline `<svg>` overlay or `::before` / `::after` pseudo-elements positioned at `inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 10;`.
   - Always set `pointer-events: none;` on the border overlay so clicks pass through to underlying buttons and inputs.
3. **Responsive Scaling**:
   - **For variable-aspect-ratio cards**: Use 4 corner SVG brackets (`top-left`, `top-right`, `bottom-left`, `bottom-right` with `transform: scaleX(-1)` / `scaleY(-1)`) paired with repeating edge SVG segments so curled tips never stretch or distort.
   - **For fixed-ratio hero banners**: Use a single full-frame `<svg viewBox="0 0 1200 360" preserveAspectRatio="none">` with thin perimeter vines.

## Constraints & Guardrails
- **Never block interaction**: Always apply `pointer-events: none` and `aria-hidden="true"` to decorative border SVGs.
- **No stretched raster images**: Prefer inline SVGs or crisp SVG data URIs over stretched PNGs so branch curls stay razor-sharp on Retina displays.
- **Accessibility & Contrast**: Keep branch silhouettes dark (`#090412`) with a thin luminous edge (`#8B5CF6`) rather than bright neon fills, ensuring text contrast remains WCAG AA compliant.
