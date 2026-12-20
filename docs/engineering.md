# Engineering guide

This guide is for anyone contributing to Betaway. It explains what we are building, how the code is organised, and the rules that keep the platform correct.

Sections marked **Planned** describe agreed direction that has no code yet. The full specification is in [skills.md](../skills.md).

## What we are building

Betaway lets people compete against each other across board games, casual games, esports, video games and sports. Each competition has a room where participants can chat, talk, and follow the score.

Users take opposing positions against each other. Betaway does not act as the house: an offer with no opponent is not an accepted wager.

Betaway accepts real-money bets. Betting is released one jurisdiction at a time, once the licence, age verification, KYC/AML, geolocation, player limits and settlement are live there. Section 21 of the [handbook](../skills.md) defines this release gate. None of these parts has been built yet.

## What works today

| Area                                                                                 | Status         |
| ------------------------------------------------------------------------------------ | -------------- |
| Monorepo, type checking, linting and tests                                           | Working        |
| Local PostgreSQL, Redis, LiveKit and email inbox                                     | Working        |
| API with validated configuration and health checks                                   | Working        |
| Accounts: registration, email confirmation, sign-in, password recovery, display name | Working        |
| Aliases: other players see an alias, and a player may show their name in a room      | Working        |
| Blocking and reporting players                                                       | Working        |
| Public betting front page, navigation and bet slip                                   | Working        |
| Public lobby: challenges that any player can take                                    | Working        |
| Rooms: invite links, membership, host controls, audio/video calls                    | Working        |
| Text chat in rooms                                                                   | Working        |
| Rock-paper-scissors and dice duel for 2 to 8 players, with live updates              | Working        |
| Player records: wins, losses, head-to-head, past matches                             | Working        |
| Profit and loss by day, week, month and year, and by game                            | Working        |
| Challenges shared by link, with a preview for other apps                             | Working        |
| Football betting: result, total goals, both teams to score                           | Working        |
| Test-money wallet, stakes and prize splits                                           | Working        |
| Deposits and withdrawals                                                             | Simulated      |
| Betting exchange: offers, matching, live odds, settlement, with test money           | Working        |
| Football fixtures, live scores and results from Sportmonks, when a key is set        | Working        |
| Football without a Sportmonks key                                                    | No new matches |
| Esports betting                                                                      | Switched off   |
| Other games, matchmaking, tournaments, real money, real data                         | Planned, later |

## Getting started

You need Node.js 24, pnpm 12, and Docker with Compose.

```bash
pnpm install
cp .env.example .env
pnpm infra:up
pnpm db:deploy
pnpm dev
```

| Service     | Address                              |
| ----------- | ------------------------------------ |
| Web         | http://localhost:3100                |
| API         | http://localhost:4100                |
| PostgreSQL  | `localhost:55442`                    |
| Redis       | `localhost:56389`                    |
| LiveKit     | `localhost:7880`, media on 7881–7882 |
| Email inbox | http://localhost:58025               |

To check the setup, ask the API whether it can reach its database and Redis:

```bash
curl http://localhost:4100/health/ready
```

`pnpm infra:down` stops the containers and keeps the database. `pnpm infra:logs -f` follows their output. Run `pnpm db:deploy` again whenever you pull new migrations.

### When something does not start

- **The website says "Waiting for the API"**: this is normal for a few seconds. If it lasts longer, the API has failed to start, and its error is in the same output.
- **"Missing or invalid environment variables"**: compare your `.env` with `.env.example`.
- **The readiness check reports a dependency as down**: run `pnpm infra:up`, then `pnpm infra:logs` if it persists.
- **A port is already in use**: change the port and the matching URL in `.env`. The web port is set in `apps/web/package.json`, and `WEB_ORIGIN` must match it. The LiveKit ports are set in the Compose file and `livekit.dev.yaml`.

## How the code is organised

```text
apps/
  api/            NestJS application
  web/            Next.js application
packages/
  contracts/      Zod schemas and types shared by the API and web app
infrastructure/
  docker/         Compose file for local services
  livekit/        LiveKit development configuration
docs/             This guide and the architecture assessment
```

We add a package or module when a feature needs it, so the larger layout in the handbook is a destination. Do not create empty placeholders.

### One application, separate domains

The API is a modular monolith: one deployable application, divided into domains such as users, competitions and wallets. This keeps transactions and debugging simple while the product is young. Clear boundaries let us extract a service later if measurements show a need.

