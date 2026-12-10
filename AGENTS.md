# Working in this repository

This repository holds an open course (an Astro site) and `mves-check`, an npm package with an agent skill. Read `README.md` first.

## Commands

Use Node 24 and npm. The model checks need Java 21 or later, and the site build needs Chromium from Playwright.

```sh
npm ci
npx playwright install chromium
npm run check          # build the package, type-check, run every test, build the site
npx playwright test    # browser tests against the built site
```

`npm test` runs the unit tests in `test/` and the two examples in `examples/`. The tests that call `verify` (in `test/tlc.test.ts`, `test/giftCard.test.ts` and the examples) run the model checker one to five times, at 13 to 21 seconds a run on a machine with 10 cores, so each takes 16 seconds to about a minute. Run one file at a time, these files took 7 minutes. The models they check that are not examples live in `test/fixtures/`. `test/veil.test.ts` runs live Veil checks against models in `test/fixtures/` and `examples/` where Veil is set up (`npx quint veil install`, on Linux and macOS). Those tests check invariants, observations, temporal properties, `--mbt` action names and `nondet` picks, and the retry without `--mbt` for a polymorphic `nondet`. They are skipped elsewhere, as in CI. Its `QUINT_VEIL_CHECKERS` validation test runs everywhere because Quint rejects an invalid value before Veil starts. `test/fixtures/veil/` holds what Veil wrote with Quint 0.35.0, and `test/fixtures/veil/haven.4/` what it wrote with the fork's release below, with `--mbt` as `verify` runs it, or without it where the release refuses it: the counterexamples as they are, and the results cut to the fields `parseVeil` reads and `violated`.

The repository's own Quint is the release 0.35.0-haven.4 of the fork [reachhaven/quint](https://github.com/reachhaven/quint), which adds what `verify` reads from Veil: transitions, depth and action names. `package.json` installs it from the release's tarball URL, which npm 12 allows through `allow-remote=root` in `.npmrc`. The package itself needs only Quint 0.35 (`peerDependencies`), and the CI test of the packed tarball installs Quint 0.35 from npm.

## Layout

- `lib/` is the package source in TypeScript, compiled to `dist/`. It has no runtime dependency besides Node. It calls the Quint CLI of the project that uses it.
- `examples/` holds complete, tested examples that ship with the package. Their code and tests are `.mts` files, so they run as ES modules in a project of any `type` (Node.js 22.18 or later). `mves-check init` copies `examples/airlock`.
- `skills/model-workflows/` is the agent skill that ships with the package. The model in `references/quint.md` is type-checked by a test.
- `src/content/docs/script/NN-slug.md` is one chapter of the course. Its `<section class="slide">` blocks are the slides of `/slides/NN-slug/`. `src/content/docs/tests/NN-slug.md` is its self-test, eight `<quiz-question answer="N">` blocks. Follow chapter 2 as the pattern.
- The site is built into `site/`.
- `.github/workflows/pages.yml` runs the checks on every push and pull request and deploys the site from `main`. `release.yml` publishes the package from a release tag (see Releasing). Both run the same check steps, which end with a test of the packed tarball; a change to one belongs in the other.

## Rules

- **The course is original work.** Write every sentence, example, diagram and exercise yourself. Never add lecture slides, exercise sheets, exam questions, textbook text or figures, or files derived from them. State standard definitions and theorems in their usual form and name published sources under "Further reading". Nothing private belongs in this repository: it is public.
- **Check what you claim.** A number in the docs (states, transitions, steps) comes from a run. A Quint snippet passes `quint typecheck`. A changed model is verified again, and its broken variant is shown to fail.
- **Libraries before hand-rolled code.** The package wraps Quint and TLC and owns only what they do not provide: reading their results, replaying traces, and generating documentation.
- **Generated blocks.** The charts in `examples/*/README.md` sit between `<!-- mves:begin -->` and `<!-- mves:end -->` lines. After a model change, regenerate them with `MVES_UPDATE=1 npm test` and commit the result.
- Conventional Commits, signed and signed off by the author (`git commit -s -S`), with no tool attribution. Review the whole diff against the base branch before pushing.

