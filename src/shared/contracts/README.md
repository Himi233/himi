# Shared contracts

Cross-context interfaces, types and constants belong here. Keep each interface together with its request/response types in one file and export the public surface through `index.ts`.

| Kind of type | Location |
| --- | --- |
| Interfaces and request/response shapes shared by multiple contexts, shared enums, IDs and error codes | `src/shared/contracts/<context>.ts` |
| Module entities, value objects and outbound ports with their domain types | `modules/<name>/domain/` |
| Wire DTOs that mirror `himi-api` responses | `modules/<name>/infrastructure/`; promote only genuinely shared shapes to contracts |
| Page data, view models and use-case-internal types | `modules/<name>/application/` |

Constraints:

- This directory contains only compile-time types and constant literals: no implementations, environment access, network, storage or browser APIs.
- It must not import `host`, `modules`, `crosscutting`, infrastructure or external packages. Each file is self-contained.
- Types do not validate runtime input. Parsing and validation stay in domain/application pure functions.
- Shared query/service signatures can live here; the owning module's infrastructure implements them and the host composition root wires them. Callers depend on the contract, not the implementation.
- Change the upstream API contract first, then update these types, adapters and the backend. Verify with `pnpm check`, `pnpm test` and `pnpm build`.

Architecture and contract tests enforce self-containment and allowed import directions.
