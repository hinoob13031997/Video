# NEON FLOW — Design system

## Visual direction: Precision Atlas

NEON FLOW is an operational map of legal-work pathways, not a generic SaaS dashboard or a neon flowchart. Its visual language combines the clarity of Swiss wayfinding, the structure of a legal case index, and the calm precision of an archival catalogue.

The map must feel distinctive, legible at a glance, and suitable for long daily sessions.

## Principles

- Neutral surfaces carry 90% or more of the interface. Color is reserved for the three legal pathways, semantic stage states, and active navigation.
- Three persistent branch zones distinguish: **Судебный акт** (slate blue), **Без судебного акта** (deep teal), and **Нотариальная надпись** (copper).
- Branch zones are subtle SVG surfaces behind the route lines; they never obscure nodes or change calculation membership.
- Cards use a complete border, a quiet tinted surface, a single elevation recipe, and a consistent radius. No left-side color stripe.
- Main routes are solid and clear; additional links are dashed teal; return links are dashed copper; selected inbound/outbound links use green and amber.
- Focus never erases context. Unrelated cards remain readable at 56% opacity or higher; connected neighbors stay fully legible.
- The canvas has no dotted grid, repeating pattern, glass blur, or decorative neon glow.

## Tokens

### Dark

| Token | Value |
|---|---|
| Background | `#0d151c` |
| Surface | `#14202a` |
| Elevated surface | `#1d2b36` |
| Board | `#111a23` |
| Card | `#1a2832` |
| Main text | `#edf3f5` |
| Secondary text | `#b0bdc5` |
| Outline | `#3a4b57` |
| Primary accent | `#81b7ae` |

### Light

| Token | Value |
|---|---|
| Background | `#e8edf1` |
| Surface | `#f6f8fa` |
| Elevated surface | `#edf2f5` |
| Board | `#e7edf1` |
| Card | `#fbfcfd` |
| Main text | `#1b2a34` |
| Secondary text | `#4c616e` |
| Outline | `#c7d3dc` |
| Primary accent | `#286d68` |

### Semantic accents

- Branch A: slate blue.
- Branch B: deep teal.
- Branch C: copper.
- Positive outcome: green.
- Warning / pending review: ochre.
- Refusal / archive / missing data: muted red.
- Neutral processing: slate.

## Type and geometry

- UI font: Inter, then system sans-serif fallbacks.
- Main card title: 25px; fit-to-map title: 34px, with 30px / 27px for medium and long labels.
- Card count: 31px; fit-to-map count: 33px.
- Spacing scale: 4, 8, 12, 16, 24, 32px.
- Card radius: 14px; panel radius: 18px; controls: 10px.
- Existing logical card dimensions remain 300 × 148px. The map geometry and rule engine are not changed by this visual system.

## Interaction and accessibility

- Theme choice persists in the user's local preferences; the browser theme-color follows the active theme.
- Focus ring is visible and uses the active accent.
- Focused paths are stronger, but unrelated blocks remain readable.
- Motion is limited to purposeful state changes; reduced-motion preferences are respected.
- Text and muted labels meet WCAG AA contrast against their card surfaces.
- Branch zones are decorative SVG elements with `aria-hidden`; they do not capture pointer events.

## Explicitly avoid

Beige/cream surfaces, washed-out pastel cards, left-edge color bars, dotted backgrounds, heavy glow, excessive gradients, and icon glyphs in place of vector icons.