Each business domain uses four layers. `modules/accounts` is the example to follow:

| Layer             | Contains                                             |
| ----------------- | ---------------------------------------------------- |
| `domain/`         | Business rules. No HTTP, Redis or Prisma imports.    |
| `application/`    | Use cases, and the services other domains may call   |
| `infrastructure/` | Database, Redis and third-party implementations      |
| `presentation/`   | Controllers, WebSocket gateways and input validation |

The application layer declares what it needs as an abstract class, such as `AccountRepository`, and the infrastructure layer implements it. ESLint rejects imports that cross these layers in the wrong direction.

Domains call each other through application services, never through each other's tables. The health module is too small to need these layers.

### How the web app is organised

| Folder             | Contains                                                              |
| ------------------ | --------------------------------------------------------------------- |
| `app/`             | Routes. Each page checks access, loads data and renders a feature.    |
| `features/<name>/` | One product area: its components, API calls and server-side data      |
| `components/`      | Shared building blocks, such as buttons and fields. No product logic. |
| `lib/`             | Shared code without UI, such as the API client                        |

Imports go in one direction: `app` uses `features`, and both use `components` and `lib`. ESLint enforces this.

- **Start with server components.** Add `'use client'` only where a component needs state or events, such as a form.
- **Build forms with `useApiForm`.** It validates with the shared contract, puts server errors beside their fields, and reports anything else in one place.
- **Use the design tokens** in `app/globals.css`. Do not write raw colours in components.
- **Handle every state:** loading, empty, error and success.
- **Put motion in `app/motion.css`,** inside its `prefers-reduced-motion` query. Content must be readable when no animation runs. There is no animation library.
- **Say it is test money.** The bar under the header says that money is test money. Keep it on every screen until that changes. Football is never invented. Without a Sportmonks key no new matches arrive, and the front page says there are no football matches once no saved ones are left to show. Bets on the matches that an earlier version invented are marked Simulated.
- **Visitors can look around.** `/`, `/live/[id]` and `/games` need no account. Every other page in `app/(app)` calls `requireAccount`.
- **The bet slip outlives the page.** `SlipProvider` is in the layout, and `SlipDock` shows the slip beside the odds, or as a sheet on small screens.
- **The design is described in** [DESIGN.md](../apps/web/DESIGN.md).
- **Check the claims.** [PRODUCT.md](../apps/web/PRODUCT.md) sets the voice and what public copy may say. Describe Betaway as a betting platform, and do not offer a bet that the user cannot place.

The browser calls the API at `/api` on the web app's own address, and `proxy.ts` forwards the request. The session cookie is therefore first-party, and no CORS setup is needed. The proxy does not check access. The API does.

TanStack Query and Zustand are in the plan but not installed, because nothing needs them yet. Match state uses a small hook, `use-match.ts`. Add TanStack Query when several screens share live or cached data.

### Shared contracts

Anything sent between the API and web app is defined once, as a Zod schema in `packages/contracts`. The API uses the inferred type, and the receiving side parses the data with the schema. `health.ts` is a working example.

### Configuration

The API validates its environment at startup and refuses to start if a value is missing or malformed. The error names the variables but never prints values, which may be secrets. To add a variable, update `apps/api/src/config/env.ts` and `.env.example`.

To register without opening the confirmation email, set `EMAIL_VERIFICATION=off` in your `.env` and restart `pnpm dev`. It only works on localhost. CI keeps verification on, so run the browser tests with `required` before you change registration or sign-in.

### Health checks

- `GET /health/live` reports that the process is running. It checks no dependencies, so a database outage does not cause every instance to restart.
- `GET /health/ready` checks PostgreSQL and Redis and returns 503 if either is down. Load balancers should use this one.

## Accounts and sessions

- **Passwords** are hashed with Argon2id.
- **Sessions** are rows in PostgreSQL, so they can be ended at once. The browser holds a random token in an HTTP-only cookie, and we store only its hash. A session lasts 14 days.
- **Emailed links** work once. Confirmation links last 24 hours and password links last 30 minutes. A new link replaces the previous one.
- **Resetting a password** ends every session and confirms the email, because the link proves control of the inbox. This lets someone recover an account that another person registered with their address.
- **Responses do not reveal whether an email is registered.** Emails are sent after the response for the same reason. Usernames are public, so a taken one is reported. Someone could combine the two to test an email address, but each attempt emails its owner and is rate limited.
- **Rate limits** are counted in Redis, per account and per IP address. If Redis is down, these requests are refused.
- **Writes from other sites** are refused by comparing the `Origin` header with `WEB_ORIGIN`.

