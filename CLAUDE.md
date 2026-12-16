# Betaway

Peer-to-peer competition platform. TypeScript modular monolith: NestJS API, Next.js web app, PostgreSQL, Redis, LiveKit.

Read `docs/engineering.md` for how the code works today and `docs/architecture/assessment.md` for decisions and open questions. `skills.md` is the full specification. Read the sections relevant to your task. It describes the target, not what exists.

Read `apps/web/PRODUCT.md` before writing public copy or designing a screen. It defines who the product is for and what may be claimed.

## Commands

- `pnpm infra:up` / `pnpm infra:down`: start or stop PostgreSQL, Redis, LiveKit and the Mailpit inbox. Needs `.env`, copied from `.env.example`.
- `pnpm dev`: web on 3100, API on 4100.
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm format:check`: run before calling work done.
- `pnpm db:migrate`: create and apply a migration after editing `schema.prisma`. `pnpm db:deploy` applies existing ones.
- `pnpm test` needs the infrastructure running. It uses a separate `betaway_test` database.
- `pnpm test:e2e`: browser tests. Run it for changes to screens or to the API they use.
- One API test file: `pnpm --filter @betaway/api exec vitest run test/accounts.test.ts`

## Code conventions

- The packages are ES modules. Relative imports in `apps/api` and `packages/contracts` need the `.js` extension.
- In the API, inject with an explicit token: `@Inject(DatabaseService)`.
- `apps/api/src/modules/accounts` is the reference for a domain module. `apps/web/features/accounts` is the reference for a frontend feature.
- In the web app, routes in `app/` stay thin, product code lives in `features/<name>/`, and `components/` and `lib/` know nothing about features. ESLint enforces this.
- Build forms with `useApiForm`. Use the colour tokens in `globals.css`, never raw colours.
- Types that cross the API boundary are Zod schemas in `packages/contracts`.
- Add environment variables to both `apps/api/src/config/env.ts` and `.env.example`. Never log their values.
- Every Prisma model needs a comment giving its reason to exist. Normalize, but do not over-normalize: see "Model design" in section 22 of `skills.md` before adding a model.
- Never query inside a loop over rows. Join or batch instead.
- Domain code must not import controllers, Redis clients or Prisma.

## Rules that must hold

- Betaway is a real-money P2P betting platform. Betting is released per jurisdiction through the server-side gate in section 21 of `skills.md`. Never bypass it.
- Money is never a JavaScript float. Use integer minor units or exact decimals.
- Financial writes are atomic, idempotent and double-entry. PostgreSQL is the source of truth, never Redis.
- The server decides game results, permissions and balances. Never trust the client for them.
- Media goes through LiveKit, never through NestJS or Redis. Do not build media infrastructure.
- Label sample data as sample data, and never describe mocked behaviour as working.
- Do not claim a capacity figure that has not been load tested.

## Dependencies

- TypeScript stays on 6.0 until typescript-eslint and eslint-config-next support 7.
- Prisma is pinned to an exact 7.x version because npm's `latest` tag points to an 8.0 release candidate.
- Do not add entries to `minimumReleaseAgeExclude` except for a security fix.
