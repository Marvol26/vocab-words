# מילים באנגלית — project map & rules

Hebrew-UI English-vocabulary PWA for the same child as `../math` (feminine Hebrew
forms). Built in the math app's style: static files, no build step, no backend,
no runtime dependencies. Words come from "NEW WORDS" page photos, one list per
page: page 1 (`../IMG_3142.JPG`) has 87 words, 53 highlighted orange; page 2
(REVIEW page, added 2026-12-25) has 86 words, none highlighted.

**Pages.** Every word has a `page`. The app practises one page at a time
(`settings.page`: a page number, or 0 for all pages; chosen in Settings).
`CURRENT_PAGE` in `words.js` is where a new install, or a save from before
pages existed, starts. Never delete a word or a page to "hide" it:
`upgrade()` drops the saved progress of any word that is no longer in the list.
To add a page: add a `PAGE3` array, add it to `PAGES`, set `CURRENT_PAGE`.

## Published

- Live app: https://marvol26.github.io/vocab-words/ (GitHub Pages, deploys from
  `main` of https://github.com/Marvol26/vocab-words on push).
- To check what is live: fetch `sw.js` there and compare its `APP_VERSION` /
  `RELEASE` lines with the local `sw.js`.

## Files

- `words.js` — the content: `[en, [he...], pos, marked]` rows per page, plus `FAMILIES`
  (look-alikes offered as wrong options for each other) and `AVOID` (same
  meaning — never offered against each other). UMD (`window.VocabWords`).
- `core.js` — pure logic, no DOM, UMD (`window.VocabCore`). Sections: `CONFIG`
  (every tunable number), `Text` (typed-answer normalising), `Progress`
  (per-word streaks per direction), `Distractors`, `Selector`, `Round`,
  `Storage` (localStorage, mutate-a-clone-then-write), `Stats`.
- `strings.js` — `window.VocabText = { T, escapeHtml, en, bdi }`. Every
  user-visible string is in `T`.
- `app.js` — hash router (`#screen=home|round|summary|cards|words|settings`),
  screens, WebAudio blips, `speechSynthesis` for the English word (on-device,
  no network).
- `sw.js`, `tools/bump-version.js`, `tests/deploy-contract.test.js` — copied
  from math (asset list adds `words.js`).
- `tools/make-icons.py` — stdlib PNG icons (white "A" on green).

## Learning model

A word is **known (⭐)** after `KNOW_STREAK` correct first attempts in a row in
each direction (EN→HE, then HE→EN) and **mastered (👑)** after a correct typed
answer too. A miss resets that direction. At most `MAX_LEARNING` words are in
progress at once; new ones (orange first) enter as others become known.
A missed question is asked once more at the end of the round, for no coins and
no progress.

## Hard rules (carried over from math)

1. No build step, no runtime dependencies, no dev dependencies.
2. Every UI string in `T`; every number in `CONFIG`; word content only in `words.js`.
3. Progress and coins come from first attempts only (`retry:true` never scores).
4. Every state change goes through `Storage.save(mutator)` on a clone — a failed
   write leaves `state` untouched.
5. Run `node tools/bump-version.js <x.y.z>` before every commit that touches a
   deployable file (`words.js`, `core.js`, `strings.js`, `app.js`, `styles.css`,
   `index.html`, manifest, icons) — `npm test` fails otherwise.
6. No `innerHTML` with unescaped text — always via `escapeHtml`/`en()`/`bdi()`.
7. English inside Hebrew: `<bdi dir="ltr">` (the `en()` helper) **and** an
   explicit `dir` on containers that hold mixed runs (options grid).
8. Egress: none at runtime except the Google Font (same as math).

## Testing

`npm test` — syntax checks + `node --test` (words content, core logic, deploy
contract). Then a real browser: `python3 -m http.server 8767` and open
`http://localhost:8767/`.
