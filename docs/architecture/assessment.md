# Architecture assessment

Written 16 December 2026, at the start of the project. The repository contained only a `.gitignore`, so there was no existing code to assess. This document reviews the plan in [skills.md](../../skills.md), records the decisions made so far, and lists what must be settled before later phases.

## Verdict

The plan is sound: a modular monolith on PostgreSQL, with Redis for temporary state and LiveKit for media. The main risks are in the product rules, especially how results are verified for games we do not run. Four points in the specification need a decision before the work that depends on them.

## Open questions

### 1. Results for games we do not run

**Decide before supporting any external game.**

The handbook requires every game to be server-authoritative. That works for chess or rock-paper-scissors, which we run. It cannot work for CS2, EA Sports FC or real sports.

Recommendation: support two kinds of competition.

- **Hosted:** our game engine decides the result.
- **External:** the result comes from an official data provider where one exists. Otherwise both participants confirm it, with evidence and a dispute process.

The result should record how it was verified, so settlement can apply stricter rules to weaker sources.

### 2. The game engine interface is incomplete

**Decide before building the first game.**

The proposed `GameEngine` interface cannot express:

- **Randomness**, such as Ludo dice. The server must generate and record it for replays to work.
- **Time**, such as a chess clock expiring when nobody has moved.
- **Hidden information**, such as a rock-paper-scissors choice. Each player needs a filtered view of the state.
- **Reasons for rejection.** `validateMove` returns only true or false.

Recommendation: pass time and randomness in as recorded inputs, add a per-player view, and return a reason when a move is rejected. Building rock-paper-scissors first would test hidden information early, at low cost.

### 3. Stakes are scheduled before the ledger

**Decide before matchmaking.**

Matchmaking filters by stake in Phase 4, but the ledger that can reserve a stake arrives in Phase 5.

Recommendation: launch matchmaking without stakes, and add them once the ledger can reserve funds atomically.

### 4. Exact stakes may leave queues empty

**Review when stakes are added.**

Separate queues for each game, mode, currency, region and exact stake could leave most queues with one person waiting. A small set of fixed stake levels would keep more players in each queue.

## Decisions

| Decision                                                      | Reason                                                                                                                           |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Follow the first assignment where it differs from the roadmap | It asks for a minimal LiveKit room now, while the roadmap places media in Phase 3. An early room tests the riskiest integration. |
| Create packages and modules only when needed                  | Empty folders suggest structure that does not exist.                                                                             |
| pnpm workspaces without a build orchestrator                  | Four workspace projects build quickly. Reconsider if builds become slow.                                                         |
| TypeScript 6.0                                                | typescript-eslint and eslint-config-next do not support version 7 yet.                                                           |
| Prisma 7.10.1, pinned exactly                                 | npm's `latest` tag points to an 8.0 release candidate.                                                                           |
| NestJS 12.6                                                   | 12.7 was one day old, and had already needed a regression fix.                                                                   |
| Next.js 16.5.2, exempt from the release-age check             | It fixes high-severity vulnerabilities in earlier versions.                                                                      |
| Readiness excludes LiveKit                                    | A media outage should not take the rest of the platform offline.                                                                 |
| No Coturn locally yet                                         | Browsers on the same machine reach LiveKit directly. It is needed before testing across real networks.                           |

## Main risks

| Risk                                                 | Response                                                                                                                                                      |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wagering is regulated, and the rules vary by country | Release betting per jurisdiction through the gate in section 21 of the handbook. Get legal advice before designing payment flows, because it may change them. |
| Collusion and false results                          | Record how each result was verified, and build disputes and audit logs before stakes.                                                                         |
| Concurrency errors in financial code                 | Test against a real PostgreSQL database with simultaneous requests.                                                                                           |
| The 100,000-connection target is unproven            | Load test in stages from 10,000, and publish only measured results.                                                                                           |
| Large audiences in one LiveKit room                  | Limit interactive rooms, and use a broadcast stream for large events.                                                                                         |

## Next steps

1. Continuous integration, running the checks contributors now run by hand.
2. Accounts: registration, email verification, sessions and password recovery. This brings the first database models and migration.
3. Design system, landing page and application shell.
4. Room authorization, LiveKit tokens and a minimal audio/video room.
