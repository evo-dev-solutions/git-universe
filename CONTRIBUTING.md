# Contributing to GitUniverse

Thanks for helping. Keep the project small, readable and dependency-free at runtime.

## Before you open a pull request

1. Run `npm ci` then `npm run check`.
2. Run `npm run format` (Prettier 3.8.1).
3. Keep text in both languages: every key in `src/strings.ts` must exist in `en` and `fr`.
4. A new command goes in `src/repo.ts` as a pure function with a unit test, and gets a button in `index.html` and `src/main.ts`.

## Style

- TypeScript strict mode, no `any`, no `eval`.
- Every repository change returns a new `Repo`; never mutate the one passed in.