For modelling work on a feature, use [the model-workflows skill](skills/model-workflows/SKILL.md).

## Releasing

Pushing a tag `vX.Y.Z` publishes the package to npm through `.github/workflows/release.yml`. The workflow checks that the tag names the version in `package.json` and points at a commit on `main`, runs the checks of `pages.yml`, and packs the package. It installs that tarball into a new project with Quint 0.35, copies the starter with `npx mves-check init` and runs the starter's tests that need no Java against it. The publish job publishes that same file with npm's trusted publishing: no stored token, and a provenance statement that links the package to the run. The site stays with `pages.yml`. A tag with a prerelease part, such as `v1.0.0-rc.1`, starts nothing.

### A release

1. Set the version without tagging: `npm version X.Y.Z --no-git-tag-version`. Commit `package.json` and `package-lock.json` as `chore(release): X.Y.Z` and bring the commit onto `main`.
2. Tag that commit and push the tag on its own: `git tag -s vX.Y.Z -m vX.Y.Z`, then `git push origin vX.Y.Z`. GitHub starts no workflow for a push of more than three tags.
3. Once the run has published, write the release notes as a GitHub release of the tag: `gh release create vX.Y.Z --verify-tag --generate-notes`, then edit the notes for users. There is no changelog file: the commit history and the release notes are the record.

### One-time setup

The owner does this once, in this order. The checks in the workflow catch mistakes. The tag ruleset and the environment are what keep anyone else from publishing, so both exist before the first `v*` tag is pushed.

On GitHub, in the repository settings:

1. Under **Environments**, create the environment `npm`. Under deployment branches and tags, choose "Selected branches and tags" and add a rule of type Tag for `v*`. Optionally add yourself as a required reviewer, so that every publish waits for your approval.
2. Under **Rules**, **Rulesets**, create a tag ruleset for `v*` that restricts creations, updates and deletions and blocks force pushes, with the role Repository admin on the bypass list.

On npmjs.com, signed in to an account with two-factor authentication that is a member of the organization `reachhaven` (`npm org ls reachhaven <user>` shows its role; every role may publish in the scope):

3. **Publish a placeholder by hand.** Version 0.0.0 is a placeholder without code that reserves the name `@reachhaven/mves-check`, published by hand because npm adds a trusted publisher only to a package that already exists. Its folder, outside the repository, holds the license, a README that says the version only reserves the name and that the first release is 0.1.0, and a `package.json` with the name, the version `0.0.0`, the `license` and `repository` of the real one and `"publishConfig": { "access": "public" }`. Publish it from there with `npm publish --access public`: npm publishes a scoped package as private unless told otherwise. The organization's `developers` team gets read-write access to every new package in its scope; `npm access list packages reachhaven:developers` shows it, and only if it is missing, grant it with `npm access grant read-write reachhaven:developers @reachhaven/mves-check`.
4. **Add the trusted publisher** right after, because it expires unless a publish through it succeeds within two days. In the package's settings, under Trusted publishing, choose GitHub Actions and enter the organization `reachhaven`, the repository `modelling-verification-embedded-systems`, the workflow filename `release.yml` and the environment `npm`, and allow `npm publish`. With npm 11.15 or later, `npm trust github @reachhaven/mves-check --file release.yml --repository reachhaven/modelling-verification-embedded-systems --environment npm --allow-publish` does the same.
5. **Release 0.1.0** within those two days. `package.json` already names 0.1.0, so tag a commit of `main` and push the tag `v0.1.0` as in step 2 of a release. The run publishes 0.1.0 through the trusted publisher, so the first real version carries a provenance statement, as every later one does.
6. **Disallow tokens.** In the package's settings, under Publishing access, choose "Require two-factor authentication and disallow tokens". Trusted publishing keeps working.
7. **Deprecate the placeholder:** `npm deprecate @reachhaven/mves-check@0.0.0 "Placeholder that reserved the name. Use 0.1.0 or later."`
