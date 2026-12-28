# Spec 001: the command line's repairs and the release train

**Why.** The command line is the first place where Cicero, Caster and common meet as users get them, and today they meet there only after all three are published. A version on npm cannot be reused, so a break between them costs another patch of every package above it. One such break is already out. Cicero 0.1.17 pins common 0.1.2 and the command line pins 0.1.3, so two copies are installed, and `POST /print` with a misspelled `cicero.*` flag is answered as a failure of the server (500) instead of a bad request (400).

Some of the command line's own reports are also untrue, or missing. CSS that Cicero cannot honour is dropped without a word. A document whose pages lose a word prints under Chromium's printer, which reports success. `--check` passes a printed page of the wrong size. A refused run leaves an earlier report that says everything passed. Chromium's printer reports "0 words" and takes Caster's flags without using them.

**Rulings.** Egildo, 24 December 2026, unless a line gives another day:

- The next release is repairs only (*repairs are released before features*).
- CSS that is not supported and leaves the words right is named in the report, and the print goes on (*css that prints the wrong words is refused by name*).
- Cicero counts its own words: a lost, cut or repeated word is named, and the print is refused. Where the count cannot tell, the print goes on and says so (*the engine counts its own words*, decided 26 December 2026).
- Before a release, Cicero's browser suite runs, a missing validator fails instead of passing, and the packed candidates are tried inside the command line before anything is published (*a release proves its dependants first*).
- The repairs are published before npm closes direct publishing. Staged publishing is tried on common in early January (*a release is staged and tapped*).

This repository has no `SPEC.md` and no constitution. Its rules are its README and `CLAUDE.md`, and this is its first spec. Part C asks for small changes in the other repositories. They are written here because they serve one train.

## Requirements

### A. What the command line reports

1. **What Cicero could not honour is in the report, under both printers.** The command line prints each sentence of the run's `notices` once. The server logs each one and gives their number in a header, `X-Beltype-Notices`, for every customer of a mail merge too. Today the sentences would reach only the browser's console, which nobody sees. The sentences of `words().doubts` join the same list. A sentence of `words().faults` refuses the print, under both printers, and is the message of the refusal.
2. **A running footer that shows only an author's counter shows each page's own value.** Today `Annex 0` prints on every page. The command line's half is to have Cicero rewrite the style sheets before Caster prepares the document. Caster's half is in its spec 002.
3. **`--check` does not compare an appended form with its preview.** The screen shows one picture of the form, and the file holds the form itself. The body's pages are compared, their number included, and the report says how many pages were not. Today a sound print fails.
4. **A printed page of another size fails `--check`.** After a page grown by bleed and print marks has been cropped to its trim, its width and height are each within one pixel of the presented page. If not, the page fails, and the message gives both sizes. One pixel is allowed because the screenshot rounds a fractional height down and mupdf rounds it up: Letter reads 816 by 1055 on screen and 816 by 1056 in Caster's file.
5. **A page is cropped only when it grew alike on all four sides**, within two pixels. That is how Caster grows a page for marks. A page wider on one side only is a page of another size.
6. **A report belongs to the print beside it.** A run removes `<name>.check/` when it removes the earlier PDF, before anything can refuse, with or without `--check`. It removes the folder only if it holds a `check.json`.
7. **A print that fails its check keeps its PDF.** The run exits 1. The file stays because the report's pictures are read against it. The README says so.
8. **What was not measured is not reported as zero.** Under `--printer chromium` the closing line gives pages and time and no word count. The server leaves out `X-Beltype-Words`, `X-Beltype-Warnings` and `X-Beltype-Deferred`, as it already leaves out `X-Beltype-Standard`. The notices are Cicero's, so their header stays.
9. **A `caster.*` flag under `--printer chromium` is refused by name**, on the command line and in the server (400). `CLAUDE.md` already has the rule: every request is answered or refused by name.
10. **A misspelled flag of any package is a bad request**: 400 from the server, one sentence on the command line. The cause today is the second copy of common, so the repair is the pin (requirement 12), and a test holds it.
11. **The README says what the code does.** The server hands the display list to the warm forme worker only under `caster.writer=forme`. The default writer is Caster's TypeScript one.

**11a. A document whose pages lose, cut or repeat a word is not printed.** The command line asks Cicero's `words()` once the pages are at rest, and refuses with its sentences: exit 1, and in the server the answer of every other refused print. Cicero has made the pages and does not refuse them: it is the print that is refused. Today a table of twenty rows with its caption at the bottom, cut by a page, is refused by Caster because rows are repeated. Chromium's printer prints it without the caption and reports success.

### B. The train

12. **One copy of each `@beltype` package.** Cicero's spec 004 moves its pin of common to 0.1.3. The command line's development pin of specimens moves to 0.1.2, because 0.1.1 brings common 0.1.2 with it.
13. **Caster and the command line meet Cicero's repairs before any version is written.** Cicero is packed from its main branch and put into scratch clones of both, and their suites and the documents of this round run there under both writers. The module of forme inside that Caster already carries its new version, and Caster's identity check runs there with the new Cicero. A failure is a repair still owed.
14. **One trial before a train.** `node scripts/trial.ts`, in this repository, tries the next versions of Cicero, Caster, the command line and prosemirror-beltype together. It works on scratch clones, in the train's order. Each clone takes the candidates before it as packed tarballs and goes through its own `scripts/release.sh` against a local bare repository. The trial publishes nothing, pushes nothing and writes to no checkout.
15. **The trial refuses two versions of any `@beltype` package**, and a tree that holds an older version than the candidate. It names the package and both versions. It never rewrites a pin, because a forgotten pin is what it is there to find.
16. **No version of a train is published before the trial of the whole train has passed.**

### C. What each repository checks before its tag

17. **Cicero is not released on a red browser suite.** Its `prerelease` runs `pnpm run test:browser` after the build. Cicero is then released, like the others whose suite starts a browser, under the browser lock.
18. **A check that did not run is never reported as passed.** Where `verapdf`, `qpdf`, `pyhanko` or `openssl` is missing, or veraPDF answers nothing, a plain `pnpm test` in Caster lists that check as skipped, by the tool's name, and the rest of the test still counts. In Caster's `prerelease` the test fails and names the tool. `pnpm run compliance` always requires them, and refuses a folder with no PDF in it.
19. **A lockfile that disagrees with `package.json` stops the release before the tag.** The `prerelease` of Cicero, Caster, the command line and prosemirror-beltype begins with `pnpm install --frozen-lockfile`. Today only the workflow finds such a lockfile, after the tag is public, and the suite may have run on the old packages.
20. **prosemirror-beltype accepts exactly the Cicero it was proved on** for as long as it imports a name Cicero does not promise. Its peer range becomes the exact version.
21. **The forme inside Caster has a version.** The version is written before the last module that is tested is built. forme is tagged at that commit before the module of the release is bundled. `scripts/bundle-forme.js` already writes the tag it finds.
22. **Caster's README and `CLAUDE.md` name files, hosts and pins that exist.** Counts and versions that `package.json` or the folder already state are removed.

## Out of scope

- Any feature, forme as the default writer among them.
- testbench and specimens. Their work is on unmerged branches, and they keep the versions they pin.
- Common in the trial. No version of common moves in this train.
- Widening Cicero's `./fragmentation` face (`SPEC.md` XIII.3, XIII.5.2). The exact peer range closes the fault without it. The proposal is in the plan and waits for a ruling.
- Moving every package to staged publishing. The trial on common decides that.
