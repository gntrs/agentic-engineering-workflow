# debugging doctrine

part of `playbook`. the method: reproduce, split the symptom, test reality, fix the root, prove it on the real app (pstack's `bug-fix` playbook and `principle-fix-root-causes` when installed). these are the traps that cost real time.

## learned the hard way

- **check the deploy first.** hours of "the fix did not work" can be a dead deploy hook serving week-old code.
- **curl the dependency with the real key,** a call that only reads, before blaming the code. a dead api key, a key owned by the wrong account, a model rejecting a language: all found this way.
- **a log line that says "retrying with default" is a bug report.** read the logs the user pastes.
- **run the baseline** before blaming your change. an intermittent bug was often there before.
- **`npm run build` beside a running `next dev` freezes that dev server, silently.** both write `.next`: server components stop recompiling while css hot reload keeps working. tell: `find .next -newermt "-15 minutes"` returns nothing after an edit, and `.next` holds a production `BUILD_ID`. fix: restart the dev server. `ps -o ppid= -p <pid>` of 1 means nobody is watching that terminal.
- **a changed env var does nothing until a redeploy:** a deployment keeps the values it was built with. check the newest deployment postdates the edit before believing any env test (and a wrong value has not landed if nothing deployed since). narrowing a variable's scope in a host dashboard moves it, leaving the other environments with none: add a second row, then narrow.
- **a service worker can serve an old build** and cancel server checks (auth, redirects) on paths it already serves. date a screenshot against copy changed in the last push before fixing what it shows, and expose the running commit (a `/version.json`) so anyone can check.
- **a fresh clone has no `node_modules`**, so every npm script dies as "command not found". install from the lockfile first (the installer's optional `--with-hooks` does it before a command that needs them).
- **a file in a cloud synced folder can be evicted:** a read returns `EDEADLK` and looks like a fault in whatever library imported lazily. a minute at 0% cpu on an import is a blocked read.
- **a packaged app is not its binary run from a terminal.** the terminal lends its privacy grants. launch it the way a person does.
- **absolute paths in repo scripts break on the next machine.** keep them relative or detected.

## browser traps

- **a hidden tab runs no frames.** an agent's tab is usually not frontmost: `document.hidden` is true, `requestAnimationFrame` delivers nothing, ResizeObserver never fires, transitions never advance, yet screenshots work and can show a stale composite. check `document.hidden` and count frames in the same call; static geometry (`getBoundingClientRect`, computed styles) is still trustworthy. headless playwright at real device sizes runs frames normally.
- **`scrollTo` can stop dispatching scroll events** in a tab driven hard over CDP. register a control listener before believing a negative.
- **a heavy page (WebGL, many iframes) can wedge the renderer**, and every evaluate times out. retrying does not clear it, a fresh tab does.
- **narrow widths:** measure inside an exact size iframe or a headless browser at that size, never by resizing the window (RULES.md, proof).
- **kill a test browser only by its own pid or temp profile.** matching the app name or binary path kills the user's own browser.

## verifying front end work with no browser

the fallback to `design`'s sweep.

- arithmetic against the tokens is evidence, labelled derived. presenting it as a rendered measurement is not.
- **assets can be measured for real** with an image library already in the repo (`sharp` or the like): lit bounding box, exact-black coverage, contrast ratios.
- **grep the compiled css:** `curl` the page, pull the css chunk out of the html, grep the rule. it catches a rule that never fires, a value the minifier rewrote, a change that never reached the build.

## a command for the user to run

sql or a shell command the user runs themselves: one paste, in a file in the repo's gitignored `.claude/sql/` (`.claude/run/` for shell), `<date>-<topic>.sql`, one per change, never the brain: it can carry real rows. first line a comment, reads or writes, and what. safe to run twice. it ends with a query that shows the result. open it (`open` on mac, `xdg-open` on linux, `start` on windows).
