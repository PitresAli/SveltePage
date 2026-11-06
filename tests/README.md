# Journey regression tests

Install dependencies with `npm ci`. If Chromium is not already installed, run `npx playwright install chromium`. Run `npm test` to build the site and execute the selected regression suites serially.

Browser tests use local Vite servers and emulated desktop and mobile viewports. Settings write tests use disposable temporary fixtures; they do not write the project settings. Tests mock clipboard or external interactions where applicable. Emulated touch is useful regression coverage but does not replace a physical-device or screen-reader review. See `docs/audits/2026-10-28-journey-review.md` for route coverage and remaining gaps.
