# Betaway

A peer-to-peer competition platform. People challenge each other, compete, and talk in live rooms.

The project is at an early stage. People can create an account, confirm their email, sign in and recover a password. Games and competition rooms have not been built yet. Real-money wagering is disabled.

## Run it locally

You need Node.js 24, pnpm 12, and Docker with Compose.

```bash
pnpm install
cp .env.example .env
pnpm infra:up
pnpm db:deploy
pnpm dev
```

Open http://localhost:3100. The page should show the API, database and Redis as `up`. Emails sent in development appear at http://localhost:58025.

## Documentation

- [Engineering guide](docs/engineering.md): how the system works and how to contribute. Start here.
- [Architecture assessment](docs/architecture/assessment.md): decisions so far, open questions and risks.
- [Engineering handbook](skills.md): the full product and engineering specification.
