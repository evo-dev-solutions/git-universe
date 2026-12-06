# GitUniverse

[![CI](https://github.com/evo-dev-solutions/git-universe/actions/workflows/ci.yml/badge.svg)](https://github.com/evo-dev-solutions/git-universe/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](tsconfig.json)
[![Zero runtime dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen.svg)](package.json)

**GitUniverse teaches Git by doing, on a commit graph you can see.** Make commits, create branches, merge, rebase, reset and revert, and watch each action move the graph, the branches and HEAD. The reflog records every move, so nothing is lost.

> A teaching model of Git in the browser. It is not a real repository: nothing is sent to a server or saved.

Live demo: <https://evo-dev-solutions.netlify.app/git-universe/> (English by default, French via the **FR** button or `?lang=fr`).

![GitUniverse in English](docs/screenshots/desktop.png)

![GitUniverse in French](docs/screenshots/desktop-fr.png)

## What you can do

- **Commit** a change to the one tracked file, `app.txt`.
- **Branch** and **switch**, including to a commit (detached HEAD).
- **Merge**: fast-forward when possible, a merge commit when the branches diverged, and conflict markers when both sides changed the file.
- **Rebase** the current branch onto another, with new hashes for the replayed commits.
- **Reset** and **revert**, and read the reflog to see every move.

## Quick start

```bash
npm install
npm run dev        # watch build into dist/
npm run build      # production build
npm test           # unit tests (node:test)
npm run test:e2e   # browser tests (Playwright; set CHROME_PATH to use a local Chrome)
npm run check      # typecheck, lint, unit tests, build, e2e
```

## Design

| Part      | File                         | Notes                                                                      |
| --------- | ---------------------------- | -------------------------------------------------------------------------- |
| Model     | `src/repo.ts`                | commits as a DAG, branches and HEAD as pointers; every command is pure     |
| Interface | `src/main.ts`, `src/i18n.ts` | SVG graph, action buttons, status, reflog; all text set with `textContent` |

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the model and the test plan.

## Limits

- One tracked file, one line of content per commit: the point is the graph, not the diff.
- Hashes are short and deterministic, not SHA-1 of real git objects.
- Merge bases are found by a breadth-first search, which is exact for the lesson's graphs but not a general implementation.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) and run `npm run check` first. Security reports: see [SECURITY.md](SECURITY.md).

## Licence

MIT. See [LICENSE](LICENSE).

Open source by Evo Dev Solutions: Engineering the extraordinary.
