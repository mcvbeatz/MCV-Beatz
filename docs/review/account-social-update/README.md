# Account and Friends usability — December 9, 2026

Implemented alongside the [five approved base sprite replacements](../base-approved/README.md).

## Changes

- Clicking the account name opens an accessible native disclosure with **Sign out** and **Switch accounts**. Escape closes it. Failed sign-out requests retain the account and provide a retryable error. Switch accounts signs out this browser session and opens the existing sign-in form, preserving separate account progression and Favorite Elemental settings. The separate Favorite Elemental button is unchanged.
- The lobby Players panel now highlights **Friends & Invitations** with a full-width gold button and people icon. The shared Friends form has a 10px label/input gap and prominent gold **Send friend request** button. Input text is at least 16px and disables unwanted capitalization/spelling corrections.
- Keyboard resize no longer determines device orientation. Previously, the reduced visual viewport could become wider than tall, triggering an unwanted forced rotation. A small viewport tracker preserves the pre-keyboard layout axes through focus, resize, and keyboard-close events while still sizing the visible content area. Actual orientation events remain supported.
- Friends presence updates keep the same input DOM node and caret rather than replacing/refocusing it, avoiding keyboard restarts while typing.

## Screenshots

- [Username menu — portrait](account-menu-portrait.png)
- [Username menu — landscape](account-menu-landscape.png)
- [Lobby Players](lobby-players-landscape.png)
- [Friends — portrait](friends-dialog-portrait.png)
- [Friends — landscape](friends-dialog-landscape.png)

These are actual browser captures. The isolated UI fixture's “Friends requires the server and database update” message is its intentionally unavailable social backend, not a production diagnosis. Separate real-socket social tests exercise requests, presence and invitations.

## Modified source and tests

Account/UI: `src/account-menu.js` (new), `src/account.js`, `src/app-shell.js`, `src/progression-ui.js`, `src/progression.css`, `src/friends.js`, `src/lobby-ui.js`.

Orientation: `src/viewport.js`, `src/orientation.js`.

Coverage: `test/account-usability-update.test.js` and `test/browser/account-usability-update.spec.js` (new); existing `test/browser/lobby.spec.js` now clicks Favorite Elemental explicitly instead of the username.

## Validation and limits

- Full `npm test`: **606 passed**, no failures or skips.
- Production `npm run build`: passed; the existing large-chunk advisory remains.
- Playwright: **40 distinct selected tests passed** across the final runs. The initial 40-test run had 39 passes and one ambiguous test selector; the selector was scoped to the intended dialog, screenshot review also fixed dropdown clipping, and all 15 affected account/social/usability tests then passed. No tests were removed or skipped.
- Browser regression coverage includes the account menu, successful/failed sign-out, switch-account session scope, persistence, keyboard viewport changes in all three preferences, caret continuity, repeated rotation, touch input, spectators, results, social requests/presence/invitations, lobbies, and approved character rendering with two online clients.
- Keyboard resizing was simulated in Chromium at iPhone-sized portrait/landscape dimensions. This is not a physical iPhone/Safari test.

## Deployment and iPhone checks

These changes are client-only. They are not published. After approval, publish the branch through the existing GitHub Pages deployment process (`npm run deploy:pages`); no new Render deployment or Supabase migration is required for this update.

After publication, reload the game on iPhone. Open My Account, tap your username, and verify both account actions. Use Favorite Elemental separately. In Friends, focus Exact username and type while the keyboard is open; the screen should keep its orientation. Repeat with Portrait, Landscape and Auto-Rotation. In a lobby, open Players → Friends & Invitations and verify the highlighted buttons and input spacing.
