# Sun cosmetic masks

The Sun V3 archive contains four native-size alpha masks for the 61 poses in `sun-approved.webp`. The separate roster document is an inventory. No full masks for the other 20 outstanding forms were supplied in this batch. The material catalog now has 10 enabled regions across Earth, Mud, Demonic and Sun, in addition to Fire's existing system.

Discover Sun by fusing Fire and Light in an eligible match. Open My Account → Cosmetics → Elemental colors → Sun. Each region has Original, locked previews, and mastery rewards. Equip saves the selection. Default restores Sun alone.

| Sun mastery | Heat / Hair and eyes | Radiance and Brightness |
|---|---|---|
| 2 | Azure, Jade | Azure, Jade |
| 5 | Violet, Rose | Violet, Gold |
| 10 | Gold, White | White |

The example uses White Heat, Jade Radiance, Violet Brightness and Azure Hair. Color choices never enter combat calculations.

## Artwork and rendering

The four supplied PNGs and validation and palette data are in `art-source/sun-materials/`. The approved sprite atlas and frame metadata are unchanged. Run `python -B scripts/build-elemental-color-masks.py sun` from the repository root with the existing mask builder dependencies. The importer checks both source hashes, dimensions, original per-pose coverage, transparency, frame bounds and exclusive hair membership. The contour coordinates use local frame pixels. Front and side contours protect facial skin and lashes. Saturated ruby irises share the Hair and eyes swatch. The back contours include the victory pose. Corrections recover missed hair tips and the spear and collar immediately outside the hairline.

Unlike the other material masks, Sun uses fractional Heat, Radiance and Brightness weights packed in RGB. The reserved triplet (255,255,H) represents the Hair and eyes channel alone. The loader reads three bytes per pixel, about 9.5 MiB when Sun is used. Results share the existing bounded frame cache. Each weight modifies the original color independently. White Heat uses the supplied silver-white shading formula. Skin, eye highlights and alpha are independent of the equipped palette.

## Release

Run `npm test`, `npm run build` and `npx playwright test sun-colors.spec.js elemental-refresh.spec.js`. Check the Sun account picker, the full combined atlas and two-client battle output. Deploy the updated Render source before GitHub Pages so the multiplayer reward catalog recognizes the new IDs. Protocol 4, Supabase schema and credentials stay unchanged.
