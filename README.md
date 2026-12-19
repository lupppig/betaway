# Betaway

A peer-to-peer (P2P) betting platform. People challenge each other, stake on the result, and compete in live rooms.

The project is at an early stage. People can create an account, confirm their email, sign in and recover a password. Visitors can look at the odds and the open challenges without an account. Players can stake test money on a game against a stranger through the public lobby, or open a room, invite up to seven people with a link, and talk on video. Rooms have a text chat. Chess, checkers, Ludo for 2 to 4 players, and rock-paper-scissors and a dice duel for 2 to 8 players work in a room. Players can see their wins, losses and past matches. Players can stake test money on a match and choose how the pot is split between the places. They can also bet test money against each other on football matches, real ones from Sportmonks when a key is set, and simulated ones otherwise, at odds they set themselves. Test money has no value. Deposits can go through Paystack in test mode, where no real money moves; otherwise they are simulated. Withdrawals are simulated. Real-money payments have not been built yet, and neither have the other games.

## Run it locally

You need Node.js 24, pnpm 12, and Docker with Compose.

```bash
pnpm install
cp .env.example .env
pnpm infra:up
pnpm db:deploy
pnpm dev
```

Open http://localhost:3100. To check the API, database and Redis, open http://localhost:4100/health/ready. Emails sent in development appear at http://localhost:58025.

## Documentation

- [Engineering guide](docs/engineering.md): how the system works and how to contribute. Start here.
- [Architecture assessment](docs/architecture/assessment.md): decisions so far, open questions and risks.
- [Engineering handbook](skills.md): the full product and engineering specification.
