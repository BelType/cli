# Plan 001: the command line's repairs and the release train

## A. The command line's reports

| Repair | Where | Change |
|---|---|---|
| Notices | `cutInPage`, `src/in-page.ts`; then `run.ts`, `print.ts`, `main.ts`, `serve.ts` | See below. |
| Lost words | `cutInPage`, in the commit that moves the pin | `await cicero.words()` in the place of `await cicero.settled()`. Any `faults` are the refusal, `doubts` join the notices. Cicero's spec 005 has the lines (plan, *What each host does*). Until then only the test is there. |
| Counter in a footer | `cutInPage` | The sheets are rewritten before `prepare()`. See below. |
| Appended form | `screenshotPages` and `checkPages`, `src/check.ts`; `printInPage` | See below. |
| Page size | `checkPages`, `src/check.ts` | A page larger than its screenshot is cropped only if left, right, top and bottom growth agree within 2 px. `pass` also needs the page, cropped or not, to be within 1 px of the screenshot each way. `gate` names the sizes first: `check page 1 fails: the print is 660x1123 and the screen 794x1123`. |
| Stale report | `print`, `src/print.ts` | The report's path is computed once, at the top. Beside the existing `rmSync(output)`, the folder is removed if it holds `check.json`. |
| Nothing measured | `cutAndPrint`, `src/run.ts` | The Chromium branch returns `words: null`. `Printed.words`, `PrintResult.words` and `PrintResult.deferred` become `number \| null`. `main.ts` leaves out the word count. `serve.ts` leaves out the three headers where `words` is null. |
| Unused flags | `parseFlagArgs`, `src/flags.ts` | After the loop, `beltype.printer` at `chromium` with any `caster.*` value given is a `ValidationError` naming the flags. `main.ts` adds `--printer` to the list it hands over, as `beltype.printer=…`, instead of setting it afterwards. The command line, `/print` and `/templates` all come through this function. |
| Bad `cicero.*` flag | the pin | No code. `FlagError` is thrown by Cicero's copy of common and tested against ours. |

**The sheets, and the notices.** `cutInPage` serves both printers and every road of the server, so both repairs go there. It imports `/_beltype/cicero/seam/rewrite-document.js` and calls `rewriteDocumentSheets(document)`. Then it forces a layout and awaits `document.fonts.ready`, because the rewrite makes the browser load the faces again and a bullet measured on the fallback face is a pixel too small. Only then does it call `prepare()` and `run()`.

That first call also decides who hears the notices. It replaces `leader()`, so `run()`, which judges the sheets again, no longer finds it, while `bleed` is still there and is found twice. So `cutInPage` joins the list of the first call to the list of `run()` in one `Set` and returns it: each sentence once, none lost. A Cicero without `notices` gives an empty list, so this can land before the pin moves. The question to `words()` is another matter: it must not fall back to `settled()` in silence, so it lands with the pin. From then on its `doubts` go into the same `Set`.

On the command line each sentence is a line, `notice: …`, beside the `deferred:` lines. `Printed` carries the list, `PrintResult` the number. On the merge road called `kept` the document stays and its sheets are already rewritten: with `resumeAt`, `cutInPage` skips the call and its fetches. The server keeps the sentences of the seating beside `seated` and gives them to each later customer.

*To measure:* `run()` now fetches again the linked sheets that needed no rewriting. Read `cut` in `Server-Timing` for the bill specimen, before and after.

**The appended form.** `screenshotPages` marks a shot as `appended` where the page holds an `object[data-print="append"]`. Cicero's copy carries the attribute too (`seam/facsimile.ts`). The page's flat tree is walked, as `kindInPage` walks it. `printInPage` hands on how many pages Caster grafted, the sum of `report.appended[].pages`. Where that is not zero, `checkPages` leaves out the marked shots and that many pages at the end of the file, and compares the rest, number included. `check.json` gains `appended`, and a line says `check: 1 page of an appended document not compared`. Under Chromium nothing is grafted, so nothing is left out.

*Tried on 0.1.19, 24 December 2026.* A body of two pages and a form of one, the object given a width and a height: the third page reads 45.5 % on its worst tile, over the floor, so a sound print fails. With no size on the object the run stops before that, at `Element is not attached to the DOM`: the pages are cut again while they are photographed. That looks like the fault of `settled()` in Cicero's spec 003; the cause was not traced.

`sameSize` in `check.json` keeps its meaning, equal to the pixel. `diffPage` in `src/compare.ts` is not touched: it is a copy of testbench's, and comparing the common area is right for its other use.

**Why the size is judged after the crop.** `print-N.png` and the report's `print` size stay those of the whole printed page, as today. Only the verdict changes.

**Why the PDF stays after a failed check.** A refusal means the file would not be the document. A failed check means someone has to look, and the pictures are read against the file. The exit code already stops a script.

