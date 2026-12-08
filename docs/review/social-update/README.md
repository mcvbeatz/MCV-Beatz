# Implemented UI review

Actual Chromium screenshots, captured from the running application on the
`social-discovery-rewards` branch. Portrait is 390×844; landscape is 844×390.
The accounts shown are test fixtures. These are not mockups or production accounts.

- [Cosmetic comparison — portrait](cosmetics-portrait.png)
- [Cosmetic comparison — landscape](cosmetics-landscape.png)
- [Undiscovered fusion silhouettes — portrait](discovery-portrait.png)
- [Undiscovered fusion silhouettes — landscape](discovery-landscape.png)
- [Friend invitation from a non-captain](friends-invitation.png)

Verified on December 8, 2026:

- `npm test`: **591 passed**, no failures or skips.
- `npm run build`: **passed**; existing Vite large-chunk advisory remains.
- Broad browser regression run: **47 passed**, including Light artwork,
  prediction across eight modes, delayed frames, lobby/results synchronization,
  responsive setup, spectators and account controls.
- Cosmetic refinement/account rerun: **15 passed**.
- Final discovery-card/progression rerun: **10 passed**.
- Final portrait/landscape screenshot check: **2 passed**.
- Real PostgreSQL-engine migration checks (PGlite): **passed**, including schema
  reruns, request lifecycle, duplicates, authorization, rate limits, RLS, public
  client-write rejection, authoritative result idempotency and ranking ordering.
- `git diff --check`: passed.

The browser counts overlap because affected suites were rerun after refinements;
they are not a count of distinct tests. Visual inspection caught and corrected
flattened locked silhouettes caused by inherited carousel sizing. Final screenshots
were checked for character proportions, halo clipping, readable labels and controls.
The pixel test confirms preserved character pixels, halo bounds on Light/Air/Abyssal,
and that recoloring changes the separate melee effect without changing its shape.

No physical iPhone/Safari or production Supabase/Render deployment was tested.
Hosted-service integration requires the documented migration and environment setup.
See [deployment, architecture and limitations](../../../backend/SOCIAL-DISCOVERY-COSMETICS.md).
