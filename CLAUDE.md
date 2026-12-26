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
To add a page, follow "Adding a new page of words" at the end of this file.

**Writing tasks (added 2026-12-25, version 0.3.0).** For the 8th-grade test of
2026-12-30 (unseen 50, vocabulary 30, grammar 20). Past Simple writing tasks
(5 positive sentences, 2 negative, 2 questions; 8 + 6 + 6 = 20 points): the two from
the school sheet plus six more. The app cannot mark free sentences and has no
network, so it only counts roughly (`Writing.count`) and offers "העתיקי לבדיקה",
which copies the text with a ready marking request to paste into the Claude app.
Marat chose this over calling an API from the app (a key cannot live in a public
static site).

**"Like the test" section (added 2026-12-26, version 0.4.0).** Marat sent photos of
the previous school test; the section "כמו במבחן 📝" on the home screen repeats its
parts and question types. The word training (rounds, cards, word list) is unchanged.
- **Reading (50):** five texts written for this app, printed with numbered lines
  (`Unseen.lines`, fixed width `CONFIG.UNSEEN_LINE_CHARS`, so a line number means the
  same on every screen). Six questions per text, only the test's types: circle the
  answer, answer the question, complete the sentence; each names its lines. Circle
  questions are marked; typed ones show a model answer after "check" and can be copied
  for Claude. The six question sets on the workbook texts are still in `words.js` but
  are not shown (they have no text). Never paste the workbook's or the test's own
  texts or questions into this public app.
- **Vocabulary (30):** "match the words to their meanings" (English definitions) and
  "choose from the bank for each gap": ten random words per exercise, marked in the
  app, nothing saved. Content: `EXAM` in `words.js` (definition + gap sentence for
  every page-2 word); `EXAM_AVOID` and `AVOID` keep two words that could answer for
  each other out of one exercise. "Write six sentences, two bank items each": six
  fixed banks (`BANKS`), sentences saved in the `WritingStore` under
  `b/<bank id>/<n>`, a rough "which items did you use" hint (`Exam.used`), and
  copy-for-checking.
- **Grammar (20):** the Past Simple writing tasks, now nine (the ninth is the task of
  the previous test).

**Irregular verbs (added 2026-12-26, version 0.5.0).** The 75 verbs of the school
book's "Irregular Verbs" page, in the book's 16 groups (`VERB_GROUPS` in `words.js`).
Screen "פעלים 🔁": the list, and rounds of ten in three modes: choose from four (both
directions mixed), type present → past, type past → present. Wrong options for
"present → past" include the usual mistakes ("sayed", "broked"). A missed verb is
asked once more at the end for no score. Nothing is saved except the list of missed
verbs (a string under `v/weak` in the `WritingStore`), which the next round starts
with. No coins, no effect on the word progress. The writing counter has its own,
longer list of past forms in `core.js`; "bit" counts there except after "a" / "little".

## Published

- Live app: https://marvol26.github.io/vocab-words/ (GitHub Pages, deploys from
  `main` of https://github.com/Marvol26/vocab-words on push).
- To check what is live: fetch `sw.js` there and compare its `APP_VERSION` /
  `RELEASE` lines with the local `sw.js`.

## Files

- `words.js` — the content: `[en, [he...], pos, marked]` rows per page, plus `FAMILIES`
  (look-alikes offered as wrong options for each other) and `AVOID` (same
  meaning — never offered against each other). Also `WRITING` (writing tasks),
  `UNSEENS` (reading texts), `EXAM`, `EXAM_AVOID`, `BANKS`, `FORMS` (test-format vocabulary), `VERB_GROUPS` (irregular verbs). UMD (`window.VocabWords`).
- `core.js` — pure logic, no DOM, UMD (`window.VocabCore`). Sections: `CONFIG`
  (every tunable number), `Text` (typed-answer normalising), `Progress`
  (per-word streaks per direction), `Distractors`, `Selector`, `Round`,
  `Storage` (localStorage, mutate-a-clone-then-write), `Writing` + `WritingStore`
  (typed texts under their own key `vocab.writing.v1`, never in `vocab.v1`),
  `Unseen` (numbered lines, marking), `Exam` (test-format vocabulary), `Verbs` (irregular verbs rounds), `Stats`.
- `strings.js` — `window.VocabText = { T, escapeHtml, en, bdi }`. Every
  user-visible string is in `T`.
- `app.js` — hash router (`#screen=home|round|summary|cards|words|settings|writing|write&task=<id>|exam|match|gaps|banks|bank&task=<id>|unseens|unseen&task=<id>|verbs|verbround`),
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

## Adding a new page of words (the routine update)

The request usually looks like: a photo of a "NEW WORDS" list and "add these, I need
to learn only these". Done once on 2026-12-25 (page 2, version 0.2.0). Steps, in order:

### 1. Read the photo
- Words in printed order: left column top to bottom, then the right column. Each page
  is alphabetical, which is a free check on a misread word.
- Handwritten Hebrew next to a word is Marat's translation: keep it. If it needs
  correcting (wrong part of speech, spelling), put the corrected word first and keep
  his as the second meaning.
- Orange highlight means `marked: true`. Page 2 had none.
- If the list may continue below the edge of the photo, ask whether it ends there.

### 2. Edit `words.js`
- Add a `PAGEn` array, add `[n, PAGEn]` to `PAGES`, set `CURRENT_PAGE = n`.
- Row: `[en, [he...], pos, marked, id?, alt?]`. `he[0]` is the answer shown in the
  quiz; the rest are accepted alternatives.
