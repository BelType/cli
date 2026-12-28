# Tasks 001: the command line's repairs and the release train

Groups A, B, C and D share no file with each other and can run at the same time. Group C shares test files with Caster's own specs, and its line says when it goes. Inside a group, tasks run in order unless marked *(alone)*. The browser suites take turns under the browser lock.

**(E)** marks a case that needs an unpublished Cicero or Caster. It is written as `todo: 'next Cicero'`: it runs, it stays red here, and its failure does not fail the suite. It is never skipped. Group E reads it by name and sees it green for the first time.

**Order in Cicero**, for whoever builds there: 005 group A, then 003 step 1 (`settled()`), then 005 groups B and C, then 004 group C (which gives `notices`), then the rest of 003, then the rest of 004. Only 004's pin of common and its checklist run beside them.

**Order in Caster:** 004 A to D, then 002, then 003 groups 1 and 2. In forme: 004 D, E and F, then 003 group 3. Then 004 G, which vendors the module once, then 003 group 4. The first task of 004, the corpus recorded again, goes before all of it.

## A. The command line's reports

Each test is written first and seen red.

- [x] `test/notices.test.ts`: a page with `bleed` and a contents line with `leader()`, printed under each printer: each sentence is printed once. `test/serve.test.ts`: the same document is logged, and `X-Beltype-Notices` gives the number, under each printer. `test/mail-merge.test.ts`: on the `kept` road the second customer has the same number as the first. *Today no line and no header.* **(E)**
- [x] The same file: a running footer `"Annex " counter(al)` over three pages, each opened by a heading that raises `al`, reads 0, 1, 2. *Today 0 on every page.* **(E)** Control, green before and after: a document with bullets, set in a face of its own, prints the same bytes.
- [x] `src/in-page.ts`, `src/run.ts`, `src/print.ts`, `src/main.ts`, `src/serve.ts`: the sheets rewritten before `prepare`, the two lists joined, the lines and the header. The bill specimen's `cut` in `Server-Timing` before and after, written in the changelog.
- [x] `test/check.test.ts`: a body of two pages and an appended form of one, the object given a width and a height, under `caster.writer=forme`. *Today page 3 fails on a tile at 45 %. After, two pages are compared, both pass, and a line says one page was not.* The same file with a third body page on the screen fails on the number of pages. The object with no size, same result. *Today the run stops with `Element is not attached to the DOM`.* **(E)**: the cause was not `settled()` but the box, which shrank by 0.19 px when its picture was drawn, and Cicero repaired it.
- [x] `src/check.ts`, `src/in-page.ts`, `src/run.ts`, `src/print.ts`: the marked shots and the grafted pages left out. **Before the size rule**, which would otherwise fail every such document.
- [x] `test/check.test.ts`: an A4 screenshot against a PDF page 495 pt wide, and against one 695 pt wide from the same origin. *Today both pass the gate. After, both fail and the message holds the two sizes.* The existing test of the bled page stays green, and so does a page one pixel taller than its screenshot, which gets a case.
- [x] `src/check.ts`: the growth must be alike on four sides, the size within 1 px; `gate` names the sizes.
- [x] `test/small-rows.test.ts`: print a document with `check: true`, add an `<img>` whose file is missing, print again without it. *Today the PDF is gone and `check.json` still says every page passes. After, both are gone.* In the same test, a folder of that name with no `check.json` is left alone.
- [x] `src/print.ts`: remove the report beside the PDF.
- [x] `test/check.test.ts`, the run under Chromium: `result.words` is null. `test/serve.test.ts`: a print with `beltype.printer=chromium` answers 200 with `X-Beltype-Pages` and `X-Beltype-Notices`, and without the headers for words, warnings and deferrals. *Today those three read 0.*
- [x] `src/run.ts`, `src/print.ts`, `src/main.ts`, `src/serve.ts`: `words` and `deferred` may be null, and what is null is not printed.
- [x] `test/flags.test.ts`: `caster.standard=a-4` with `beltype.printer=chromium` is a `ValidationError` naming the flag. The first test of the file loses its Chromium half. `test/serve.test.ts`: the same request answers 400. *Today it answers 200.*
- [x] `src/flags.ts`, `src/main.ts`: the refusal in `parseFlagArgs`, with `--printer` passed through it.
- [x] A bad `cicero.*` flag, in `test/serve.test.ts` and `test/flags.test.ts`: `cicero.nope=1` answers 400 and is our `FlagError`. *Today it answers 500.* No code: the pin repairs it. **(E)**
- [x] `test/words.test.ts`: task 22 of Cicero's spec 005, the test alone, as `todo: 'next Cicero'`. `cutInPage` does not change yet. The doubt is given by a script in the document, since which documents earn one is Cicero's to test. **(E)**
- [x] README: a print refused for a lost word, from the version that holds the new Cicero; the notices and their header, the appended pages not compared, the size rule, the PDF kept after a failed check, the headers left out and the flags refused under Chromium, the warm worker only under `caster.writer=forme`. CHANGELOG. `pnpm run check` and `pnpm test` green, with the cases marked (E) listed as `todo`.