To protect an endpoint, add `@UseGuards(SessionGuard)` and read the user with `@CurrentAccount()`. On a page, call `requireAccount()`.

### Before this goes to production

- The load balancer must replace any `X-Forwarded-For` header sent by the client, and `TRUSTED_PROXIES` must list our own proxies. Otherwise clients can avoid the IP limits. The API must not be reachable directly.
- `WEB_ORIGIN` must use HTTPS. This also makes the session cookie `Secure`.
- Choose an email provider. Emails are sent without a retry queue, so a failed one is logged and the user must ask again.

## Where data lives

**PostgreSQL** is the source of truth for everything that must survive: accounts, results, messages and, later, every financial record.

**Redis** holds state we can afford to lose or rebuild, such as presence, caches, rate limits and matchmaking queues. If losing a value would cost a user money or a result, it does not belong only in Redis.

**LiveKit** carries audio and video. Media never passes through our API.

### Designing models

Normalize the data, but do not over-normalize it. Every model must have a reason to exist, written as a comment above it in `schema.prisma`.

- **Create a table** when the thing has its own identity or lifecycle, when a parent can have many of them, or when it needs its own constraints or history.
- **Use columns on the owning table** otherwise. Grouping related fields is not enough reason for a one-to-one table.
- **Start from the queries.** If a common page needs many joins, reconsider the model boundaries.
- **Duplicate data only on purpose**, for a frequent read or to preserve history. Document which copy is the source of truth. The ledger always is for money.
- **Avoid N+1 queries.** Load related rows with a join or one batched query, never one query per item.

Reviewers should ask why each new model exists. The full rules are in section 22 of the [handbook](../skills.md).

### Planned: events

Business changes that other parts of the system must hear about will use a transactional outbox. The event is written in the same database transaction as the change, and a worker publishes it afterwards. This avoids saving a change and then losing its event in a crash. Consumers must tolerate receiving an event twice.

## Rules for sensitive areas

These apply from the first line of code in each area.

### Money

`modules/wallet` is the ledger. It holds test money only: `TEST_NGN` has no value, and its deposits and withdrawals are simulated. A real currency needs its own `Currency` value and every check in section 21 of `skills.md`.

- **The entries are the record.** Every movement is one `LedgerTransaction` whose entries add up to zero. A database trigger checks this at commit. `LedgerAccount.balance` is a copy, updated in the same transaction, so that spending can be checked under a lock.
- **A key names the event behind each transaction**, such as `match:<id>:<version>`. Using a key again changes nothing, so a retry cannot pay twice.
- **A match and its money change together.** `MatchesService.save` runs both in one `UnitOfWork` transaction. `domain/prizes.ts` works out what moves by comparing the match before and after: accepting pays the stake into the match's pot, withdrawing or cancelling returns it, and finishing pays the prizes. Every change to a match must go through `save`.
- **Prize splits add up to 100%**, and a match cannot start with fewer players than paid places. Players who tie share the prizes of the places they cover. Amounts round down, and the winner gets the remainder.
- **The pot is the escrow.** Each match and each market has its own `POT` account. A stake moves there before play starts and leaves only as a prize, winnings or a returned stake. The web app calls this escrow.
- **Locks are taken in one order**: room, membership, then match, then ledger accounts by ID.

#### Payments (Paystack test mode, or simulated)

`modules/payments` deposits and withdraws through `PaymentProvider`. Without `PAYSTACK_SECRET_KEY` it is `MockPaymentProvider`, which contacts nobody: its checkout is a page of the web app where the player approves or declines the payment. With a key it is `PaystackPaymentProvider`:

- **Deposits go through Paystack's checkout, in test mode.** `env.ts` refuses a live key, because balances are `TEST_NGN`: paying with a Paystack test card moves no real money.
- **Withdrawals stay simulated.** Paystack lets a business send money out (a "transfer") only once it is a Registered Business, and this account is a starter business.
- **A webhook is trusted only for its signature.** `POST /payments/paystack/webhooks` checks the HMAC-SHA512 signature of the raw body, then asks Paystack for the payment (`/transaction/verify`) rather than believing the body. A success for a different amount or currency is never credited and stays pending for a person to look at.
- **Webhooks can be lost, and never reach a laptop.** Loading a pending payment's page asks Paystack, and `PaymentClock` asks about pending deposits every 30 seconds, 20 at a time, the least recently asked first. In local development these are how deposits end.
- **A checkout nobody paid fails after 24 hours** (`ABANDON_AFTER_MS`), which moves no money. If a player then pays that checkout anyway, Paystack's webhook makes the API log an error, and the money is not credited automatically. Before real money, a payment that succeeds after it failed must reach a person.
- **A retry reopens the same checkout.** Paystack refuses a second checkout with the same reference, so the first one's address is kept in `Payment.checkoutUrl`.
- **The player cannot end a Paystack payment.** `MockPaymentsController` refuses any payment that the provider does not simulate, with `PAYMENT_NOT_SIMULATED`.

For every provider:

- **A payment is pending until the provider answers.** `PaymentsService.settle` records the first answer and moves the money in the same transaction. Later answers change nothing.
- **A withdrawal leaves the wallet when it starts**, so it cannot also be staked, and comes back if it fails. A deposit arrives only when it succeeds.
- **The client makes the payment's ID**, and the provider must use it as its reference. Sending a request again continues the same payment.

Before real money:

1. Upgrade the Paystack account to a Registered Business, and send withdrawals through Paystack transfers to a bank account the player has confirmed.
2. Delete `MockPaymentProvider` and `MockPaymentsController`. A player must never be able to decide the result of a real payment.
3. Add a real `Currency`, accept live keys only for it, and meet every condition in section 21 of `skills.md`. Paystack requires a licence before a business takes payments for betting.

#### Crypto deposits (Breet sandbox, or simulated)

`modules/crypto` gives each player a deposit address per coin and network, and credits the wallet in naira when a deposit is confirmed. Betaway names the assets (`USDT_TRON`, `USDT_BSC`, `USDC_SOLANA` in `packages/contracts/src/crypto.ts`), and each provider maps them to its own names.

**Adding a provider.** Everything outside `infrastructure/` talks to `CryptoProvider`. A new provider is an adapter class there, which turns the company's names, amounts and statuses into Betaway's, and one `case` in `crypto.module.ts`, chosen by `CRYPTO_PROVIDER`. The tables keep a `provider` column, so addresses and deposits from different providers never mix.

- **`simulated`** (the default) makes up addresses that cannot receive coins, and the wallet page has a labelled "Simulate a deposit" form that credits test money at a sample rate of ₦1,500 to the dollar. `POST /crypto/deposits/simulation` refuses with `CRYPTO_NOT_SIMULATED` for any real provider.
- **`breet`** uses Breet's sandbox and needs `BREET_APP_ID`, `BREET_APP_SECRET` and `BREET_WEBHOOK_SECRET`. Point Breet's webhook at `<API URL>/crypto/webhooks/breet`. Production is not offered, because balances are `TEST_NGN`.
- **`off`** hides crypto deposits.

How a deposit is credited, for every provider:

- **One address per player and asset, kept forever.** `CryptoAddress` is unique on `(provider, userId, asset)`. The provider must return the same address when asked again, because an earlier answer may have been lost: Breet refuses a second address for the same label, so the adapter finds the first one in Breet's wallet list.
- **Reports move a deposit forward, never back.** `CryptoDeposit` goes from PENDING or HELD to CREDITED or FAILED. A report older than the last one applied, or about a final deposit, changes nothing. The update that makes a deposit CREDITED is the one that credits the wallet, in the same transaction, so a report delivered twice or at the same moment credits once.
- **Amounts are exact.** Providers send JSON numbers. `domain/decimal.ts` turns each into its decimal text and works in whole units, rounding down to the kobo.
- **A deposit to an unknown address is logged as an error** and not credited. Only a person can sort it out.

Breet specifically:

- **Its webhooks carry a shared secret, not a signature.** The adapter checks `x-webhook-secret` in constant time, and before crediting asks Breet (`GET /trades/transactions/{id}`) whether the deposit is completed, to the address named. If Breet does not confirm it, the webhook fails and Breet sends it again: it retries for about 25 hours. Breet also publishes the addresses its webhooks come from, which a proxy can allow.
- **The amount credited is Breet's `amountCredited`**, in the currency set in Breet's dashboard: naira as is, dollars at the `rate` Breet reports. Cedis are refused. Set the dashboard's crypto wallet currency to NGN.
- **A deactivated address is not shown again.** Breet deactivates addresses it judges risky, and stops crediting them. The player then gets an error, and support must issue a new one.