**What may change in documents that print right today.** The PDF of a document changes only where a running or fixed box shows an author's counter alone. The other changes are in the answers and in what is refused:

- A document whose pages lose, cut or repeat a word is refused, with the pin of the new Cicero. It printed under Chromium's printer, and under Caster where Caster did not see the loss. The release note says it first.
- A document with CSS that Cicero names gets new lines, and every print from the server a new header.
- `--check` passes a print with an appended form.
- `--check` can fail a page whose size was wrong all along. A4, Letter and a page of fractional height were not at risk where they were tried: Letter and 100 by 140.3 mm differ by one pixel under Caster and none under Chromium.
- A script that passes `caster.*` with `--printer chromium` is refused. The essay passes none.
- A client that reads `X-Beltype-Words` from a Chromium print finds no header. testbench was not read for this.
- An old `<name>.check/` goes away on a run without `--check`.

One existing test, *--flag reads owner.name=value against the owner's table*, asks for `caster.*` flags and Chromium together. Its Chromium half moves to a line of its own.

## B. The trial

**Where it lives.** In this repository, `scripts/trial.ts`. The command line pins every other package of the print chain, so it is where their agreement is a fact. common holds the floor and knows no dependant. The decisions repository holds no code.

**How it reuses `scripts/release.sh`.** That script already refuses a missing changelog heading, an existing tag, a version already on npm and a failing `prerelease`. It pushes to whatever `origin` is. So the trial runs it unchanged in a clone whose `origin` is an empty bare repository in the same scratch folder. `scripts/release-test.sh` in common does the same. A second list of checks would drift from the first.

For each checkout, in order:

1. Refuse uncommitted changes, print the commit, clone it to a scratch folder, point `origin` at the bare repository.
2. Add one `pnpm.overrides` entry for each candidate already packed, keyed by name **and version**: `"@beltype/cicero@0.1.18": "file:…/beltype-cicero-0.1.18.tgz"`. An entry answers that version alone, so a package that still pins 0.1.17 gets 0.1.17 from npm and is caught in step 3. An override keyed by name alone would hide it.
3. `pnpm install --no-frozen-lockfile`. Read the versions in `node_modules/.pnpm`. Refuse two versions of one `@beltype` package, or one that is not the candidate.
4. Commit in the clone and run `sh scripts/release.sh`.
5. Restore the manifest and `npm pack`.

The script and its test were written and run for this plan on toy packages, with no network, under pnpm 10.29.3. They are committed with it, as `scripts/trial.ts` and `scripts/trial-test.sh`. All six of the test's checks passed. **They have not been run on the real repositories.**

**The step before it, by hand.** The trial takes only committed versions, which is late to learn that Caster lacks a repair. Caster's development pin is Cicero 0.1.17, so a case that needs Cicero's repairs stays red there whatever Caster does. Such a case is marked `todo: 'next Cicero'`, in Caster and here. It runs, and its failure does not fail the suite (tried on Node 25.6: the run exits 0 and still prints the failure). It is never skipped, because a skipped case would not run in this step either. So, once the repairs are on the main branches, and before any npm version is written:

1. In a scratch clone of Cicero: `pnpm install && pnpm run build && npm pack`.
2. In a scratch clone of Caster: `"@beltype/cicero": "file:<the tarball>"` in `pnpm.overrides`, `pnpm install --no-frozen-lockfile`, `pnpm run build`, `pnpm test`, `CASTER_WRITER=forme pnpm test`, `npm pack`.
3. In a scratch clone of the command line: both tarballs in `pnpm.overrides`, the install, the change of `cutInPage` that asks `words()`, `pnpm test`, then the listed documents with `caster.writer` at each of its two values.
4. Back in the clone of Caster: `BELTYPE_CLI=<the clone of the command line, built> npm run identity -- check`. This check prints with the Cicero of the command line it is given. By default that is the checkout beside Caster, which still holds the published Cicero, so without the variable it proves nothing about the new one.

In both clones, read each `todo` case by name: a suite is green whether they pass or not.

*Step 4, tried with a trial build of Cicero's spec 003 put by hand into a private command line, and the corpus recorded again first:* one document of twenty moved, `cast-divided-row`. That is the kind of move to explain by a named repair and then record. The rest of Cicero's repairs were not in that build.

The override is keyed by name alone here, because main still carries the published version number. No script: it is run by hand once a round, and the trial covers the release.

**What it costs.** Every suite runs twice on the day of a train, once in the trial and once before its own tag, and once more in the step before. The time was not measured.

**What it does not do.** `release.sh` does not know whether a trial passed, because it is one file in every repository and a ruling governs its changes. The order is held by the task list and the record.

## C. The other repositories

