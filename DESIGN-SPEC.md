# Dot UI — Design Spec (v8 design-system pass)

One consistent spec synthesized from six design systems, per nohYoom's prompt:
*"Study these design systems and extract the best practices for professional UI.
Use Apple HIG as the base and prioritize usability and accessibility. Pull
spacing, grid, typography and responsive rules from the others into one
consistent spec. Don't mix spacing scales. Apply it to every page and
component, then review everything for inconsistencies."*

**Base: Apple HIG** (clarity, deference, depth; usability + accessibility first).
Everything below is the single source of truth for Dot UI. If a component
disagrees with this file, the component is wrong.

---

## 1. What each system contributed (and what was rejected)

| System | Taken | Rejected / adapted |
|---|---|---|
| **Apple HIG** (base) | Type ramp & floors, 44pt hit targets, 4.5:1 / 3:1 contrast, materials (blur + saturation) for floating chrome only, semantic label colors, spring motion, safe-area thinking, scroll-edge effect instead of solid bars | Native-only components; pt treated as CSS px on web |
| **Microsoft Fluent 2** | 4px base unit, global→alias→component token tiers, radius ramp (2/4/6/8/12/circular), shadow ramp by blur size, "never arbitrary px" | 2/6/10px nudge steps kept **only** as named optical nudges (see §3); Fluent brand blue not adopted |
| **Ant Design** | 24-column thinking for dashboard-like areas (computer panel, Today stats), gutter = 16+8n, max 4 boxes per row, responsive gutter objects | Ant breakpoints (576/768/992/1200/1600) — superseded by M3 classes (§5) to avoid two breakpoint systems |
| **Google Material 3** | Window size classes (compact <600, medium 600–839, expanded 840–1199, large 1200–1599, XL ≥1600), pane logic (1 → 2 → 3 panes), margins 16 compact / 24 medium+, canonical layouts (list-detail, supporting pane, feed) | 48dp touch target (HIG 44 wins as base; 48 used where space is free), M3 color roles (semantic HIG labels win) |
| **Atlassian** | 8px rhythm for layout-level whitespace, spacing ranges by density (compact 0–8, standard 12–24, layout 32–80), hairline separation over heavy shadow, token naming by role | 8px as *base unit* — see §3 resolution |
| **IBM Carbon** | Spacing token discipline (no arbitrary values), layout spacing tier (16/24/32/48/64/96), fixed 16px grid padding, motion durations (70/110/150ms micro), productive easing `cubic-bezier(0.2,0,0.38,0.9)` | 16-col 2x grid & Carbon breakpoints (672/1056/1312/1584) — superseded by M3 classes; square corners (HIG continuous radii win) |

## 2. Conflict resolutions (the point of this spec)

1. **Spacing scale — ONE scale.** Fluent/Carbon/M3 say 4px base; Atlassian/Carbon
   say 8px base. Resolution: **4px is the base unit; 8px is the layout rhythm.**
   Every spacing value is a multiple of 4. Layout-level gaps (sections, panes,
   page margins) use multiples of 8. This is not mixing scales: 8 is 2× the base,
   exactly as Atlassian's own scale contains 4px (`space.050`) and Fluent's
   contains 8/16/24/32. The only sub-4 values allowed are the named optical
   nudges `--nudge-1: 2px` (icon optical alignment, hairline offsets) — never
   for padding/margin rhythm.
2. **Breakpoints — ONE set.** M3 window size classes win (600/840/1200/1600).
   Ant and Carbon breakpoints are not used anywhere.
3. **Grid columns — contextual, one gutter rule.** App shell uses M3 pane logic;
   dashboard-like regions (computer panel internals, Today stats, suggestion
   feed) use Ant 24-column spans. Gutter everywhere: 16px, 24px at large+,
   i.e. Ant's `16+8n` restricted to the spacing scale.
4. **Touch targets.** HIG 44×44px minimum hit region for every interactive
   element (visual glyph may be smaller; hit area may not). Adjacent targets
   ≥8px apart. M3's 48 used for primary actions when layout allows.