## B. The trial

- [x] Add `scripts/trial.ts` and `scripts/trial-test.sh`. `sh scripts/trial-test.sh` prints six `ok`: every pin moved passes, the checkouts are untouched, a forgotten pin is refused, both versions are named, one old copy alone is refused, a dependant's failing checks stop the trial.
- [x] README, *Working on it*: the trial and its test.

## C. The other repositories *(each repository alone, all at once)*

- [ ] **Cicero**: the new `prerelease`, and `CLAUDE.md`. The pin of common moves in spec 004 there. Proof: `npm run prerelease` is green with the browser suite in its output. *Waits for the repair of `settled()`.*
- [ ] **Caster, validators**. Before Caster's specs 002, 003 and 004 begin, or after all three: they edit `test/appended.test.ts` and `test/textAlpha.test.ts` too. `test/validators.ts` and its call sites; the new `prerelease`; `scripts/compliance.ts`. Proof, with a `PATH` that has no `verapdf`: `node --test test/pdf17.test.ts` lists `verapdf` as skipped (*today it lists a pass*), and an assertion broken by hand beside it still fails the run. With `CASTER_VALIDATORS=required` the same command fails and names veraPDF. *Today it passes.* `npm run compliance -- <empty folder>` exits 2. *Today it exits 0.*
- [ ] **Caster, documents**: the README's diagram, its hosts, the door of the print panel and the closing list lose what lives in the old monorepo. Where the README names `test/acceptance-strip.test.js`, it names `test/pdfa.test.ts`, which prints a host's strip. `CLAUDE.md` loses the count of suites and the Cicero version. Proof: every `test/`, `src/` and `scripts/` path the two files name exists.
- [ ] **prosemirror-beltype**: the harness takes `findSites` and `sheetReach` from `./fragmentation`; `prerelease` begins with the frozen install; the peer range is exact. Proof: `grep -rn "cicero/internal" src harness` finds the four names in `src` and nothing in `harness`.

## D. Records, in the decisions repository

- [ ] The ten records of 24 December 2026, and *the engine counts its own words* of 26 December, are on main, and `npm test` there is green.

## E. Caster and the command line meet the new Cicero *(when A to C and the repairs of Cicero, Caster and forme are on their main branches; before any npm version is written)*

- [ ] forme's `Cargo.toml`, `Cargo.lock` and changelog heading are at 0.2.0, and the module in Caster's `vendor/` is built from that commit.
- [ ] Cicero packed from main. A scratch clone of Caster takes it: `pnpm test` and `CASTER_WRITER=forme pnpm test` are green, and every `todo: 'next Cicero'` case, read by name, passes. The plan has the commands.
- [ ] A scratch clone of the command line takes that Cicero and that Caster, and the change of `cutInPage` that asks `words()`: `pnpm test` is green, and every `todo: 'next Cicero'` case, read by name, passes.
- [ ] `npm run identity -- check` in Caster's clone, with `BELTYPE_CLI` at the clone of the command line, built. Each document that moves is explained by a named repair, then recorded again. The new record is committed with the pins in group F.
- [ ] In the command line's clone, under both writers, the documents of this round, each with the words Chromium's print shows page by page:
  - the documents named in the gates of Cicero's spec 003;
  - a float and an absolutely positioned box that go on after their section has ended, and a float that ends the document;
  - a paragraph with a tall image between two line breaks, and one with a tall `inline-block` that holds words;
  - a floated picture that crosses a foot, and a picture with `visibility: hidden`, which prints nothing;
  - a `<div>` of two children, sliced because it is taller than a page;
  - five paragraphs in a box with `overflow: hidden` and a height of 60 px, whose hidden lines are not in the file;
  - a line whose first word stands in an `<i>`, and in an `<a>`, beside an image taller than a page;
  - a picture that a box hides by its `overflow`, whole and in part;
  - each document of Cicero's `test/browser/word-count.browser.ts` that loses a word is refused by name under both printers, and each sound one prints. The clone holds task 23 of Cicero's spec 005, the question in `cutInPage`: the published command line does not ask it.
