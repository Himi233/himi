# Changelog

All notable changes to this project are documented here. The format is inspired by [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Open-source governance files, security policy, contribution templates and dependency-review / CodeQL workflows.
- Public documentation hygiene check for leaked machine paths, private network names and credential patterns.
- Per-upstream outbound HTTP policy: request ID propagation, timeout and safe retry settings, normalized errors and redacted request summaries.
- Local default API base URL (`http://127.0.0.1:8080`) for self-hosted development.

### Changed

- Public README and contributor documentation rewritten without deployment-specific or personal machine details.
- Environment defaults no longer assume a private network.
- Dependency updates: `@fontsource/roboto` 6.0.1, `@fontsource/outfit` 6.0.0, `@fontsource-variable/jetbrains-mono` 6.0.1, `markdown-it` 15.2.2 and `mermaid` 13.0.0; `markdown-it` renderer attributes are normalized to strings for its updated type declarations.
- Compatible dependency and CI action updates addressing Dependabot findings: the grouped minor/patch dependency set, and current major releases of the checkout, pnpm and Node setup actions.
- Security override for `stylus`'s `glob` dependency updated to 15.0.20.

## [0.1.0] - 2026-12-31

### Added

- Server-rendered public pages for home, article archive (empty state until the API is available), tools and about.
- Shared interface shell with navigation, banner, sidebars, music player UI, search UI, display settings, theme switch and Swup transitions.
- Chinese (`zh-CN`) and English (`en`) interface and page rendering.
- Typed module boundaries with domain ports, application services and infrastructure adapters.
- Content validation and materialization pipeline, static responsive image generation with `sharp`, and generated font subsets.
- Health endpoint, build-time static shell endpoints and Vitest architecture/boundary tests.
- Validation-only CI using the deterministic content fixture.
