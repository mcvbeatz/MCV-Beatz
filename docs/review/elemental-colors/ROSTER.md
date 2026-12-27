# Elemental mastery colors

In My Account, open Cosmetics and choose Elemental colors. Pick a discovered fighter, choose a material and preview a swatch. Turn and Run use the battle renderer. Locked swatches show the required mastery level. Equip saves the selected colors for this fighter. Default resets just that fighter's material slots.

[Compare the original and equipped fighters](roster-comparison.png)

## Artwork and palette

The 20 additional fighters have 54 materials and 283 color choices. The existing mastery levels 2, 5 and 10 unlock these items through normal progression. Fire uses its own customization panel. Earth, Mud, Demonic and Sun retain their separate masks and encodings.

Water and Cloud outfits exclude red tones. Clear on Water, Ice, Cloud and Sanctuary uses a cool luminance ramp that keeps the sprite opaque wherever the original was opaque. Dark and Ice include white garb. Apparition has independent fade choices for Garb and Armor, each measured from top to bottom within the active frame. They do not affect the surrounding vapor or the fighter's collision shape.

## Rebuild and review

The checked-in PNGs are ready to use. To recompile, unpack the original `Fusion-Throwdown-20-Remaining-Cosmetic-Masks.zip` into a separate directory. Its SHA-256 is `d28fb1615afa0fce2154195b9143e100e9681f96514c7ccd8449b8218e393e52`. Run the following with Python, NumPy, Pillow and the dependencies for the existing Sun compiler installed.

```sh
python -B scripts/build-elemental-color-masks.py --roster /path/to/directory-containing-manifest
node --test test/roster-materials.test.js
npx playwright test test/browser/roster-materials.spec.js test/browser/elemental-refresh.spec.js --workers=1
```

The compiler checks the source and metadata digests, category order and validation reports. The five supplied Lightning sheets are for retired atlases. Lightning uses its current approved sheet with masks derived directly from that artwork. The existing animation fallbacks are unchanged. Sanctuary has seven sheets, including directional repair poses. Ice and Abyssal use separate masks over their shared victory image.

Each material6 PNG stores one byte per native atlas pixel. Zero leaves the pixel alone. The top two bits select a region by its order in the fighter's catalog. The low six bits specify tint strength. The source image supplies alpha and shading. Materials remain behind the explicit reviewed.json list. Revisit the per-pose traces if artwork or packing changes.

Playwright saves individual material, combination and original comparison sheets in its test output. Inspect small details, overlaps and bright effects against the originals. The pixel tests detect changes outside the chosen mask, unexpected opacity changes and misplaced reference points. They cannot establish artistic accuracy for every antialiased edge.

## Deployment

Deploy the source branch to Render first so it recognizes the new slot IDs, then publish the browser build to GitHub Pages. Multiplayer protocol 4, Supabase tables, account IDs, physics and saved match receipts are unchanged.