Not done yet: withdrawals to a player's own wallet (`POST /payments/withdraw/address` at Breet), asking Breet about deposits whose webhooks were all lost, and a screen for deposits that need a person.

#### Rules

These rules apply to all money code:

- Store amounts as integer minor units or exact decimals, always with their currency. Never use JavaScript floating-point numbers.
- Record every movement as balanced debits and credits. A stored balance alone is not a financial record.
- Reserve funds atomically, so that two simultaneous requests cannot spend the same balance.
- Make every operation idempotent. A retry must never pay twice.
- Keep cash and virtual tokens in separate ledgers.

### Aliases

Players bet against strangers, so who they are stays private. Every user has an `alias`, such as "Player 3FA9C1", which the database draws when the user is created. Other users see it in the lobby, in matches, in chat, on records and in calls.

- **One rule names people:** `publicName(profile, nameShown)` in `accounts/domain/account.ts`. Responses send a single `name`, and usernames and display names never leave the server otherwise.
- **A member may show their name in a room** (`PATCH /rooms/:id/members/me` with `showName`, stored on `RoomMember`). Then that room, and only that room, sees their display name or username: in the member list, chat, its matches and the call. `RoomsService.namesIn(roomId, userIds)` gives names as a room sees them; anything outside a room uses the alias.
- **The alias is fixed.** Changing it would not hide anyone, because the account ID that responses carry links the old alias to the new one.
- **The camera starts off** in every call, so a face is shown only by choice.
- An alias clash is retried on registration (`PrismaAccountRepository.create`). Aliases come from 16.7 million values, so it is rare.

### Blocking and reporting

The `safety` module. Players meet strangers, so each can block or report another from a room's member list. Blocked players are listed on the account page, where they can be unblocked.

- **A block works both ways for play.** The lobby never pairs two players when either blocked the other: `findMatching` filters them out in the same query, and taking such a challenge directly is refused with `PLAYER_BLOCKED` (`MatchesService.take`).
- **A block hides chat one way.** The blocker stops seeing the other's messages. History is filtered by the API; messages that arrive live are filtered by the page, because the room's realtime channel is shared.
- **A block does not remove anyone from a private room.** The host decides who is in it, and anyone can leave.
- **Reports wait for review.** `Report` keeps who, about whom, where and why. Its user IDs are not foreign keys, so a report outlives the accounts it names. There is no review screen yet: a person reads the table.
- Rate limits: 30 blocks a minute and 10 reports an hour for each user.

### Host controls

`modules/host-controls` holds what a host does to a room that also affects its match: closing it and removing people. It depends on both modules, because rooms know nothing about matches.

- **One transaction.** `UnitOfWork.transaction` makes every repository call inside it succeed or fail together, across modules. Use it when one action changes two modules.
- **No gap between checking and changing.** Match actions call `RoomsService.holdMembership` in their transaction, so nobody can be removed, and no room closed, between the check and the change. Take that lock before the match's lock, in every transaction, or two of them can block each other.
- **Removed people** have a `RoomBan` row, so no invite link works for them until the host lets them back in.

### Games

`modules/matches` runs games. The server validates every move and calculates every result.

- **Engines are pure.** `domain/game-engine.ts` is the interface. An engine has no clock, randomness or database. There are three:
  - `domain/rounds.ts` runs games in which everyone makes one secret move per round. Rock-paper-scissors and the dice duel add only their scoring.
  - `domain/board.ts` runs games for two on an open board, with clocks, resignation, draw offers and repetition. Chess and checkers add only their rules, as `BoardRules`. Chess uses `chess.js`. Checkers is American checkers on 64 squares, and its tests compare the number of legal moves with published figures.
  - `domain/ludo.ts` runs Ludo.