5. **Type.** HIG ramp wins over Fluent/Carbon/Atlassian ramps. macOS default
   13pt / minimum 10pt is noted, but Dot is a companion UI read at arm's
   length: body = 15–17px, floor 12px for captions, **nothing below 12px**
   (HIG iOS floor 11pt, rounded up for web). No light/thin weights <20px.
6. **Radius.** Fluent ramp, HIG continuous corners: 4 controls, 8 cards,
   20 panels, 28 hero surfaces/sheets, 24 chat bubbles, circular pills/avatars. Nested radius
   = parent radius − padding (concentric).
7. **Elevation.** Materials first (HIG): floating chrome = blur+saturate(180%),
   content itself never glass. Shadows from Fluent ramp (2/4/8/16/28) only
   where material doesn't apply. Hairlines (Atlassian) separate dense lists.
8. **Motion.** Springs for character/panel (HIG); Carbon durations for micro
   (70–150ms), 200–300ms for sheets; productive easing. Everything respects
   `prefers-reduced-motion` (collapse to opacity/none) and
   `prefers-reduced-transparency` (materials → solid).

## 3. Tokens (CSS variables — the only allowed values)

```css
:root {
  /* Spacing — 4px base, 8px layout rhythm. No other values. */
  --space-0: 0;    --space-1: 4px;  --space-2: 8px;   --space-3: 12px;
  --space-4: 16px; --space-5: 20px; --space-6: 24px;  --space-8: 32px;
  --space-10: 40px; --space-12: 48px; --space-16: 64px; --space-20: 80px;
  --nudge-1: 2px; /* optical only: icon alignment, hairline offset */

  /* Type — HIG ramp, web px. Floor 12px. */
  --font-sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, "Segoe UI", sans-serif;
  --font-mono: ui-monospace, "SF Mono", "JetBrains Mono", monospace;
  --text-caption: 12px;  --leading-caption: 16px;   /* Caption 1 */
  --text-footnote: 13px; --leading-footnote: 18px;  /* Footnote */
  --text-subhead: 15px;  --leading-subhead: 20px;   /* Subheadline */
  --text-body: 17px;     --leading-body: 24px;      /* Body */
  --text-callout: 16px;  --leading-callout: 22px;   /* Callout (composer) */
  --text-headline: 17px; --leading-headline: 24px;  /* Headline = body size, semibold */
  --text-title3: 20px;   --leading-title3: 26px;
  --text-title2: 22px;   --leading-title2: 28px;
  --text-title1: 28px;   --leading-title1: 34px;
  --text-large-title: 34px; --leading-large-title: 41px;
  --weight-regular: 400; --weight-medium: 500; --weight-semibold: 600; --weight-bold: 700;

  /* Semantic color (HIG labels) — raw hex only here, never at point of use */
  --label-primary: rgb(245 247 255 / 0.96);
  --label-secondary: rgb(235 238 255 / 0.68);  /* must pass 4.5:1 on its surface */
  --label-tertiary: rgb(235 238 255 / 0.48);   /* large/decorative only, ≥3:1 */
  --label-quaternary: rgb(235 238 255 / 0.32); /* disabled/placeholder only */
  --accent: #6e7bff;        /* indigo; verify 4.5:1 for text use, 3:1 for fills w/ white label */
  --accent-2: #2dd4bf;      /* teal, gradient partner only, never body text */
  --success: #34d399; --warning: #fbbf24; --danger: #f87171;
  --surface-base: #0b0e1a;
  --surface-raised: rgb(255 255 255 / 0.06);
  --surface-overlay: rgb(20 24 40 / 0.72);     /* + material blur */
  --separator: rgb(255 255 255 / 0.10);        /* hairline */
  --focus-ring: #8ea2ff;

  /* Materials (HIG): blur + saturation boost, chrome only */
  --material-thin: saturate(180%) blur(12px);
  --material-regular: saturate(180%) blur(20px);
  --material-thick: saturate(180%) blur(32px);

  /* Radius (Fluent ramp, continuous corners, concentric nesting) */
  --radius-control: 8px; --radius-card: 16px; --radius-panel: 20px; --radius-bubble: 24px;
  --radius-hero: 16px; --radius-pill: 999px;

  /* Elevation (Fluent shadow ramp by blur) */
  --shadow-2: 0 0 2px rgb(0 0 0 / .12), 0 1px 2px rgb(0 0 0 / .14);
  --shadow-4: 0 0 2px rgb(0 0 0 / .12), 0 2px 4px rgb(0 0 0 / .14);
  --shadow-8: 0 0 2px rgb(0 0 0 / .12), 0 4px 8px rgb(0 0 0 / .14);
  --shadow-16: 0 0 2px rgb(0 0 0 / .12), 0 8px 16px rgb(0 0 0 / .14);
  --shadow-28: 0 0 8px rgb(0 0 0 / .20), 0 14px 28px rgb(0 0 0 / .24);

  /* Motion */
  --duration-micro: 110ms; --duration-fast: 150ms;
  --duration-sheet: 280ms; --duration-panel: 320ms;
  --ease-productive: cubic-bezier(0.2, 0, 0.38, 0.9);  /* Carbon */
  --ease-spring: cubic-bezier(0.32, 0.72, 0, 1);        /* HIG-ish spring */

  /* Targets & layout */
  --target-min: 44px;
  --margin-compact: 16px; --margin-regular: 24px;  /* M3 pane margins */
  --gutter: 16px; --gutter-large: 24px;            /* Ant 16+8n on scale */
  --measure-chat: 760px;  /* readable line length cap, all breakpoints */
}
```

