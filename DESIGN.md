# NEON FLOW — Atelier Design System

## Direction

**Atelier** is a premium operational interface built with the craft standards of a cinematic digital product. The reference is execution quality — precise composition, lighting, depth, typography, motion and detail — not a copied theme or subject matter.

NEON FLOW remains a practical legal-process map. No decorative space imagery, generic neon effects, ornamental grids, or visual elements that compete with the data.

## Visual principles

1. **Material, not decoration.** Use restrained graphite, mineral and porcelain surfaces with subtle edge lighting, layered depth and carefully controlled shadows.
2. **Quiet hierarchy.** Neutral surfaces dominate. Champagne, jade and copper accents communicate structure and state, never decoration alone.
3. **Map first.** The three legal pathways are separated by generous gutters, clear section labels and a consistent card rhythm. The graph remains the primary visual object.
4. **Cards as instruments.** Every card has one readable title, one clear metric and concise metadata. IDs are secondary and can be revealed. Cards use full perimeters, not generic left-side color bars.
5. **Connections as routes.** Parent links are continuous; additional links are jade dashed; return links are copper dotted; active incoming/outgoing paths are jade and champagne. Rounded corners, clear arrowheads and subtle motion preserve direction.
6. **Motion with purpose.** Light packets appear only on relevant paths and are limited in number. Hover, focus and camera movement are smooth. No constant pulsing or decorative loops.
7. **Context stays visible.** Focus never makes unrelated cards disappear. Selection emphasizes the target and its neighbors without washing out the rest of the map.

## Theme tokens

### Graphite (dark)

| Token | Value |
|---|---|
| Background | `#151613` |
| Surface | `#1d1e1a` |
| Elevated | `#262721` |
| Board | `#11120f` |
| Card | `#252620` |
| Main text | `#f0f0e9` |
| Secondary text | `#b8b9ad` |
| Outline | `#45463d` |
| Accent | `#c4a36c` |

### Mineral (light)

| Token | Value |
|---|---|
| Background | `#e8e9e3` |
| Surface | `#f0f1eb` |
| Elevated | `#e4e6df` |
| Board | `#e3e5de` |
| Card | `#f2f3ed` |
| Main text | `#292b25` |
| Secondary text | `#5e6258` |
| Outline | `#c4c7bc` |
| Accent | `#8b6d43` |

## Semantic palette

- Branch A — quiet slate / mineral.
- Branch B — deep jade.
- Branch C — muted copper.
- Positive outcomes — restrained green.
- Pending or review — champagne / brass.
- Refusal, archive, missing data — terracotta.
- Neutral stages — graphite / pewter.

## Typography and geometry

- Font stack: Inter, Aptos, Segoe UI, system sans-serif; no remote font dependency.
- Main card title: 20px; medium 18.5px; long 17px.
- Fit-to-map title: 29px; medium 27px; long 24px.
- Main metric: 29px; fit-to-map metric: 35px.
- Standard card: 316 × 160px; horizontal step 386px; vertical step 216px.
- Card radius 16px; panel radius 19px; control radius 11px.
- Spacing rhythm: 4, 8, 12, 16, 24, 32px.

## Interaction

- The theme choice is persisted locally; the browser theme-color follows the selected theme.
- Focus and hover use subtle edge lighting, not strong neon glows.
- The minimap, inspector, dialogs, editor and AI panel share the same surface and radius system.
- Motion respects `prefers-reduced-motion`.
- The original rule engine, block membership, imported data, local AI and privacy boundary are not altered by the visual system.

## Non-goals

No space/cosmic imagery, no stock dashboard look, no beige wash, no stark white glare, no dotted board, no left-edge color stripes, no heavy glass blur, no perpetual glow, and no movement that changes rule semantics.
