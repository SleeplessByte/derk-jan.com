# Local development

## The dev server

- `pnpm dev` serves http://localhost:4321. Astro does not start a second dev server in the same project, so use the one that runs. Do not stop or replace it without asking.
- Restart it after a change to `netlify.toml`, which is only read at the start.
- Astro restarts itself when `astro.config.mjs` changes, but not when a file that the config imports changes, such as a remark plugin. `touch astro.config.mjs` makes it reload.
- After a change to the ingredient names in `i18n/`, recipes can come out empty, because the remark plugin still has the old names. Save `astro.config.mjs`, and the dev server restarts itself.
- An action can keep using an old version of a file that it imports. Save `src/actions/index.ts` to load it again.
- `MissingBlobsEnvironmentError`: the old Netlify emulation removed the blobs context of the new one. A [patch](../patches/@netlify__vite-plugin@3.0.1.patch) prevents this when Astro restarts. The error can still appear after `node_modules` changes; then restart the dev server by hand.
- `504 (Outdated Optimize Dep)`: Vite found a new dependency on the first visit, and the scripts of that page do not run. Reload, and add the dependency to `optimizeDeps.include` in [`astro.config.mjs`](../astro.config.mjs).
- The local database is in `.netlify/db`, and only one process can open it. Scripts use the connection of the dev server when that runs. After a change to a migration that was applied, delete that folder and restart the dev server.

## Building

- `pnpm build` also runs the type checker, so a type error stops the deploy.
- On Windows, only administrators may create symbolic links, and the Netlify adapter needs them. A [patch](../patches/@astrojs__internal-helpers@0.13.2.patch) makes a junction or a copy instead.
- Both patches belong to an exact version. When pnpm reports that a patch no longer applies, check whether the new version still needs it.
- To check a build while the dev server runs, serve `dist/` with a static server on another port.

## Formatting and linting

- Use `pnpm format <files>` and `pnpm lint [files]`. Many older files are not formatted yet, so format only the files you edit.
- `pnpm lint` still reports old problems outside the prototypes, events and recipes.
- The files under "Broken on purpose" in [`eslint.config.js`](../eslint.config.js) are examples of bad accessibility. Do not fix them, and ask before you add one.
- The accessibility rules come from the fork `eslint-plugin-jsx-a11y-x`, because the original does not support ESLint 10.

## Git worktrees

Never link a worktree's `node_modules` to the main one: when you remove the worktree, the main `node_modules` breaks. Run `pnpm install --offline` in the worktree instead. To repair the main one, run `pnpm install --offline --frozen-lockfile` and restart the dev server.

## Checking in a browser

[`src/tools/cdp.mjs`](../src/tools/cdp.mjs) drives headless Chrome for screenshots, videos and checks. Keep the scripts that use it, and their output, outside the repository.

- CSS `zoom` on the root element (0.9, 1.25) reproduces bugs at the browser zoom levels that many Windows users have.
- `Page.addScriptToEvaluateOnNewDocument` can override `Date`, or stub `navigator.share`.
- `Emulation.setCPUThrottlingRate` tests how animations behave on slow devices.
- The `Fetch` domain can serve a broken file, to test errors.
- `Target.createTarget` opens a second tab, which hides the page, as when a visitor switches tabs.
- `launch({ scrollbars: true })` shows classic scrollbars, to find layout shifts.

Pitfalls:

- The `clip` of `shot()` is in document coordinates: add `scrollY` to the top of a `getBoundingClientRect()`.
- The site scrolls smoothly. Use `scrollIntoView({ behavior: "instant" })` before you measure or click.
- With `touch: true`, `click()` may not return. Use `element.click()` in `eval`.
- A recording can show a short freeze that visitors do not see. Measure the frame times without recording before you look for a cause.
