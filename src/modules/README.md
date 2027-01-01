# Modules

Each module is a vertical slice of one area of the website. Route files in `src/pages/` are thin shells that render a module's `pages/<name>.astro` page.

Current modules:

- `home` — banner, profile introduction and latest-articles empty state; `IHomeContentSource` provides typed content.
- `articles` — article page (empty until the API is available), calendar data projection and sidebar-widget enablement.
- `tools` — `/tools/` catalog built from the `projects` content data with client-side category filtering; management and search are future work.
- `about` — server-rendered Markdown and the skills section at `/about/#skills`; `IAboutContentSource` supplies rendered HTML and skills.
- `system` — pure health-check use case with no ports or infrastructure.

## Module structure

```text
src/modules/<name>/
  domain/                 entities, value objects and pure rules
  application/            ports.ts, use-cases/*.ts, view types, components/ (Svelte islands)
  pages/                  module page composition (*.astro)
  infrastructure/         implementations/ and adapters/ (only when needed)
  index.ts                public exports and assembly factory
```

Only define ports for real external capabilities or replaceable data sources, and name every port interface with an `I` prefix (for example `IAboutContentSource`). Each use case is a factory in `application/use-cases/` that receives its explicit dependencies (ports, never infrastructure, `ky` or `fetch`) and returns a stateless function. `infrastructure/implementations/` implements the port using the shared `HttpClient` for HTTP or a crosscutting reader for local content; `infrastructure/adapters/` is only for cross-context anti-corruption layers. Modules with `infrastructure/` must also have `application/ports.ts` and `index.ts`. Pure rule modules do not create empty ports.

`src/host/runtime.ts` defines startup `RuntimeDependencies`; `src/host/application.ts` explicitly registers each module's `index.ts` factory on `Services`; `src/host/bootstrap.ts` creates that composition once per process. Pages use `Astro.locals.services` and never construct ports, implementations or adapters. Server-side dependency injection does not use Svelte context or a DI container; request-specific values (cookies, locale, request ID) are explicit parameters/context and are never kept in process-level mutable state.

## Dependency rules

- `src/pages → modules/<name>/pages → Astro.locals.services`; `application/use-cases → ports + domain / shared/contracts / crosscutting`.
- `infrastructure → application/ports + own domain + shared/infrastructure + crosscutting`; implementations/adapters are visible only to their own infrastructure and the module's `index.ts`.
- Only infrastructure makes outbound HTTP requests; only `shared/infrastructure/http/` imports `ky`.
- Cross-module access goes through `shared/contracts` or a module's `index.ts`; no deep imports or reverse dependencies.
- Module UI components never call HTTP directly or read server-only state. Browser interactions go through page actions or route handlers that call application services.

## Type placement

- Cross-context interfaces, request/response shapes, shared enums, IDs and error codes: `src/shared/contracts/<context>.ts`.
- Module entities, value objects and pure rules: `domain/`.
- Outbound port interfaces (I-prefixed) with their domain types: `application/ports.ts`; use cases in `application/use-cases/`.
- Wire DTOs and mapping to domain types: `infrastructure/`.
- Page data, view models and use-case internal types: `application/`.

Agree API changes in the upstream contract first, then update `shared/contracts`, the module adapter and the backend together. See `docs/architecture.md` for the full rules.