- **Clocks belong to the state.** Each player's remaining time is replayed from the `spentMs` in their moves, and `Match.dueAt` is when the active player's clock runs out. The server measures the time, so it includes the network delay.
- **The order of play is random** for every game, because moving first can be an advantage.
- **The server lists the legal moves.** The web app only shows them, so no rule is written twice.
- **Dice are rolled by the server.** The `Dice` service uses Node's cryptographic generator, and the roll is saved in the event, so replaying a match gives the same dice. Nobody sees any dice before the round ends, not even their own.
- **A draw has no winner.** The match is `FINISHED` with no `winnerId`, and every player gets their stake back, whatever the prize split.
- **A match is rebuilt from its events.** `MatchEvent` rows record who started, who played what, and when time ran out. Replaying them gives the state and the result. Rows are never changed, and old event shapes must keep working.
- **One change at a time.** Every change locks the match's row, so simultaneous choices are handled in turn. A choice names its turn, so a late one cannot count for the next round.
- **Replaying is fast enough for now.** Replaying a chess game of 240 moves took about 80 ms on a laptop, and happens on each move. If it becomes a bottleneck, save a snapshot of the state next to the events.
- **Secrets stay on the server.** `toMatchResponse` says who has made a move, and never what it was. A player receives only their own choice.
- **Deadlines live in the database.** `MatchClock` looks for overdue matches twice a second. They survive a restart, and several API instances can run it at once.
- **A room has one open match,** enforced by the unique `openRoomId`.
- **A host cannot break up a match.** Once at least two players have accepted, the host can neither remove one of them nor close the room until the match ends. Accepting places the stake, so this holds for staked matches. `isCommitted` in `domain/match.ts` is the rule.
- **Records are counted, not stored.** `RecordsService` reads finished matches, so totals cannot disagree with results. If counting becomes slow, measure it before storing totals.
- **Profit is read from the ledger.** `ProfitRepository` adds up what a player put into and took out of each empty pot, so a draw or a returned offer is never a result. The database groups by step and game, and `domain/profit.ts` does the rest. A period is counted back from now, so it needs no time zone.
- **A challenge with `listed: false` is for people with its link.** The lobby never shows it and never matches it with equal terms. `GET /lobby/challenges/:id` answers without a session, so that `/challenge/:id` can show the terms to visitors and to the apps that make link previews. Previews need a public `WEB_ORIGIN`: other apps cannot read localhost.
- **Every market has two answers, also in football.** A match result is three markets of yes or no (home, draw, away), so one order book serves every sport. For these, `HOME` means yes and `AWAY` means no. `marketsOf` in `domain/event.ts` lists the markets of a game, and `answerAt` answers them from the score. The module is still called `esports`, from before football. `OFFERED_GAMES` in the contracts lists what can be bet on: only football for now. The feed makes no new esports events, the navigation leaves esports out, and bets already placed still settle. Add a game to the list to switch it on. Questions about goals are settled at full time, because a referee can take a goal back.
- **Past matches are paged by ID,** newest first. Match IDs are UUIDv7, so they begin with their creation time.
- **Do not build account deletion as a row delete.** Deleting a user also deletes the matches they opened, and so changes other players' records. Remove the personal data and keep the row.

#### The public lobby

A public challenge is a `Match` with `seats`, in a room made for it. `LobbyService` lists, posts and takes them.

- **It starts by itself** when the last seat is taken. The opener cannot start it early.
- **Taking a seat is one transaction:** joining the room, staking and starting. Someone who comes too late joins nothing and pays nothing.
- **Equal terms are matched.** Posting first takes the oldest challenge with the same game, stake, seats and length from someone else. `matchNow: false` always posts.
- **It closes after 10 minutes** like any invitation, and returns the stakes.
- **The list is public** and shows aliases, wins and losses, never usernames. Anyone can take any challenge: there are no ratings, and nothing yet stops two accounts from working together. Both are needed before real money.

To add a game:

1. Write its rules and tests in `domain/`. Use `roundsGame` if everyone moves once per round, or `boardGame` for two players on a board.
2. Add it to the `Game` enum in `schema.prisma` and to `GAMES` and `GAME_FORMATS` in the contracts, and register its engine in `domain/games.ts`. A board game also needs its rules in `BOARD_RULES` there.
3. If its moves are new, add an event type, an endpoint and a move type in the contracts.
4. In the web app, add its text to `features/matches/games.ts`. A new kind of move in a game of rounds also needs controls in `play-round.tsx` and a result in `round-result.tsx`. A new kind of play needs a screen, chosen in `match-panel.tsx` and `match-result.tsx`.

We cannot run commercial titles such as CS2 or EA Sports FC ourselves. Their results need another path, described in the [assessment](architecture/assessment.md).

### Esports exchange

`modules/esports` lets players bet against each other on esports matches. There is no house: each bet is matched with the opposite bet of another player.

