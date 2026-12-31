# Contributing

Thanks for taking the time to improve Himi. This is a single-maintainer project; focused issues and small pull requests are easiest to review.

## Before you start

- For a bug, include reproduction steps, expected and actual behavior, and the environment (Node, pnpm, browser, OS).
- For a substantial feature or refactor, open an issue first so the approach and its impact on the architecture can be agreed before implementation.
- Never report security vulnerabilities in a public issue. Follow [SECURITY.md](SECURITY.md).

## Local workflow

1. Fork the repository and create a branch from `main`.
2. Use Node.js 26.13.0 (the minimum supported version is `>=26.13.0`) and pnpm 11.28.2.
3. Install dependencies: `pnpm install`.
4. For a quick start, set `CONTENT_DIR=tests/fixtures/content` and run `pnpm dev`. Do not add real personal content to the fixture.
5. Read [AGENTS.md](AGENTS.md), [docs/architecture.md](docs/architecture.md) and [docs/development.md](docs/development.md) before changing module boundaries, the content pipeline or the build.
6. Make the complete change, including tests and documentation. Then run:

   ```bash
   pnpm docs:check
   pnpm check
   pnpm test
   pnpm build
   ```

7. Commit only source and documentation changes. Do not commit `dist/`, `.astro/`, `.env`, generated content/images, logs or caches.
8. Open a pull request describing the problem, the approach, the validation performed and any follow-up work.

## Expectations

- Keep pull requests focused; avoid unrelated formatting or renames.
- Add or update Vitest coverage for behavior and architecture rules. Do not delete or weaken existing tests.
- Use semantic design tokens, localized copy in both supported locales, and accessible, keyboard-friendly markup.
- Update documentation when behavior, configuration, commands, routes, dependencies or licensing changes.
- Write issues and pull requests in English or Chinese; clear, minimal reproduction steps matter more than perfect prose.

## Commit messages

Use a short imperative subject. A conventional prefix such as `fix:`, `feat:`, `docs:` or `chore:` is welcome but not required. Explain non-obvious reasons in the body.

## License of contributions

By contributing, you agree that your contributions are licensed under the project's [MIT License](LICENSE). Do not submit code or assets whose license is incompatible with this project; record required third-party attribution in `THIRD_PARTY_NOTICES.md` or `LICENSES/`.