## 4. Typography rules

- Sizes only from the ramp above. Hierarchy at small sizes = weight + label
  color, not invented sizes (17 headline vs 17 body).
- Chat body 17/24; composer 16/22; sidebar rows 15/20 primary, 13/18 secondary;
  captions/timestamps 12/16 secondary label; panel micro-labels 12/16 semibold
  uppercase tracking +0.04em — never below 12px (fixes prior 10–11px labels).
- Text scales with browser zoom to 200% without clipping/overlap: no fixed
  heights on text containers, rows grow with content.
- Gradient text (hero name) is display-only ≥28px; body never gradient.

## 5. Grid, breakpoints, panes (M3 classes, Ant spans inside)

| Class | Width | Panes | Sidebar | Computer panel | Margins |
|---|---|---|---|---|---|
| Compact | <600 | 1 | drawer (overlay) | full-screen sheet | 16 |
| Medium | 600–839 | 1 (+overlay) | drawer | overlay sheet | 24 |
| Expanded | 840–1199 | 2 | rail/drawer | supporting pane, toggle | 24 |
| Large | 1200–1599 | 2–3 | permanent 280px | supporting pane 360px | 24 |
| XL | ≥1600 | 3 | permanent 300px | supporting pane 400px | 24, content capped |

- Chat measure capped at 760px at every size; extra width becomes whitespace,
  never longer lines (M3 "cap body width").
- Dashboard regions (Today stats, container chips, suggestion cards): Ant
  24-col spans, ≤4 boxes/row, gutter 16 (24 at large+).
- Sidebar widths on spacing scale: 280 / 300. Panel 360 / 400. No other widths.

## 6. Component rules (apply to every component)

- **Hit targets:** ≥44×44 hit region, ≥8 gap between targets, press state on
  every button, `:focus-visible` ring 2px `--focus-ring` offset 2px, icon-only
  buttons have `aria-label`. Sheets/menus: Esc closes, focus trapped, focus
  returns to opener.
- **Top overlay (no nav bar):** floating transparent chrome, height = target
  44 + space-3×2 = 68; controls 44 tall, space-2 gaps, margin-regular sides.
  Progressive blur extends to top edge behind Dot (scroll-edge effect, HIG).
- **Hero:** character top-center, no background box, ≥space-8 headroom so jump
  never clips; name title1, status footnote secondary. Click → profile sheet.
- **Chat stream:** space-4 between messages, space-2 within group; spacers top
  (hero zone + space-16) and bottom (space-20 + composer) so content clears
  blur zones; blur layers behind composer, composer crisp above (z-order:
  stream < blur < composer < top overlay < sheet < menu).
- **Composer:** compact single-row, min-height 52 (44 target + space-1×2),
  padding space-1 space-2, radius-hero, material-regular; mic/send 44 targets;
  no status pills inside composer (model selector lives in top overlay).
- **Sidebar:** section labels caption semibold tertiary; rows min-height 44,
  padding space-2 space-3, radius-card, active = surface-raised; hairline
  separators between sections, space-6 section gaps.
