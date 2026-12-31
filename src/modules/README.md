# Modules

Each module is a vertical slice of one area of the website. Route files in `src/pages/` are thin shells that render a module's `application/pages/*.astro` component.

Current modules:

- `home` — banner, profile introduction and latest-articles empty state; `HomeGateway` reads typed content.
- `articles` — article page; shows an empty state until the article API is available.
- `tools` — `/tools/` catalog built from the `projects` content data with client-side category filtering; management and search are future work.
- `about` — server-rendered Markdown and the skills section at `/about/#skills`; content is read through `AboutGateway`.
- `system` — pure health-check function with no infrastructure.

## Module structure

```text
src/modules/<name>/
  application/     services, pages/*.astro, components/ (Svelte islands)
  domain/          types, pure rules, ports.ts when an external boundary exists
  infrastructure/  port adapters; DTO and error mapping (only when needed)
  index.ts         public exports and assembly factory (required with infrastructure)
```

Only define ports for real external capabilities or replaceable data sources. Application factories receive ports as constructor parameters; they never import infrastructure, `ky` or `fetch`. Infrastructure implements the port using the shared `HttpClient` for HTTP or a crosscutting reader for local content. Modules with `infrastructure/` must also have `domain/ports.ts` and `index.ts`. Pure rule modules do not create empty ports.

`src/host/runtime.ts` defines `RuntimeDependencies`; `src/host/services.ts` calls each module's `index.ts` factory and exposes the resulting service on `Services`. Pages use `Astro.locals.services` and never construct adapters. Server-side dependency injection does not use Svelte context; request-specific values (cookies, locale, request ID) are explicit parameters and are never kept in process-level mutable state.

## Dependency rules

- `pages → application → domain / shared/contracts / crosscutting`.
- `infrastructure → own domain + shared/infrastructure + crosscutting`; adapters are visible only to their own infrastructure and the module's `index.ts`.
- Only infrastructure makes outbound HTTP requests; only `shared/infrastructure/http/` imports `ky`.
- Cross-module access goes through `shared/contracts` or a module's `index.ts`; no deep imports or reverse dependencies.
- Module UI components never call HTTP directly or read server-only state. Browser interactions go through page actions or route handlers that call application services.

## Type placement

- Cross-context interfaces, request/response shapes, shared enums, IDs and error codes: `src/shared/contracts/<context>.ts`.
- Module entities, value objects and outbound ports with their domain types: `domain/`.
- Wire DTOs and mapping to domain types: `infrastructure/`.
- Page data, view models and use-case internal types: `application/`.

Agree API changes in the upstream contract first, then update `shared/contracts`, the module adapter and the backend together. See `docs/architecture.md` for the full rules.
