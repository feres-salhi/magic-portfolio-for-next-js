# Design system

## Colour

| Token | Hex | Use |
|---|---|---|
| graphite | `#1a1e25` | Panels, walls in shade |
| midnight | `#101a2e` | Page ground, window light |
| slate | `#3a4557` | Borders, inactive |
| paper | `#dfe4ea` | Text on dark, cool rather than cream |
| signal | `#ff6a2b` | Only things you can open, and the current stop |
| radar | `#8fb9bd` | Status and measurements, never clickable |

Reading pages invert: paper ground, graphite text. Long text on dark is tiring.

## Type

- **Archivo** (variable, width axis 62 to 125): everything in the interface. Titles are semi-condensed and heavy, body is normal width.
- **B612 Mono**: terminal, code and measured values only. It was drawn for Airbus cockpit displays, which suits someone who catches forged aircraft signals.

Scale 14, 16, 19, 24, 34, 52, 80. Body 16 to 19, line length under 72 characters. Sentence case everywhere. No tracked capitals, no eyebrow labels, no middle-dot meta strings, no arrows appended to links.

## Room

Night in Darmstadt. Three light sources, each with a reason: the monitor (cool), the window (blue), a low warm wall wash over the awards. The bench lamp is off until the visitor arrives there. Materials: painted graphite plaster, oiled oak, black powder-coated steel, black leather. Nothing glows without being a screen, a lamp or a key.

## Signature

The evidence marker: folded orange card, black condensed numeral, one per stop. In the interface the same shape marks the current stop in the tour index.

## Motion

- Camera: one spline, critically damped, about 1.2 s to settle. No roll.
- Things move because the visitor did something: the lid opens, a book slides out, the project window grows out of the monitor.
- Reduced motion: cuts and opacity only.
