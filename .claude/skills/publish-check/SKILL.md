---
name: publish-check
description: Build Morning Laps, run the full lab, and say whether this exact index.html may be published. Use before every publish, or when Tyson asks if a version is ready.
---

# Publish check

This skill checks only. It never publishes, commits or pushes. The rules are in `CLAUDE.md` ("Before every publish");
if this file and `CLAUDE.md` disagree, `CLAUDE.md` wins.

1. If `node_modules/` is missing, run `npm ci`.
2. Run `node build.js`.
3. Run `npm test` in the background, with no `--only`, `--skip` or `--engine`. Wait for it to finish.
4. Run the check below from the repository root, even if the lab printed PASS. It proves that the lab passed for the
   `index.html` that is on disk now.

   ```
   node -e '
   const fs = require("fs"), sha = require("crypto").createHash("sha256").update(fs.readFileSync("index.html")).digest("hex");
   let r = {}; try { r = JSON.parse(fs.readFileSync(".lab/last-run.json", "utf8")); } catch (e) {}
   const ok = r.pass === true && r.page === sha;
   console.log(ok ? "READY " + sha : "NOT READY: " + (!r.page ? "no lab result" : r.page !== sha ? "the lab tested a different page" : "failed " + JSON.stringify(r.failed) + ", not run " + JSON.stringify(r.missing)));
   process.exit(ok ? 0 : 1);'
   ```

5. Report READY or NOT READY first, then the page's sha256, the summary for each engine, and every failure with its
   suite, check name and error. List any re-recorded steps, and any flaky check under the flaky rule in `CLAUDE.md`.

If anything fails, stop and report it. Do not skip, disable or loosen a check. Do not fix the app as part of this
skill unless Tyson asked for that too.