- **Prices and shares.** A bet buys shares. A share costs its price, from 1 to 99 kobo, and pays 100 kobo if the outcome wins. The price is therefore the chance in percent, and the decimal odds are 100 divided by it. Both sides of a share always add up to 100, so the pot of a market holds exactly what its winners are paid. All of it is whole kobo.
- **The order book.** A bet first takes the best opposing offers, the oldest first at equal odds, and always at the odds of the offer. With `keepOffer`, the rest becomes an offer of its own. Otherwise the rest is not staked. `domain/order-book.ts` holds these rules.
- **Offers end when the score can jump.** When a match starts, or a market is suspended or decided, its unmatched offers are cancelled and refunded. Otherwise someone who sees the result first could take them. Bets are also refused when the feed has been silent for 15 seconds.
- **Settlement** happens in the transaction that saves the result, and only once. A result that was paid never changes. A map that was not played, or a cancelled match, makes its markets void and returns every stake.
- **Locks.** Everything that changes an event, its markets or its bets locks the event's row first. Ledger accounts come after it. Bets on one market also queue in memory (`TurnQueue`), so that a rush on one market cannot use up the database connections.
- **Repeats are safe.** `clientId` names a bet, so sending it again places nothing more.
- **Visitors can read events** but have no live connection, so their page asks again every 5 seconds.
- **Live updates** go through `EsportsChannel`. An event is public and never says who bets. Only the players concerned are told that their bets changed.

Football comes only from Sportmonks, and needs `SPORTMONKS_API_TOKEN`. Nothing is invented:

