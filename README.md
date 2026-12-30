# beltype

The BelType command line. It prints a finished HTML document to PDF: Cicero cuts the document into pages in the browser, and Caster prints the pages Cicero presented. There are two printers: Caster, the default, and Chromium's own print (`--printer chromium`), which prints the same pages Cicero presented. Under Caster the run needs only Playwright's bare headless shell.

```bash
beltype print paper/index.html            # writes paper/index.pdf
beltype print paper/index.html -o paper.pdf
beltype print paper/index.html --printer chromium --check --trace trace.json
beltype serve                             # the same, behind HTTP: see below
```

## Flags

One shape across BelType: every package declares a table of name, accepted values and default (`@beltype/common/flags`), and `--flag <owner>.<name>=<value>`, repeatable, sets a row of any of them. `beltype print --help` lists the tables. A value outside a row, or a name no table holds, is refused by name. The defaults reproduce the previous behaviour exactly.

```bash
beltype print paper/index.html --flag caster.shaper=fontkit --flag cicero.composed=true
```

- `--printer caster|chromium`: who prints the pages Cicero presented. Chromium prints them one sheet to a page; it refuses, naming `--printer caster`, when the pages are not all one size, and a `caster.*` flag beside it is refused by name, since Caster does not print there. Its closing line gives the pages and the time and no word count: nothing counted them.
- `--trace <file.json>`: where the run's time went. `process` is node's clock around each step (launch, context, load, cut, print, transfer, close, write), `cicero` is Cicero's own `performance.measure` entries, `caster` is Caster's report (`ms` per stage and `timing`; `null` under Chromium), with the versions and the resolved flags. It is written even when the run refuses, with the step that refused.
- `--check` and `--check=report` (need `npm install mupdf@1.28.1`: mupdf is under the AGPL-3.0, so this package does not bring it): the PDF compared with the pages Cicero presented in the same run. Each presented page is screenshotted at 96 dpi, the PDF is rasterised at 96 dpi and the pairs are diffed into `<name>.check/` (`screen-N.png`, `print-N.png`, `diff-N.png`, `check.json`), with a share of differing pixels per page, its worst tile, whether it passes, and a mean. It is the proof that the printer drew what the engine cut, not a proof against an outside oracle: Caster's acceptance suite for the cast road is that. Under `--check` a page over 3.5 % differing, a page of another size, or a page count that differs between screen and print, fails the run with one line a page (`check page 2 fails: 25.70% differ, over 3.5%; <name>.check/diff-2.png`); `--check=report` writes the same report and never fails. A page is of the same size within one pixel each way, after a bleed and print marks, which grow it alike on its four sides, are cut from it (`check page 1 fails: the print is 660x1123 and the screen 794x1123`). The pages of an appended document (`data-print="append"`) are not compared, because the screen shows a picture of the first one: a line says how many. A print that fails its check keeps its PDF, since the pictures are read against it; the exit code is 1. A run takes away the `<name>.check/` of the print it replaces. It tolerates one pixel of slip, because the screen's pages sit at fractional heights (A4 is 1122.52 px) and Skia and mupdf shade letter edges differently; a text page still reads 0.3 to 1.8 %, so a small defect (a 120 by 30 px block is 0.4 % of an A4 page) passes the share. The diff is also read in 24 px tiles, and a page whose worst tile differs over 40 % fails (`check page 1 fails: tile at (48, 168) differs 58%, over the 40% floor for a picture page; <name>.check/diff-1.png`); `check.json` carries each page's worst tile, where it is, and its kind, `text` or `picture` (an image, a canvas, an SVG, a background image, a blend, a filter, a shadow or an opacity on the page). A print grown round its page by a bleed and print marks is cropped to the page first, which sits at the PDF's origin. A tile over the floor is excused where Caster's report confessed a region over it, a transform or a guess (`black-text`, `cmyk-image`, `undecodable-image`, `raster-shadow`, `blend`, `opacity` and the rest), and the page's line names the confession (`worst tile 44% at (48, 72) excused by black-text on h1[0]`); a tile straddling a region's edge is excused only when its part outside, on its own, is under the floor, and the share is never excused. Excusing needs a Caster whose report carries `confessions`, as every Caster since 0.2.4 does; under a Caster that confesses nothing, nothing is excused.
- `--no-sandbox`: launch Chromium without its sandbox. By default it runs in it; a container that runs as root needs this, since Chromium will not start sandboxed as root. Give the container a user of its own instead where you can.
- `SOURCE_DATE_EPOCH=<seconds>` (an environment variable, not a flag): the moment the file says it was made, whole seconds since 1970 as the reproducible-builds convention has it. Set, the file's `/CreationDate` and `/ModDate` are that instant and the same document printed twice gives the same bytes; unset, they are the wall clock.