- **Cards (suggestions, tool calls, containers):** padding space-4, radius-card,
  shadow-4 or hairline (not both heavy), title subhead semibold, meta caption.
- **Computer panel:** radius-panel, material-thick, header 44 target row;
  Finder/browser mock uses caption/footnote only, real names, no skeleton lines;
  container chips: name footnote semibold, stats caption mono, one bar.
- **Profile sheet:** radius-panel top corners, tabs 44 targets, Today timeline
  rows space-3 gaps, Memories categorized list, Customize controls 44 targets,
  swatches 32 visual / 44 hit.
- **Menus (model dropdown):** radius-panel, material-thick, shadow-16, items
  min-height 44, padding space-2 space-3, checkmark for current, Esc/outside
  close.
- **Settings:** label footnote secondary, field min-height 44, radius-control,
  space-4 between fields; token field password-type, never echoed.
- **Status/dots:** color + text label, never color alone (a11y); success/
  warning/danger tokens only.
- **Contrast:** body/secondary text ≥4.5:1 on its actual surface (check over
  gradient + blur, worst case); large text & control boundaries ≥3:1;
  tertiary/quaternary never carry essential info.

## 7. Review checklist (run after refactor)

1. Grep CSS for px values not in token scale (allow 1px hairlines, 2px nudge,
   blur radii, character geometry) — zero arbitrary spacing/type/radius.
2. Every interactive element ≥44 hit, focus-visible, aria-label if icon-only.
3. No text <12px; no light weights <20px; contrast spot-checks pass.
4. Breakpoints only 600/840/1200/1600; panes behave per §5 table.
5. Blur behind hero + behind composer; composer/hero crisp; scroll spacers clear.
6. Reduced-motion + reduced-transparency fallbacks present.
7. Screenshot review: main demo, profile sheet, model dropdown, narrow window.

## Sources

- Apple HIG — Typography: https://developer.apple.com/design/human-interface-guidelines/typography
- Apple HIG — Accessibility: https://developer.apple.com/design/human-interface-guidelines/accessibility
- Apple HIG — Buttons (44×44 hit region): https://developer.apple.com/design/human-interface-guidelines/buttons
- Fluent 2 — Layout / global spacing ramp (4px base): https://fluent2.microsoft.design/layout
- Ant Design — Grid (24 sections, gutter 16+8n): https://4x.ant.design/components/grid/
- Material 3 — breakpoints/window size classes (600/840/1200/1600), pane margins 16/24: https://m3.material.io/foundations/layout/breakpoints (via search summaries)
- Atlassian — Spacing (8px base, space tokens 2–80px): https://atlassian.design/foundations/spacing
- IBM Carbon — spacing tokens 2–48 component / 16–96 layout, 2x grid, motion: carbondesignsystem.com (via search summaries)

## v8 applied (2026-12-27)
Refactored and installed on the Mac (http://127.0.0.1:5173/, HTTP 200,
bundle hashes match VM build). Tokens live in `src/styles.css :root`;
components consume tokens only. Review: breakpoints only 600/840/1200/1600
classes (599/839/1199 max-width forms), no text below 12px, contrast on base
primary 16.6:1 / secondary 8.8:1 / tertiary 5.5:1, 44px hit targets,
focus-visible ring, Esc closes profile/menu/settings/sidebar,
reduced-motion + reduced-transparency fallbacks. libraries.dev/bots
(bot-avatars, MIT) deepened: roster body shapes per conversation with seed
offsets, whirl while working, Body shape picker in Customize.

### v11 motion notes (2026-12-27)
- Send = shared-element morph (composer pill → user bubble), 580ms
  ease-out with slight overshoot; wave is secondary.
- Assistant bubble growth = height spring (stiffness 150, damping 24),
  retargeted as words stream; entrance 460ms spring, origin bottom-left.
- Top navigation = floating material pills (HIG floating chrome:
  material-regular + shadow-16 + hairline), detached from edges.
- Progressive blur onset: short zones + ease-out curve so scroll-edge
  blur reaches full strength quickly; still behind hero/composer.
- Voice transcription words use the same blur-rise reveal as streamed
  reply words, inside the composer.