- **With it**, football is real. `SportmonksFeed` reads fixtures, live scores and results from [Sportmonks](https://www.sportmonks.com/football-api/). The free plan covers the Premier League, the Bundesliga, the Danish Superliga and the Scottish Premiership, and allows about 180 requests an hour. One request covers yesterday to three days ahead. It is sent every 30 seconds while a match is live or starts within 15 minutes, and every 5 minutes otherwise. The answer is kept in Redis, and a lock lets only one server ask at a time, so the limit holds however many servers run. The token goes in a header, never in an address or a log.
- **Without it**, no new matches arrive, and saved ones get no more scores or results. The API logs once at startup that football is off. Matches already saved from Sportmonks stay in the lists: finished and cancelled ones under results, and unfinished ones until `UnclaimedEvents` cancels them. The lists are empty only when nothing is saved, and the front page then says there are no football matches.
- `UnclaimedEvents` cancels unfinished events that no feed in use reports, once they would long have ended (six hours after the start), and every stake is returned. These are Sportmonks matches after the token is removed, and the invented matches of an earlier version, whose IDs start with `simulated:`. Those are never listed. Their bets still appear in My bets, and the API marks them and their event `simulated`, so the screens label them Simulated. Nothing new is ever marked. `CombinedFeed` runs it beside `SportmonksFeed`, which reports the events whose IDs start with `sportmonks:`.
- Tests never call Sportmonks. API tests replace the feed with `FakeFeed` in `test/support/test-app.ts`, and report the test fixtures that each test needs. Browser tests run the API from `apps/api/e2e/server.mjs`, which reports a few upcoming test-fixture matches instead of Sportmonks, on its own database, `betaway_e2e`, and Redis index 2.
- `fixture.ts` maps Sportmonks states to Betaway's. Postponed, abandoned and awarded matches are cancelled and every bet is returned. Every market is about regular time, so the score after the second half is used even when a match goes to extra time. A state it does not know stops betting.
- When the feed cannot be reached for two minutes, it reports nothing, and betting stops by itself.

Before any of it uses real money:

1. Choose a plan whose terms allow betting. Sportmonks' free plan is for building, and its scores arrive up to about 30 seconds late. Someone watching the match could bet after a goal that Betaway has not heard of. In-play betting with real money needs a fast feed from a betting data company, such as LSports or Sportradar.
2. Report `suspended` whenever the company suspends its own markets, and add a delay to in-play bets. People at the venue see the result before the feed does.
3. Meet every condition in section 21 of `skills.md`.

### Rooms and calls

`modules/rooms` owns rooms, their members and access to calls. LiveKit carries the audio and video.

- **Membership authorizes everything.** A user joins with an invite link. The API then checks the `RoomMember` row on every request. Someone who is not a member gets the same 404 as for a room that does not exist.
- **Invite links** last 24 hours. The host can replace a link, which stops the old one at once.
- **A room holds 8 members.** Joining locks the room's row, so simultaneous joins cannot exceed this. LiveKit enforces the same limit on the call.
- **Media tokens** last 2 minutes and allow one user to enter one room with a camera and microphone. LiveKit renews the token while the user stays connected.
- **Only the API creates LiveKit rooms** (`auto_create: false`), so an old token cannot reopen a closed room.
- **LiveKit's webhooks** report who enters and leaves a call. The API verifies their signature, records presence in Redis, and disconnects anyone who is not a member. Presence is for display only: never use it to decide access or a result.
- **The media library loads only when someone joins a call,** because it is large.

Webhooks go to port 4100, set in `livekit.dev.yaml`. After changing that file, restart LiveKit: `docker compose --env-file .env -f infrastructure/docker/compose.yml up -d --force-recreate livekit`.

#### Before calls go to production

- Serve the site over HTTPS. Browsers refuse camera and microphone access without it, except on localhost.
- Run a TURN server. Without one, people behind strict firewalls cannot connect. Calls have only been tested on one machine.
- Load test before claiming how many calls a server supports.

### Chat

`modules/chat` holds each room's messages. PostgreSQL keeps them, and `RoomChannel` pushes them.

- **Order is by ID.** Message IDs are UUIDv7, so they begin with their creation time.
- **Sending again is safe.** The browser gives each message a `clientId`, and an author can use one only once.
- **Deleting removes the row,** so nothing is kept. Reporting a message will need evidence, so decide what to keep before building it.
- **Clients catch up after reconnecting** by loading the newest page. `chat-state.ts` joins it with what they have.

### Realtime events

Socket.IO carries application events, and LiveKit carries media. Clients only listen on the socket, and act through HTTP endpoints.

- **Publish with `RoomChannel`** after the change is saved. Redis passes the event to clients on other API instances.
- **Events can be lost.** Clients load the current state after every connection, so nothing may depend on receiving one. `Match.version` lets them ignore updates that arrive late.
- **Access:** the socket uses the session cookie and accepts only `WEB_ORIGIN`. Membership is checked when a client follows a room, and leaving the room ends it. Signing out does not close a socket that is already open.
- **The browser connects to `/api/socket.io`** through `proxy.ts`. In production, the load balancer should send that path straight to the API.
- A LiveKit room must fit on one server, so interactive rooms have a member limit. Large audiences need a broadcast stream.

## Making a change

1. Branch from `dev`, the default branch, and open your pull request against it.
2. Find the domain that owns the behaviour, and read its section in the handbook.
3. For a schema change, include a Prisma migration.
4. Write tests, including the failure cases.
5. Run the checks:

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm format:check
```

6. Open a pull request that explains what changed and why, how you tested it, and any known limitations.

For changes to screens, also run `pnpm test:e2e`. The first time, install its browser with `pnpm --filter @betaway/web exec playwright install --with-deps chromium`.

CI runs all of these on every pull request and every push to `dev`.

### What tests should cover

| Change     | Also test                                                |
| ---------- | -------------------------------------------------------- |
| Financial  | Simultaneous requests, retries and partial failure       |
| Realtime   | Reconnection, ordering and duplicate events              |
| Media      | Poor networks and realistic participant numbers          |
| Frontend   | Desktop and mobile, with loading, empty and error states |
| Permission | That users without access are refused                    |

API tests run the whole application against real PostgreSQL and Redis, so start the infrastructure first. They use a separate database, `betaway_test`, and Redis index 1, and clear both. Only email and the football feed are faked. A fake database could not show that transactions, locks and constraints are safe.

Browser tests start the API from `apps/api/e2e/server.mjs`, with test-fixture football on its own database, `betaway_e2e`. They read emails from the local inbox. If the API of `pnpm dev` is already running, Playwright uses it instead, with the development database and no fixtures, and the football tests fail: stop it first.

### Adding a dependency

Prefer a maintained library to writing our own infrastructure. pnpm holds back very recent releases and blocks install scripts by default, which protects us from compromised packages. If either check stops you, find out why before adding an exception in `pnpm-workspace.yaml`.

## Performance

We are designing for 100,000 concurrent connections. **This is a target, and nothing has been load tested yet.** Do not quote it as a capability.

In practice, this means keeping API instances stateless, limiting the work done per request, paginating large lists by key rather than offset, and sending events only to the users who need them. Choose the simplest approach that is correct, and measure before optimising.
