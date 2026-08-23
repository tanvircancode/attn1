# Fathom — internal design specification

Benchmark: <https://www.webcros.in/> — used for **craft level and interaction
model only**. Identity, copy, artwork, client names and imagery here are
original. Nothing from the reference is reproduced.

---

## 1. What was measured on the reference

Measured at 1440×900 in a real browser (computed styles, not screenshots).

| Thing | Reference value |
|---|---|
| Page background | `#f4f4f2` |
| Ink | `#222` · muted `rgba(34,34,34,.6)` |
| Accent | `#6d9eff` (blue) · progress rail `#FF6C02` |
| Dark surface | `#0a0a0a` |
| Typeface | Outfit (geometric sans), weights 400/500/600 |
| Hero display | 108px / lh 86.4px (0.80) / ls −4.32px (−0.04em) / w600 |
| Section head | 72px / lh 0.9–1.05 / ls −0.035…−0.06em / w600 |
| Sub-head | 44–56px / w500–600 / ls −0.035em |
| Card title | 24px / lh 1.2 / ls −0.01em / w500 |
| Body | 20px / lh 1.3 / ls −0.01em; small body 15–16px / lh 1.45 |
| Micro label | 12px / w600 / ls −0.05em |
| Gutters (desktop) | 80px left, 76px right, no max-width — full-bleed with fixed gutters |
| Section rhythm | `padding-bottom` 120–150px, `padding-top` 0–140px |
| Work grid | 3 cols ≥1200, 2 cols ≥768, 1 col below; gap 20px |
| Entrance animation | `opacity 0 → 1`, `translateY(20px) → 0` |
| Smooth scroll | Lenis (`html.lenis`), no GSAP |
| Hero media | two stacked `<video>`, `object-cover grayscale`, intro plays once then a loop cross-fades in over 500ms |
| Scroll indicator | fixed right rail: 6px track `#262626`, `scaleY` fill, 14px knob translating down |
| Header | `position: absolute` — scrolls away; only the menu button is `fixed` |

### 1.1 The Services section — measured behaviour

This is the interaction the brief singles out, so it was probed by scripted
scrolling rather than looked at.

```
section        height: 600vh            (5400px at a 900px viewport)
  > div        position: sticky; top: 0; height: 100vh; overflow: hidden
      > div    the dark card — #0a0a0a, border-radius 32px
```

Card geometry vs. scroll progress `p` through the section:

| p | card rect | radius |
|---|---|---|
| 0.00 | inset 80px — `80,80 1280×740` | 32px |
| 0.05 | `51,51 1338×798` | 20.5px |
| 0.08 | `18,18 1403×863` | 7.4px |
| 0.11 | `1,1 1438×898` | 0.4px |
| 0.14 → 0.86 | full-bleed `0,0 1440×900` | 0px |
| 0.95 | `40,40 1360×820` | 16px |
| 1.00 | back to inset 80px | 32px |

So: **the dark card grows out of the page into a full-bleed panel while the
sticky container holds it still, then shrinks back on the way out.** The
expansion is scrubbed continuously against scroll; it is symmetric in reverse.

Row state vs. progress (four rows):

| p | open row |
|---|---|
| 0.00 – 0.15 | none (lead-in) |
| 0.15 – 0.37 | 001 |
| 0.38 – 0.52 | 002 |
| 0.53 – 0.67 | 003 |
| 0.68 – 0.85 | 004 |
| 0.85 – 1.00 | none (lead-out) |

The panel height was **exactly `0` or `124px` at every sample** — never an
intermediate value locked to scroll position. So the open/close is **not** a
scrub: scroll progress selects a discrete active index, and the height +
opacity are *animated* between states. That is why reverse scrolling feels
identical rather than mirrored-and-jittery, and it is what this build
reproduces.

Row anatomy (measured):

- `(001)` — 14px, `white/55`, 44px column, tabular numerals
- media — a 104×56 slot holding **three 56×56 thumbnails fanned at
  `left: 0/24/48`**, `z-index 0/1/2`, `border-radius 12px`,
  `ring 1px white/10`, `box-shadow -6px 0 18px -6px rgba(0,0,0,.5)`
- title — 30px / w500 / ls −0.04em / lh 1.12, white
- panel — `overflow:hidden; contain: layout paint`, height 0 → 124px
- panel content — 2-col grid, indented `184px` to sit under the title;
  description 16px `white/60`; a `Categories` label then pill tags
  (white fill, `#090909` text, 12px w600, `height 30px`, `padding 0 14px`,
  fully rounded), with a dark `6+` overflow pill
- rows separated by `border-top: 1px solid rgba(255,255,255,.1)`

