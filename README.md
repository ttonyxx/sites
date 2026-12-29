# sites

Random ideas, each one a small self-contained website.

**Every top-level folder is its own site**, published at:

```
https://tonyxin.com/sites/<folder>/
```

| Site | URL | What it is |
| --- | --- | --- |
| [`boulder-atlas`](boulder-atlas) | [tonyxin.com/sites/boulder-atlas](https://tonyxin.com/sites/boulder-atlas/) | **Boulder Atlas**: an offline-first map of bouldering areas, starting with Bishop: every problem, beta videos, your live location, saved climbs, boulders drawn to scale |
| [`training`](training) | [tonyxin.com/sites/training](https://tonyxin.com/sites/training/) | **Climb Plan**: an 18-week bouldering plan for the Tension Board and rock. Shows the next session, times hangs and rests, logs sets and boulders, and picks the next weights. Works offline; signing in with Google keeps one log on every device |
| [`pirates`](pirates) | [tonyxin.com/sites/pirates](https://tonyxin.com/sites/pirates/) | **Pirates Blitz**: an arcade trainer for the anagram-stealing word game Pirates |
| [`sleep-when-done`](sleep-when-done) | [tonyxin.com/sites/sleep-when-done](https://tonyxin.com/sites/sleep-when-done/) | Close your MacBook while Claude Code works: sessions finish, then it sleeps. The page hosts the script and agent install instructions. |

Not every folder is a website. [`tv-window`](tv-window) is a custom Roku channel (a live-sky clock and weather
dashboard) for the living-room TV. It has no `index.html` or top-level `package.json`, so the site build skips it.

## How publishing works

`tonyxin.com` is served by GitHub Pages from the `TtonyxX.github.io` user site.
GitHub Pages serves any *project* repo with Pages enabled at `tonyxin.com/<repo>/`,
so this repo (`sites`) is served at `tonyxin.com/sites/`.

On every push to `main`, [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) runs
[`scripts/build-sites.mjs`](scripts/build-sites.mjs), which:

1. Finds every top-level folder that isn't hidden (`.`), private (`_`), or tooling (`scripts`, `node_modules`).
2. Builds it:
   - **Node project** (has `package.json` with a `build` script): runs `npm ci`, `npm run check --if-present`,
     then `npm run build` with `SITE_BASE_PATH=/sites/<folder>` in the environment. The output folder
     (`out/`, `dist/`, or `build/`) is published.
   - **Plain static folder** (has `index.html`): published as-is.
3. Writes everything to `_site/<folder>/`, plus an index page for `tonyxin.com/sites/`.
4. Uploads `_site/` to GitHub Pages.

## Adding a new site

1. Create a folder: `mkdir my-idea`.
2. Either drop an `index.html` in it, or create a Node project whose `build` script emits static files.
   Frameworks need to know they live under a sub-path: read `process.env.SITE_BASE_PATH`
   (it defaults to `/sites/<folder>`). For Next.js that means `output: "export"` and `basePath`.
3. Optional: add `site.json` with `{ "title": "...", "description": "..." }` for the index page
   (add `"unlisted": true` to keep a folder, such as a redirect stub, off the index).
4. Merge to `main`. It's live a minute later.

For day-to-day work, use each site's own dev server (see its README). To build everything
the same way CI does and preview it under `/sites/` like production:

```bash
node scripts/build-sites.mjs && node scripts/preview.mjs   # http://localhost:4173/sites/
```
