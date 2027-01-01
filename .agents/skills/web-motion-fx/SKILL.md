---
name: web-motion-fx
description: High-performance 60fps mobile & desktop web FX animation choreography using single-layer GPU Canvas particle bursts, SVG stroke slashes, spring transforms, and non-destructive DOM theatre.
---

# Web Motion FX (60fps Mobile-First Choreography)

## Core Rendering Principles
1. **Compositor-Only Transforms**: Animate strictly `transform` (`translate3d`, `scale`, `rotate`) and `opacity`. Never animate layout properties (`top`, `left`, `width`, `height`) inside animation loops.
2. **Single-Layer Canvas for Debris & Slashes**: Instead of spawning dozens of DOM nodes per particle burst (which causes mobile GC spikes and layer explosion), mount **one** fixed full-viewport `<canvas>` (`pointer-events: none; z-index: 65`) on demand, run a zero-allocation flat particle pool, and clear/hide the canvas automatically once all particles settle.
3. **Avoid Layer Explosion**: Apply `will-change: transform` only to actively moving actors (e.g., an animated mascot or actively shaking card), never globally across static cards.
4. **Non-Destructive UI Theatre**: When creating dramatic UI destruction effects (cracking, shaking, eating/shrinking cards), apply reversible CSS classes (`.mina-cracked`, `.mina-eaten`, `.mina-restoring`) without mutating application state or removing interactive nodes from persistence. Always provide a smooth spring restore path + instant page-refresh fallback.
5. **Accessible Reduced Motion & Audio Guard**: Honor `prefers-reduced-motion: reduce` by swapping violent shakes/particles for clean opacity transitions, and guard synthesized Web Audio sound FX behind user preference + gesture unlock.

## FX Patterns
- **Escalating Character Growth**: Drive scale through a CSS custom property (`--beast-scale`) transitioned with a weight-bearing curve (`cubic-bezier(0.22, 1.2, 0.36, 1)` on growth, `cubic-bezier(0.2, 0, 0, 1)` on calming).
- **Claw Slash Impact**: Render 3 tapered diagonal arcs on the FX canvas with a `180ms` fast swipe-in and `320ms` ember fade-out, synced to a `220ms` GPU micro-shake (`translate3d` <= `5px`) and `14–22` mobile-throttled obsidian/violet shards.
- **Taming & Restoration Cascade**: Stagger card restoration classes by `70ms` per card using `opacity` + `transform: scale(0.94) translateY(8px)` -> `scale(1) translateY(0)` so eaten UI components magically reform without layout jank.