**A document whose pages lose a word is not printed**, under either printer. Cicero counts the words of the pages it made: one that is whole on no page, or on more than one, is named, and the run exits 1 with no file (`422` from the server). Every word a reader would see if the page had no foot and no right edge must be whole on a page. A box that clips a word means that the author wanted it left out. Where the count cannot tell, a `notice:` names the word and the print goes on.

What the document's CSS asks for and the pages do not do is said once, in a line that begins `notice:`, under either printer, and the print goes on.

The document is plain HTML, CSS and the files beside it. The run answers every request from the document's folder, on a made-up `.invalid` address, and refuses anything else by name: a document that asks for a file it does not have, or for anything on a network, prints nothing. Fonts must be declared with `@font-face` and their files, because Caster embeds every face it draws.

## beltype serve

`beltype serve` is `beltype print` behind an HTTP door, in Gotenberg's shape: one Chromium kept warm, so a print skips the browser's launch. Under `caster.writer=forme` every document's page hands its display list to one forme kept warm in a shared worker, so a print skips forme's cold first write too; the default writer is Caster's own, which runs in the document's page. A print is still `beltype print`'s: Cicero cuts and Caster prints in the document's own page, answered from the files it was posted with.

```bash
beltype serve --port 3000
curl -F index.html=@index.html -F paper.css=@paper.css -F fonts/a.woff2=@fonts/a.woff2 -F caster.writer=forme http://127.0.0.1:3000/print -o out.pdf
```

