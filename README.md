# Betaway

Peer-to-peer betting: players stake against each other on games and football, with the stakes held in escrow.

`apps/api` is the NestJS API, `apps/web` the Next.js app, and `packages/contracts` the types they share. PostgreSQL, Redis and LiveKit run in Docker.

## Run it locally

You need Node.js 24, pnpm 12, and Docker with Compose.

```bash
pnpm install
cp .env.example .env
pnpm infra:up
pnpm db:deploy
pnpm dev
```

- App: http://localhost:3100
- API health: http://localhost:4100/health/ready
- Emails sent in development: http://localhost:58025

Football needs `SPORTMONKS_API_TOKEN` in `.env`: the fixtures, live scores and results all come from Sportmonks, and without the token no new matches arrive. Matches saved before, such as finished ones, still show. Without `PAYSTACK_SECRET_KEY`, deposits are simulated; with a test key, they go through Paystack's test checkout.

## Before you push

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm format:check
pnpm test:e2e
```

## Documentation

- [Engineering guide](docs/engineering.md): how the system works, and what works today. Start here.
- [Architecture assessment](docs/architecture/assessment.md): decisions, open questions and risks.
- [Specification](skills.md): the full product and engineering target.