- [ ] The essay's battery with that Cicero and that Caster. Every page that moves is looked at and named.
- [ ] Whatever fails here is a repair still owed, in the repository it belongs to. This group is run again after it.

**A first run on the branches, 28 December 2026** (Cicero 869642d, Caster 9cb21db with forme b1914b1, the command line's branch `repairs/with-the-next-cicero`). The lines above stay open: they ask for the main branches, and are run again there.

- The command line's suite: 100 tests, 99 pass. The one that failed, *a print over the time limit is a 504*, failed on a loaded machine and passes alone, three times of three.
- Caster's identity check through this command line: 19 documents of 20 the same. `cast-divided-row` moves: the table's header no longer stands alone at the foot of page 1. It is not recorded again yet.
- The documents of this round, 60 of them, under both writers and Chromium's printer: the 19 that lose a word are refused with the same sentence under all three. The other 41 print, except one with a closed `<details>`, which Caster refuses in the published version too.
- Found, and not repaired: under Caster `text-overflow: ellipsis` cuts the line and prints no "…", and nothing says so. The published version does the same.
- The reference tests, 277: from 70 passes to 75 under Caster, from 88 to 91 under Chromium's printer. One that passed is now refused, `css-break/underflow-from-next-page-print.html`: its word is on no page, which the published version did not say. One that printed wrong is now refused, `css-break/table/table-fragmentation-003c-print.html`.

## F. The train *(in this order, after E)*

- [ ] Versions, headings and pins committed on main in cicero, caster, cli and prosemirror-beltype, and not pushed: a lockfile there is still the old one. In the command line, the commit that moves the pin also makes `cutInPage` ask `words()` (task 23 of Cicero's spec 005). Before that commit the pinned Cicero has no such question. The command line's README names the new versions. forme is tagged `v0.2.0` at the commit group E tested, then bundled into Caster from the tag. Proof: `vendor/README.md` says tag `v0.2.0`, and `forme_bg.wasm` is the same bytes as in group E. Only the first line of `forme.js` differs. The `todo: 'next Cicero'` marks go from Caster and the command line in the commits that move the pins, so from here those cases must pass.
- [ ] `lockf -t 3600 /private/tmp/beltype-browser.lock node scripts/trial.ts` passes on the commits to be released. **Nothing is published before this line is checked.**
- [ ] cicero 0.1.18, on his yes. `npm view @beltype/cicero@0.1.18 version` answers.
- [ ] caster 0.2.17: `pnpm install`, the lockfile committed, the identity checks, then the release, on his yes. The check takes `BELTYPE_CLI` at a built command line that holds Cicero 0.1.18, the clone of group E: the command line's own checkout cannot install before this Caster is on npm.
- [ ] cli 0.1.20: the same, without the identity checks.
- [ ] prosemirror-beltype 0.1.6: the same.
- [ ] studio-app: `npm run check` on the old pins, then on the new ones. No check is red that was not red before. With the new pins the print pane asks `words()` before Caster and shows its sentences; one document that loses a word is refused there by name (task 24 of Cicero's spec 005). Which file of the studio holds the pane was not looked up. Whether the studio also shows the missing word before a print, in this same round, is not decided.
- [ ] essay (`codeberg.org/BelType/essay`): `pnpm run latest`, then `pnpm run check`, `pnpm test`, and `pnpm run prove` and `node src/cli.ts reftest` under both printers. `prove` exits 1 because no page has a picture for these versions; the claims and the page counts are what is read. A claim that turns red is explained by a named repair or it is a defect. Then the page pictures, by Egildo's hand.

All four published versions are out before 5 February 2027.

## G. Staged publishing, on common *(early January, apart from the train)*

- [ ] Egildo makes a stage-only token for the `@beltype` scope and stores it as common's `NPM_TOKEN`.
- [ ] common's workflow runs `npm stage publish --provenance --access public`. 0.1.4 with a heading that says why it exists.
- [ ] The tag is pushed, on his yes. Before the approval `npm view @beltype/common@0.1.4` finds nothing. He approves it. After, it answers, and the page on npm shows its provenance.
- [ ] Written down as a dated line in *a release is staged and tapped*: how long the scan took, how the passkey was asked for, whether the provenance is there, and what the other repositories do next.