- `POST /print`, `multipart/form-data`. `index.html` is required; every other file keeps its form field name as its path relative to the document (`fonts/a.woff2`), plain segments with `/` separators, never absolute and never `..`. A field that is not a file is a flag, `<owner>.<name>` = value (`caster.writer=forme`, `cicero.…`); `beltype.check` is refused. A field `created` (an ISO 8601 instant) fixes the file's dates, else `SOURCE_DATE_EPOCH`, else the clock. The answer is `200 application/pdf` with `X-Beltype-Pages`, `X-Beltype-Notices` (how many things the document's CSS asks for and the pages do not do; the log has the sentences), `X-Beltype-Words`, `X-Beltype-Warnings` (the count), `X-Beltype-Deferred` (the count of Caster's deferrals) and `X-Beltype-Standard`, what the file claims as Caster reports it: `pdf-2.0; pdf-ua-2`, with `; pdf-a-4` after it under an archival claim (`pdf-2.0; pdf-ua-2; pdf-a-4`, or `pdf-2.0; pdf-a-4` under `caster.standard=a-4` alone), the version first and each claim the file keeps in the PDF 1.7 family (`pdf-1.7; pdf-ua-1; pdf-a-2a` under `caster.standard=ua-1,a-2a`, `pdf-1.7` alone under `caster.standard=pdf-1.7`), or `pdf-2.0` alone under `caster.standard=none` or where Caster guessed a tag and withdrew the one claim asked for (a print under `beltype.printer=chromium` is Chromium's own file, which Caster never saw: it carries the pages and the notices and none of the others); `422` with `beltype print`'s sentence where the document is refused (a file it asked for and was not given, among them); `400` for a bad request; `413` over the upload limit; `504` over the time limit; `500` otherwise, after which the browser is restarted.
- Every `200` of `POST /print` and `POST /templates/<id>/print` carries `Server-Timing` (HTTP's standard header): the print's steps in milliseconds, one metric a step, `name;dur=<ms>` to a tenth, in time's order. First `road;desc="…"`, the road the print took (`kept`, `fresh`, `merge seated`, `merge kept` or `merge fresh`), and with more than one worker `worker;desc="<n>"`, counted from 1. Then `read` (the request's body read and parsed), `queue` (the wait for its worker's turn, a restart of its browser included), the print's own steps as the log line names them, `folder` (the posted files written to disk), `page`, `load`, `merge`, `cut`, `print`, `close`, each only where the road takes it, and last `total`, from the request's arrival to the answer's head. After `print` come its parts, each inside it: `print-ready` (Caster's module and the writer's port), `print-settled` (the wait for Cicero's `settled()`), Caster's stages as `caster-<stage>` (`caster-adapt`, `caster-capabilities`, `caster-frame`, `caster-geometry`, `caster-fonts`, `caster-walk`, `caster-measure`, `caster-rasters`, `caster-images`, `caster-emit`, as Caster's report names them), `caster-rest` (Caster's `print()` beyond its stages), `print-encode` (the bytes to base64 in the page), `print-cross` (the `evaluate` call beyond the page's own time), `print-decode` (base64 to bytes in node) and `print-rest`, so the parts sum to `print`. `print-encode`, `print-cross` and `print-decode` together are what `beltype print --trace` calls `transfer`. Under `beltype.printer=chromium` `print` has no parts. These names are kept stable: the testbench reads them.
- `GET /health`: `{ "status": "up", "chromium": …, "prints": …, "queued": …, "workers": … }`, or `503` with `"status": "restarting"` while no worker can take a print because every browser is starting again.
- `--workers 1`: how many prints run at once, each in a worker of its own: a browser, its kept page and the template seated on it. A print goes to the worker with the least waiting, and a customer of a template to one that already has it seated where two wait alike. The workers' restarts are spread, so the server slows and does not stop. A print keeps about 1.2 CPUs busy, so more workers than the machine has CPUs gain nothing, and each worker is a browser's memory more. The default is one, which is the server as it was.
- `--merge-road seated`: how much of the customer before a mail merge's customer finds, one of three. `seated`, the default: the same page, with the template written anew as its document for every customer, so nothing of the customer before's document is left and the modules, the faces and the warm writer stay. `kept`: the same page, with only the top-level boxes that changed replaced, and the template seated again when a customer changes the shape of the body; it was the default until 0.1.16 and is 47 ms a bill cheaper (measured 2026-11-18 on the bill specimen: 279 ms a bill against 326, and 578 bills a minute against 480 with three workers). `fresh`: a page of the customer's own, closed after, so nothing is shared at all, at twice the time of `seated` (654 ms, 222 bills a minute). The PDF is byte for byte the same on all three for a template like the bill. **What `kept` does not hold**: a box no customer changes is not made again, so a value the printer wrote into it for the customer before stays: a page number read there with `target-counter()`, as in a table of contents, or a counter that boxes before it move. Measured 2026-11-18: such a line printed the page of the customer before. `Server-Timing` names the road taken: `merge seated`, `merge kept` or `merge fresh`.
- `--keep-fonts`: under `caster.writer=forme`, each worker's writer keeps the font programs and pictures it has been handed, by the SHA-256 that names them, and a later print sends only what the writer says it lacks. A font is checked against its name when it arrives and not again, where without the flag it crosses and is checked on every print. The file is byte for byte the same either way. The writer keeps at most 32 MiB, the least recently used forgotten first. Off unless given.
- `--host 127.0.0.1`, `--port 3000`, `--max-upload 50` (MB), `--timeout 60` (seconds per print), `--restart-after 100` (prints before a worker's browser is restarted), `--allowed-hosts <name[:port],…>` (the `Host` values it answers besides the bound address; a name with no port is that name on any port), `--no-sandbox` (as `beltype print`'s).
- A request whose `Host` is not the bound address and port, or whose `Origin` is another page's, is refused with `403` before its body is read, since any page in a browser can post a form without asking first. Bound to `0.0.0.0` or `::`, the server cannot know the name it is reached by, so it answers only the names `--allowed-hosts` lists, and without the list it refuses to start: `beltype serve --host 0.0.0.0 --port 3000 --allowed-hosts beltype-serve:3000`, for a container its neighbours reach as `beltype-serve`. On a loopback bind the list is accepted and not needed.
- Why a list: a page in your browser can make a name it controls resolve to your machine (DNS rebinding), and its requests then arrive from its own origin under its own `Host`, so the `Origin` check alone passes them. Only a server that knows which names it answers can refuse them, and on a wildcard bind only you can tell it.
- A document whose text, its JSON-LD data blocks (`<script type="application/ld+json">`, which never run) aside, holds no `<script`, `<iframe`, `<object`, `<embed`, `<frame`, `<portal`, `javascript:` or `on…=` attribute is printed on one kept page, re-seated for each print as Caster's kept frame is (`document.open()` keeps the realm, so Caster's registry and the companions' modules stay warm); any other document gets a page of its own, because a script's timers, listeners and globals would outlive it on a kept `Window`. A document that serves other bytes at a font address the kept page has already loaded gets a new kept page, since Chromium keeps the first face it measured for a URL across `document.open()`. The log line of each print names the road (`road kept` or `road fresh`) and the time of every step. A print that fails or times out closes the kept page.
- `POST /templates`: a mail merge's template, the same form as `/print`, once. It answers `201` and `{ "template": "<id>" }`; uploading the same files and flags again is the same id. A template has a data block (`<script type="application/ld+json">`) and no script of its own. The server keeps the last sixteen.
- `POST /templates/<id>/print`: one customer as JSON, `{ "values": { … }, "rows": { "<table>": [ { … } ] }, "created": "…" }`. `values` are set on the document's item, `rows` fill each `<template data-repeat>` of that name, and a cell is a string or, for a typed column, `{ "value": 7398.4, "text": "7.398,4" }`. It answers what `/print` answers. The merge runs in the tab with `prosemirror-stores`, on the same page for every customer, where the template is written anew as the page's document each time (`--merge-road` chooses another road), and the PDF is the one `/print` makes of the same merged document.
- One print runs at a time in each worker; the others wait their turn. After every start the server prints a built-in document twice under forme (the log shows both writes), so the first request is warm.
- It binds `127.0.0.1` unless `--host` says otherwise, and a page's own requests reach no network: a document that asks for anything it was not posted is refused by name, as in `beltype print`. The limit: a document's dedicated or shared worker passes no route, so what a worker fetches is not refused. The built-in warm-up document ships one font, Source Sans 3 (SIL OFL), in `assets/warmup/`.

## The sample

`paper`, from [`@beltype/specimens`](https://codeberg.org/BelType/specimens), is a short scientific article on A4 (its data are invented). It exercises what a paged document needs:

- the page box, with margins and an `@page :first` that withholds the margin boxes on the title page;
- margin boxes: a running title and a running section from named strings (`string-set`), and the folio from `counter(page)`;
- numbered sections, figures and tables from author counters;
- cross-references by number (`target-counter(…, figure)`) and by page (`target-counter(…, page)`);
- a table with tabular figures, and a figure drawn in SVG;
- `break-after: avoid` on headings and `break-inside: avoid` on figures;
- `hyphens: auto`, the hyphen drawn where Blink breaks and extracted as a soft hyphen.

Its fonts, Source Serif 4 and Source Sans 3, are under the SIL Open Font License, with their licences in the specimen's `fonts/`. A change to it is made in the specimens repository, and the pin here moves.

## What is not printed yet

Found while writing the sample, and left out of it until the companions print it:

- Content standing directly in `<body>` that is not a block: text with no element around it, an inline-level element such as an `<svg>` or an `<img>` with no block around it, and a box with `display: contents`. The print is refused by name under both printers, saying what was found. Put it inside a block (a `<p>`, a `<figure>`), or give the element `display: block`. A `<br>` between two blocks is passed over.

## Requirements

Node 22.1 or later (the executable turns on Node's compile cache, which 22.1 added), and Playwright's headless shell for `playwright-core` 1.63.0:

```bash
npx playwright-core@1.63.0 install chromium-headless-shell
```

The companions come from npm, pinned exactly: `@beltype/cicero` 0.1.18, `@beltype/caster` 0.2.18 and `@beltype/common` 0.1.3.

The package is a binary, not a module: it has no `exports` map and ships no typings, so `import '@beltype/cli'` is not a supported road until a consumer asks for one.

## Working on it

```bash
pnpm install
pnpm run check    # tsc over src and test, strict
pnpm test         # prints the specimen under each printer, and reads the files back with mupdf
pnpm run build    # dist/, which the beltype command runs
node scripts/trial.ts   # before a train of releases: the next Cicero, Caster, command line and prosemirror-beltype, tried together in scratch clones
sh scripts/trial-test.sh   # the trial's own test, on toy repositories
```

The trial runs each repository's `scripts/release.sh`, and so its browser suite, against a local bare repository. It publishes nothing, pushes nothing and writes to no checkout.