**Cicero.** `"prerelease": "pnpm install --frozen-lockfile && pnpm run build && pnpm run check && pnpm test && pnpm run test:browser"`. `CLAUDE.md` says the browser suite is part of the release. When last run, on 24 December 2026, two of its 298 tests failed, both because `settled()` answers one step early. That repair lands first, or Cicero cannot be released.

**Caster.** The calls to `verapdf`, `qpdf`, `pyhanko` and `openssl` are written out in `pdf17`, `pdfa`, `olderTags`, `textAlpha`, `appended` and `pdfua`, and again in `scripts/compliance.ts`. Each turns a missing tool into `null`, and most tests then pass with a remark. One helper, `test/validators.ts`, exports `ran(t, command, args)`. It calls `spawnSync` and returns the run. Where the tool is missing or veraPDF wrote nothing, it does one of two things:

- under `CASTER_VALIDATORS=required`, which `prerelease` sets, it throws, naming the tool;
- otherwise it awaits a subtest that is skipped, `await t.test(command, { skip: 'verapdf is not on the path' })`, and returns `null`.

A plain `t.skip()` on the test itself would be worse than today. Node counts a test that was marked skipped and then fails an assertion as skipped, and the run exits 0 (tried on Node 25.6). These tests assert other things around the validator. The subtest must be awaited, or Node cancels it.

The call sites keep their own reading of the answer. `compliance.ts` counts a missing checker as a failure and exits 2 on a folder with no PDF.

**prosemirror-beltype.** It imports four names from `@beltype/cicero/internal/*`: `hasArgumentsOf`, `hasWordFor`, `askBox` and `liftRepeatedHeader`. `SPEC.md` XIII.5.1 promises none of them from one version to the next, and the peer range `^0.1.17` accepts any later 0.1. The range becomes exact. Its harness also reaches inside for `findSites` and `sheetReach`, which are already on the face, so those two imports only change their address.

*Proposed, for a ruling.* XIII.5.2 says a name a consumer needs is a request to widen `./fragmentation`. The first three answer one question for a view, which `:has()` arguments a box satisfies. The amendment would add `hasWordFor` to the `data-beltype` row of XIII.3, `hasArgumentsOf` to the `capture` row, and a row for `has-words` with `askBox`. `src/fragmentation.ts` re-exports them unchanged, and `test/faces.test.ts` already holds the table to the exports. `liftRepeatedHeader` was ruled off the face on 14 November 2026 and stays off, so the exact range stays too. Only putting all four on the face would let the range widen again.

## The order of the repairs

- **Cicero.** Three specs change the same files, so they take turns: 005 group A, then 003 step 1 (`settled()`), then 005 groups B and C, then 004 group C (which gives `notices`), then the rest of 003, then the rest of 004. Only the pin of common and the checklist, both in 004, run beside them. The new `prerelease` waits for 003 step 1. No version of Cicero is released with 003 in and group A of 004 not: in between, a numbered footer written before its rows counts on from page to page, and a numbered table can lose its last paragraph where 0.1.17 prints it.
- **Caster.** Three specs change the same files, so they take turns: 004 A to D, then 002, then 003 groups 1 and 2. In forme: 004 D, E and F, then 003 group 3. Then 004 G, which vendors the module once, then 003 group 4. Before all of them, the corpus is recorded again: `identity -- check` is red on main today (spec 004, plan). The validators of part C touch test files that all three specs edit, so they go before the first or after the last.

  Four repairs land before Caster prints Cicero's new pages, because those pages need them in many more places. A hidden picture is not painted (spec 003). The other three are in spec 002: the wrapper round a sliced box is stepped through, text that a box hides whole by its own `overflow` is not in the file, and the mark Caster puts on a first letter no longer breaks a sliced line. Spec 002 has one case more that only the new pages bring: two lines of a paragraph with a picture alone on the page between them (its task C9). The sections of `DESIGN.md` are S113 for spec 004, S114 for spec 002, S115 for spec 003.
- **forme.** Builds made before its tag are vendored into Caster for testing only. The module released is the one bundled from the tag, and it must be the same bytes as the last one tested. So the version, 0.2.0, is written before the last build that is tested, in three places: `Cargo.toml`, `Cargo.lock` and the changelog's heading. Tried: the same source built as 0.1.0 and as 0.2.0 gives the same `forme_bg.wasm`, byte for byte. `forme.js` differs in its first line, where `scripts/bundle-forme.js` writes the tag and the commit.
- **The command line.** Part A can be built at any time. Its cases marked (E) turn green only in the step before the trial, and are written as `todo: 'next Cicero'`. The question to `words()` goes in with the pin.

## The train

common stays at 0.1.3: what followed it is the release script and its test. The numbers below assume no other release comes first.

