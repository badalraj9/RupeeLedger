# RupeeLedger Design DNA

Stage 3 · Design discussion · Rupee-note workspace

The brief is to give judges a memorable visual moment while helping users understand what changed in their calculation. Original artwork inspired by Indian rupee notes gives the app its character. A financial-terminal layout keeps the controls and results easy to scan.

| Element | Direction |
| --- | --- |
| Color | Warm ivory, charcoal text, and deep plum as the single accent for active results, chart markers, and artwork. |
| Type | One prominent, Indian-grouped rupee amount per view. Use tabular numerals in tables and system sans for labels. |
| Layout | Frame the desktop workspace with engraved linework. Put household inputs in a bordered panel on the left, with the oversized result, explanation, and calculation on the right. Stack them on mobile. Use a compact bottom dock for Tax, Harvest, Debt, and Audit. |
| Interaction | When a scenario changes, update the amount, chart marker, and explanation together. Keep the baseline visible for comparison. |

## Tax demo

The planned demo compares the SRS examples TV-02 and TV-13 at a salary of ₹12,75,000. When the user adds ₹1,25,000 in **long-term listed-equity gains**, show the ₹62,400 result alongside the ₹0 baseline at the same salary. Explain the rebate change and let the user open the calculation in place. The live demo is pending the tax engine and UI wiring. [SRS vectors](../../01-SRS.md#8-mandatory-test-vectors-all-values-in-paise)

## Asset briefs

- **Engraved perimeter.** A complete transparent frame with four ornate corners and connecting edges. Keep the center transparent and the edge pattern suitable for responsive slicing.
- **Engraved mural.** An original panoramic Indian neighborhood with homes, trees, and terraces drawn in fine plum linework on warm ivory. Concentrate detail on the right and leave space on the left for the result. Supply wide desktop and tighter mobile crops.
- **₹ rosette.** An original circular guilloché seal with a bold ₹ in the center. Keep the shape legible at wordmark size and supply it as a transparent PNG.

Render the amounts, chart, and explanations in the application for legibility and accessibility.

## Artwork in the current build

- [Desktop frame](../../../public/art/frame.webp) uses sliced corners and edges. The supplied artwork has an ivory background, which is blended with the surrounding page in CSS.
- The [desktop mural](../../../public/art/mural-desktop.webp) and [mobile mural](../../../public/art/mural-mobile.webp) are optimized exports of the same supplied illustration.
- The [rosette](../../../public/art/rosette.png) sits beside the wordmark with the ₹ glyph rendered by the app.
