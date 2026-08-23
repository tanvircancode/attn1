# Fathom — a product house

A static site. No Node, no build step, no bundler, no framework. HTML5 + CSS3 +
vanilla JS, with GSAP/ScrollTrigger and Lenis vendored locally so the whole
thing runs offline.

## Run it

The page loads CSS, JS, fonts and images as separate files, so open it through
a local server rather than double-clicking the HTML.

```bash
cd fathom
python3 -m http.server 8000     # or: npx serve .
```

Then open <http://localhost:8000>.

## What's inside

```
index.html            One page, semantic sections
css/style.css         Design tokens + all styling
js/main.js            Motion layer (Lenis + GSAP + ScrollTrigger)
vendor/               GSAP 3.12.5, ScrollTrigger, ScrollToPlugin, Lenis 1.1.18
assets/fonts/         Outfit variable woff2, latin subset (SIL OFL), 32 KB
assets/hero/          Three parallax layers for the hero
assets/work/          Six mock product screens
assets/services/      Twelve thumbnails for the fanned stacks
assets/logos/         Six client wordmarks (SVG)
assets/people/        Founder card artwork
tools/gen-assets.py   Regenerates every raster asset
DESIGN-SPEC.md        What was measured on the reference, and the system built from it
```

## The services section

The one interaction worth reading the code for (`js/main.js`, section 9).

The section is `600vh` tall with a `position: sticky` child that is exactly one
viewport high, so the panel holds still while 600vh of scroll passes. That
scroll progress does two separate jobs:

| Progress | What happens |
|---|---|
| 0.00 → 0.13 | the dark card grows out of the page — inset 80px → 0, radius 32px → 0 — **scrubbed**, so it tracks the wheel exactly |
| 0.13 → 0.87 | one band per service picks the open row — a **discrete state**, animated with a 0.55s tween |
| 0.87 → 1.00 | the card shrinks back into the page |

The distinction matters. Scrubbing the row heights would make them stutter open
and closed with every wheel tick; treating the open row as a state means
scrolling back up behaves identically to scrolling down, which is what the
whole thing is supposed to feel like.

Clicking a row, or tabbing to it, scrolls to the position that opens it — so
the keyboard path and the scroll path can never disagree about what's open.

## Editing

- **Colour, type scale, spacing** — the `:root` block at the top of
  `css/style.css`. Type sizes are `clamp()` pairs, so there are almost no
  typographic media queries: widen a clamp rather than add a breakpoint.
- **Copy and sections** — plain semantic HTML in `index.html`.
- **Case studies** — duplicate an `<article class="case">` and drop an image in
  `assets/work/`. Keep the `width`/`height` attributes so nothing shifts.
- **Services** — duplicate a `.srow` block. The bands recalculate from the row
  count automatically; nothing in the JS is hard-coded to four.
- **Contact details** — `hello@fathom.studio` and the phone number are
  placeholders in `index.html` (header, menu, footer).
- **The form has no backend.** `initForm()` in `js/main.js` validates and then
  shows a note; point it at your endpoint.

### A real hero video

The hero art is generated (`tools/gen-assets.py`), because no licensed footage
was supplied. The markup is shaped so a real film drops straight in — replace
the three `<img class="hero__layer">` tags with:

```html
<video class="hero__video" muted loop playsinline preload="auto"
       poster="assets/hero/poster.jpg">
  <source src="assets/hero/reel.webm" type="video/webm">
  <source src="assets/hero/reel.mp4" type="video/mp4">
</video>
```

`.hero__video` already carries the same `object-fit: cover` and a
`grayscale(1)` filter, and `initHero()` picks up `.hero__video` for parallax
alongside `.hero__layer`. Nothing else changes.

## Assets are generated, not stocked

Every image ships from `tools/gen-assets.py` — hero layers, mock screens,
service thumbnails, the founder card, the client wordmarks. Nothing is stock
photography, nothing is traced from another site, and the founder card is
deliberately an abstract texture rather than a fabricated photo of a person.
Re-run it any time:

```bash
python3 tools/gen-assets.py      # needs Pillow
```

## What keeps frames cheap

Measured on a continuous full-page scroll: **worst frame 10 ms, zero frames
over 28 ms.** If you extend this, don't undo these:

- **`scrub: true`, never a smoothed number.** Lenis already smooths scroll
  position; a second smoothing pass reads as lag.
- **Nothing reads layout inside a scroll handler.** `scrollHeight` is measured
  once and cached; every scroll write batches into one `requestAnimationFrame`.
- **No tween allocated per frame.** The marquee's speed is lerped by a single
  `gsap.ticker` callback, not a new `gsap.to()` per scroll event.
- **`transform` and `opacity` only.**
- **`overflow-x: clip` on `<body>`, never `hidden`** — `hidden` makes the body
  a scroll container and breaks `position: sticky` and ScrollTrigger.
- **No `limitCallbacks`.** It suppresses `onEnter` when the scroll jumps past a
  trigger in one update (deep link, reload mid-page, hard fling), which leaves
  whole sections stuck at `opacity: 0`.

## Accessibility

- Keyboard navigable throughout, including the scroll-driven services section
  and the menu overlay (focus trap, Escape to close).
- `prefers-reduced-motion: reduce` disables Lenis, the intro curtain, every
  scrub and the sticky services runway. The section becomes a plain list with
  all four panels open; counters jump to their final values.
- If JavaScript never loads, the page renders as a complete, readable document
  — no hidden content, no curtain. The curtain and every `opacity: 0` initial
  state exist only under the `.js-anim` class, which is set before first paint
  and removed if the motion layer doesn't boot within four seconds.
- Body copy meets WCAG AA contrast on both the paper and the dark surfaces.

## Credit

Design and interaction craft benchmarked against
<https://www.webcros.in/> — see `DESIGN-SPEC.md` for what was measured and why.
Identity, copy, artwork and code here are original.
