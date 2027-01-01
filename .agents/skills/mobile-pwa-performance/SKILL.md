---
name: mobile-pwa-performance
description: Advanced mobile-first PWA performance, INP responsiveness, GPU backdrop-filter throttling, content-visibility containment, and zoomed-out scannable mobile viewport design.
---

# Mobile PWA Performance & Zoomed-Out UX

## Core Principles
1. **Conquer INP (Interaction to Next Paint)**:
   - Avoid full-page DOM wipes during high-frequency drags/clicks; patch targeted nodes or defer secondary work via `requestAnimationFrame`.
   - Use CSS `contain: layout style` and `content-visibility: auto; contain-intrinsic-size: auto 220px` on below-the-fold cards.
2. **Mobile GPU Discipline (`backdrop-filter`)**:
   - Never apply heavy `backdrop-filter: blur(12px+)` onto scrollable cards sitting over animated backgrounds on mobile (`<= 768px`). Use crisp high-opacity dark gradients on cards and restrict lightweight `blur(6px–8px)` to small fixed chrome bars.
3. **Scannable Zoomed-Out Mobile Scale**:
   - Scale root typography cleanly on phones (`13px–13.5px` compact default, with user density selector `compact | cozy | large`), keeping compact 2–3 column KPI grids and `12px–14px` card padding so users see more of their dashboard per screen without cramped scrolling.
   - Preserve `16px` font size on mobile form inputs to prevent iOS Safari focus-zoom.
4. **Native Touch Feel**:
   - Apply `overscroll-behavior-y: none` on `html/body` to avoid PWA rubber-banding, `overscroll-behavior: contain` on scrollable modals/drawers, `touch-action: manipulation` on buttons, and `44px` minimum touch targets on primary controls.