| Step | Repository | Version | Pins that move | Its checks |
|---|---|---|---|---|
| 1 | cicero | 0.1.18 | common 0.1.3 | `prerelease`: build, types, unit suite, browser suite |
| 2 | forme | 0.2.0, a tag only | none | `cargo test -- --include-ignored`, with qpdf and veraPDF, beside the Caster being released |
| 3 | caster | 0.2.17 | dev: cicero 0.1.18; `vendor/` bundled from forme's tag | `prerelease` with validators required; `npm run identity -- check` and `-- replay` |
| 4 | cli | 0.1.20 | cicero 0.1.18, caster 0.2.17; dev: specimens 0.1.2 | `prerelease`: build, types, suite, no AGPL |
| 5 | prosemirror-beltype | 0.1.6 | dev and peer: cicero 0.1.18, exact | `prerelease`: its browser suite, which compares its pages with the engine's own run |
| 6 | studio-app | not published | cicero 0.1.18, caster 0.2.17, prosemirror-beltype 0.1.6 | `npm run check`, before and after the pins move, and the two results compared |
| 7 | essay | not published | cli 0.1.20, common 0.1.3 (`pnpm run latest`) | `pnpm run check`, `pnpm test`, `pnpm run prove` and the reftests under both printers |

- Steps 1 to 5 are committed with their versions, headings and pins before the trial. Only the lockfiles wait: a lockfile can name a version only once it is on npm.
- forme is bundled into Caster **before** the trial, since the trial packs Caster. Its version is 0.2.0 because appended documents, the PDF 1.7 family and display list 8 arrived after 0.1.0.
- For each of steps 3, 4 and 5, once the version before it answers `npm view`: `pnpm install`, commit the lockfile, then `lockf -t 3600 /private/tmp/beltype-browser.lock sh scripts/release.sh`. Each version needs Egildo's yes.
- **prosemirror-beltype may need work of its own.** It fills pages with Cicero's functions. If a Cicero repair moves a cut, its comparison with the engine's run turns red in the trial. That is the moment to find out.
- The essay's page pictures are keyed by version, and none exists for this pair. `prove` therefore says `RED page N: no golden` for every page and exits 1, and what counts is that each claim is accepted and the page counts hold. The pictures are recorded again by Egildo's hand, after this step.

## Publishing: what npm says today

Read on 24 December 2026 in npm's documentation and GitHub's changelog.

- **The date has moved.** GitHub's notice of 14 December 2026 sets a target of **28 February 2027** for the end of direct publishing with tokens that bypass two-factor, and says npm will expire those that can publish directly. The notices of July and September, and npm's page on tokens, still say January 2027. No page gives a day in January.
- **Our own token ends first.** The release workflow says `beltype-ci` expires on **5 February 2027**. That is the real limit for this train, unless the token is renewed.
- **What remains after that**: trusted publishing; publishing by hand with two-factor; and staging, with a token that may stage and not publish.
- **How staging works.** `npm stage publish` uploads the version and asks for no second factor. A maintainer then approves it with two-factor, by `npm stage approve <stage-id>` or on npmjs.com. Until then nobody can install it. It needs npm 11.15 and Node 22.14; the workflow's Node 24 brings npm 11.21. A staged version takes its number, and a staged tag cannot be changed without rejecting it.
- **What it asks of the workflow.** `npm stage publish --provenance --access public` in place of `npm publish`, and a new token with the permission *Read and write (stage only)*. `id-token: write` stays, for the provenance.
- **What it asks of a train.** One approval for each package, one after the other. npm can approve many versions with one tap, but Caster's workflow installs Cicero from its lockfile, so Cicero has to be public before Caster's tag is pushed.
- **Trusted publishing** still drops a new registration that has not published within 2 days, which is why it was given up.

**Not confirmed**: that provenance written at staging is on the approved version; how long the security scan holds an approval; how an approval works with a passkey alone; the longest life of a stage-only token. The trial on common answers the first three.

Sources: [the notice of 14 December](https://blog.github.com/changelog/2026-12-14-npm-ending-bypass-2fa-direct-publishing-feb-28-2027-whats-next-ga/), [npm's plan for the next quarter](https://github.com/orgs/community/discussions/215216), [stage-only tokens](https://blog.github.com/changelog/2026-09-18-stage-only-npm-tokens-for-safer-automation/), [batch approval](https://blog.github.com/changelog/2026-11-30-npm-batch-approval-releases-for-staged-packages/), [staged publishing](https://docs.npmjs.com/staged-publishing), [`npm stage`](https://docs.npmjs.com/cli/v12/commands/npm-stage/), [access tokens](https://docs.npmjs.com/about-access-tokens), [trusted publishers](https://docs.npmjs.com/trusted-publishers).

**The trial on common** releases 0.1.4 with no change to its code. No package pins it, so nothing installs it and the command line has nothing to prove. The next train moves every pin to it, and `scripts/trial.ts` then learns common's folder, `packages/common`.