---

## 2. Original identity

**Fathom** — *a product house*. Depth, measurement, getting to the bottom of
the problem. The mark is three stacked sounding lines narrowing to a point.

| Token | Value | Note |
|---|---|---|
| `--paper` | `#F2F1ED` | warm off-white, not the reference's cool grey |
| `--ink` | `#141414` | |
| `--ink-60/40/25` | rgba ramps | body / meta / hairline |
| `--void` | `#0B0B0B` | dark surfaces (services card, footer) |
| `--accent` | `#E8542F` | burnt vermilion — the single signature colour |
| `--lime` | `#D8F34A` | micro-accent, used ≤3 times on the page |
| `--card` | `#FFFFFF` | |

Deliberately **not** the reference's blue-on-cool-grey. The craft is copied;
the identity is not.

Typeface: **Outfit** (SIL Open Font License), self-hosted variable woff2,
latin subset, 32 KB. Chosen because the reference proves a geometric sans with
tight negative tracking carries this layout — and because it is freely
licensed, so the build ships offline with no webfont request.

---

## 3. Type scale (fluid, `clamp()` — no typographic breakpoints)

| Token | Range | lh | ls | weight |
|---|---|---|---|---|
| `--t-display` | 3.25rem → 6.75rem | 0.86 | −0.045em | 600 |
| `--t-h1` | 2.5rem → 4.5rem | 0.95 | −0.045em | 600 |
| `--t-h2` | 2rem → 3.25rem | 1.02 | −0.04em | 600 |
| `--t-h3` | 1.35rem → 1.875rem | 1.12 | −0.035em | 500 |
| `--t-lead` | 1.0625rem → 1.25rem | 1.35 | −0.01em | 400 |
| `--t-body` | 0.9375rem → 1rem | 1.5 | −0.01em | 400 |
| `--t-micro` | 0.75rem | 1.4 | −0.04em | 600 |
| `--t-mono` | 0.6875rem | 1.4 | +0.16em | 600, uppercase |

Two tracking rules, both taken from the reference: display sizes get **negative**
tracking that tightens as they grow; small uppercase labels get **wide positive**
tracking. Nothing in between is tracked at all.

## 4. Grid & rhythm

- Gutter: `clamp(20px, 5.5vw, 80px)`, applied as a page-level `--gutter`.
- No container max-width. Full-bleed with fixed gutters, exactly like the
  reference — it is what makes the page feel like a poster rather than a doc.
- Section rhythm: `--sec: clamp(88px, 11vw, 150px)` bottom padding.
- Everything else on an 8px scale (`--s1`…`--s9`).

## 5. Motion

GSAP + ScrollTrigger for scroll work, Lenis for wheel smoothing, Lenis driving
GSAP's ticker so the page runs one rAF loop.

- **Reveal**: `opacity 0 → 1`, `y 20 → 0`, `duration .8`, `power3.out`,
  stagger `.06`. Matches the reference's measured `translateY(20px)`.
- **Display text**: split into per-visual-line masks, lines rise 100% with
  `.09` stagger.
- **Services card**: `scrub: true` on inset + radius; discrete active index for
  the rows; `.5s power3.out` height/opacity tweens.
- **Marquees**: single `gsap.ticker` lerp on `timeScale`, never a tween per
  frame.
- **Magnetic buttons / cursor**: `quickTo`, pointer-events only.
- `prefers-reduced-motion` disables Lenis, all scrubs and the card pin; the
  services list falls back to all-rows-open static markup.

## 6. Performance invariants

Carried over from hard-won experience on the previous build:

- No `filter: blur()` on large moving boxes — multi-stop radial gradients
  instead.
- No `mix-blend-mode` on scroll-persistent layers.
- Nothing reads layout inside a scroll handler; writes batch into one rAF.
- `transform` / `opacity` only.
- `scrub: true`, never a smoothed number (Lenis already smooths).
- Below-fold imagery is `loading="lazy"`; anything that animates in during a
  pin is eager (a lazy decode mid-pin cost 137ms on the last build).

## 7. Assets

No licensed video or photography was supplied, so every image is generated
procedurally for this project (PIL script, `tools/gen-assets.py`):

- `assets/hero/` — three grayscale ridge layers that drift on `transform`,
  standing in for the reference's grayscale hero video. The markup is shaped so
  a real `<video class="hero__media">` drops in with no CSS change; see README.
- `assets/work/` — six original mock product screens for six fictional
  projects.
- `assets/services/` — twelve 56×56 thumbnails for the fanned stacks.
- `assets/logos/` — six fictional client wordmarks (SVG).