- **Never delete or rename an existing word or page.** `upgrade()` drops the saved
  progress of any word that is no longer in the list. To respell a word, keep its old
  id in the 5th field.
- Ids must be lowercase letters and hyphens only (a test checks). Give a fixed id in
  the 5th field for anything with an apostrophe, capital or punctuation
  (`"can't wait"` → `"cant-wait"`, `"Congratulations!"` → `"congratulations"`).
- No brackets in the English: `credit (card)` became `credit card`, because the
  English must be typeable as an answer.
- 6th field: other spellings a pupil may fairly type (`"stomachache"`, `"every day"`,
  `"high-tech company"`). Use `null` in the 5th field when there is no fixed id.
- The same English must not appear on two pages (a test checks). If the new photo
  repeats an old word, leave it out and say so.
- `pos` is one of `v n adj adv phr`; it picks plausible wrong options. Prepositions
  and conjunctions go under `phr` or `adv`.
- `FAMILIES` (look-alikes, shown against each other on purpose): only words of the
  same page, and only when the Hebrew meanings are clearly different.
- `AVOID` (never shown against each other): near-synonyms and anything where one
  word's Hebrew is a fair answer for the other. Check the new page against itself
  **and against every older page** (page 2 needed `unkind`/`unpleasant`,
  `enormous`/`major`, `kind`/`unkind`...). `social media`/`social network` were first
  put in FAMILIES and the review moved them here.
- Two words with the same Hebrew: either choose a different Hebrew, or accept it and
  add the pair to the expected list in `tests/words.test.js` (then either typed
  answer counts, and they are never options against each other).

### 3. Existing installs do not move to the new page by themselves
`upgrade()` keeps a saved `settings.page` as long as that page exists. The iPad has
`page: 2` saved, so after page 3 is added it stays on page 2 until someone chooses the
new page in Settings ("איזה דף מתרגלות?"). Either tell Marat to switch it, or change
`upgrade()` so a new `CURRENT_PAGE` wins once (that is a logic change: tests + review).

### 4. Update the tests
- `tests/words.test.js`: page list, `currentPage`, the per-page counts (words and
  marked), and the shared-Hebrew list.
- `tests/core.test.js` has numbers and page choices tied to pages 1 and 2: the
  "only marked" test (86 / 53, and it assumes the current page has nothing marked),
  the old-save test (87), the dropped-round test (`setPage` 0 / 2 / 1), the
  "marked first" test (`page = 1`), and the typed-spelling test (page 2 words).
- Add typed-answer checks for any awkward spelling on the new page.

### 5. Version, tests, browser
- `node tools/bump-version.js <x.y.z>` after the last edit to a deployable file, then
  `npm test`. A sandbox line about `registry.npmjs.org` is noise, not a failure.
- Browser: the preview config is `../.claude/launch.json`, name `vocab`
  (http://localhost:8767). Put an old-style save into `localStorage["vocab.v1"]` to
  see the update as the iPad will, and remove it afterwards.
- The service worker caches files: after editing again, unregister it and clear
  `caches` in the preview, or the old files are shown.

### 6. Independent review (not optional)
Fresh `fable-reviewer`, given the diff and told to assume the author is wrong; then
fix-checks with the same reviewer. On page 2 the tests were green and it still found:
a save wiped by a half-finished update, old-page words asked after the update (a test
asserted the bug as correct), and a synonym pair offered as wrong answers. Ask it to
check translations and the FAMILIES / AVOID lists too. This project has no
`.review-gate.json`, so the review is not recorded by the gate tool.

### 7. Translations sign-off
Add a section to `WORDS-TO-CHECK.md` listing every word where a meaning was chosen,
show Marat the whole list in the chat, and record his confirmation there with the date.

### 8. Docs, commit, push, check
- Update the counts at the top of this file and the "דפים" section of `README.md`.
- Commits go straight to `main` (pushing `main` is the deploy). The sandbox blocks
  github.com, so the push has to run outside it.
- Check what is live: fetch `https://marvol26.github.io/vocab-words/sw.js` and compare
  `APP_VERSION` / `RELEASE` with the local `sw.js` (also blocked inside the sandbox).
- The iPad shows "יש גרסה חדשה!" on its next open with a connection.

## Other updates

- **Adding a page of words also needs test-format content:** a definition and a gap
  sentence in `EXAM` for each new word (a test checks page 2 is complete; extend it),
  pairs for `EXAM_AVOID`, and new banks if wanted. Until then the matching and gap
  exercises use the words that have content.
- **Editing a reading text:** the line numbers move. Run the tests: each question's
  `ev` phrase must still be inside its `lines`.
- **Adding a writing task:** add an object to `WRITING` in `words.js` (new id, never
  rename or delete an old one: the saved text is stored under the id). The tests
  check the fields. Bump, test, push.
- **Typed texts:** `WritingStore` reads the saved value again before every write
  (two open copies must not erase each other), never drops a text whose task is
  gone, and copies an unreadable value aside before writing over it. "איפוס
  ההתקדמות" does not delete the texts.

- **Fixing one translation:** edit the row in `words.js` (never the id), update the
  shared-Hebrew list in the test if it changes, bump the version, test, push.
- **Logic or screen changes** (`core.js`, `app.js`): tests, browser, independent
  review, then bump and push. Anything touching `upgrade()` or `Storage` can lose
  the child's progress: test it with a save written by the previous version.
- **Storage states:** `tooNew` (saved by a newer version), `mismatch` (`core.js` and
  `words.js` from different versions), `unreadable` (`upgrade()` threw) all block
  saving on purpose. Only `corrupt` (text that is not JSON) starts fresh, after
  keeping a copy under `vocab.v1.corrupt`.
