# BETAWAY — Engineering Skills & Architecture Handbook

**Product:** Global P2P Betting & Competition Platform  
**Architecture:** Modular Monolith, designed for horizontal scaling  
**Language:** TypeScript  
**Frontend:** Next.js  
**Backend:** NestJS  
**Database:** PostgreSQL  
**Cache / Coordination:** Redis  
**Realtime Media:** LiveKit + WebRTC + Coturn  
**Background Processing:** BullMQ  
**Target:** 100,000+ concurrent platform connections

---

# 1. ENGINEERING MISSION

Betaway is a global peer-to-peer competition platform where users challenge each other, participate in competitions, follow live sporting events, interact socially and participate in matched opposing positions.

Supported categories include:

- Football, basketball, tennis and other sports.
- Esports: CS2, Dota 2, Valorant, League of Legends.
- Video games: EA Sports FC, Mortal Kombat, Call of Duty.
- Board games: Chess, Ludo, Checkers.
- Casual games: Rock-paper-scissors and similar games.
- Approved user-created competitions.
- Future competitive formats.

The platform must be extensible. Adding a new game or competition format must not require rebuilding the wallet, settlement, matchmaking or user infrastructure.

## Engineering philosophy

1. Reuse mature open-source infrastructure wherever practical.
2. Do not reinvent commodity infrastructure.
3. Build proprietary business logic where Betaway needs differentiation.
4. Correctness before optimization.
5. Security before convenience.
6. Mathematical and algorithmic efficiency must be considered from the beginning.
7. Database consistency before eventual consistency for financial operations.
8. Server-authoritative game and competition execution.
9. Horizontal scalability without premature microservices.
10. Performance must be measured, not assumed.
11. The frontend is a first-class product, not an afterthought.

**Do not implement an algorithm merely because it is sophisticated. Choose the simplest algorithm that satisfies the correctness, complexity and workload requirements.**

---

# 2. TECHNOLOGY STACK

## Frontend

| Technology | Responsibility |
|---|---|
| Next.js | Web application |
| React | Interface composition |
| TypeScript | Type safety |
| Tailwind CSS | Styling |
| shadcn/ui | Accessible primitives, selectively |
| TanStack Query | Server state |
| Zustand | Client state |
| Zod | Validation |
| React Hook Form | Forms |
| Socket.IO Client | Application realtime |
| LiveKit React SDK | Audio/video |
| Framer Motion | Purposeful motion |
| Playwright | E2E testing |

## Backend

| Technology | Responsibility |
|---|---|
| NestJS | Application framework |
| TypeScript | Primary application language |
| PostgreSQL | Durable source of truth |
| Prisma | ORM and migrations |
| Redis | Cache, coordination and presence |
| BullMQ | Background processing |
| Socket.IO | Application WebSockets |
| LiveKit Server SDK | Media orchestration |
| OpenTelemetry | Observability |

## Open-source infrastructure

| Project | Responsibility |
|---|---|
| LiveKit | WebRTC SFU and media infrastructure |
| Pion WebRTC | Underlying WebRTC implementation used by LiveKit |
| Coturn | STUN/TURN connectivity infrastructure |
| PostgreSQL | Persistent relational storage |
| Redis | Distributed ephemeral state |
| BullMQ | Background job processing |
| OpenTelemetry | Tracing and metrics |
| Docker | Local development and packaging |

Official resources:

- LiveKit: https://github.com/livekit/livekit
- LiveKit documentation: https://docs.livekit.io/
- Coturn: https://github.com/coturn/coturn
- PostgreSQL: https://www.postgresql.org/
- Redis: https://redis.io/
- BullMQ: https://docs.bullmq.io/
- OpenTelemetry: https://opentelemetry.io/

Do not write a custom WebRTC media server.

Do not implement custom RTP packet forwarding.

Do not write a custom TURN server.

Do not implement your own video encoder or congestion-control protocol.

Use established infrastructure and focus Betaway engineering on orchestration, access control, competition logic and product experience.

---

# 3. ARCHITECTURE

Start with a modular monolith.

Keep the domains independent enough to extract services when workload or organizational complexity justifies it.

```text
betaway/
├── apps/
│   ├── web/
│   └── api/
│
├── packages/
│   ├── contracts/
│   ├── shared/
│   ├── validation/
│   ├── design-system/
│   └── game-protocol/
│
├── infrastructure/
│   ├── docker/
│   ├── livekit/
│   ├── coturn/
│   ├── database/
│   └── deployment/
│
├── docs/
│   ├── architecture/
│   ├── algorithms/
│   ├── api/
│   ├── security/
│   └── decisions/
│
├── CLAUDE.md
└── skills.md
```

Backend domains:

```text
modules/
├── auth/
├── users/
├── profiles/
├── games/
├── game-engines/
├── game-sessions/
├── competitions/
├── challenges/
├── matchmaking/
├── markets/
├── market-matching/
├── tournaments/
├── wagers/
├── wallets/
├── ledger/
├── payments/
├── currencies/
├── exchange-rates/
├── settlement/
├── disputes/
├── sports-data/
├── esports-data/
├── chat/
├── calls/
├── presence/
├── notifications/
├── achievements/
├── leaderboards/
├── communities/
├── moderation/
├── risk/
├── administration/
└── audit/
```

Each domain should have:

```text
domain/
application/
infrastructure/
presentation/
module.ts
```

The domain layer must not depend on controllers, HTTP requests, Redis clients or ORM implementation details.

Use explicit application services for cross-domain operations.

Avoid circular dependencies.

---

# 4. 100K+ CONCURRENT CONNECTION ARCHITECTURE

The system must be designed around the expectation that 100,000 or more users can be connected to Betaway simultaneously.

This is a capacity objective that must be demonstrated through load testing.

Do not assume one server can handle this workload.

## Important workload distinction

Measure these independently:

- Registered users.
- Concurrent authenticated users.
- Concurrent WebSocket connections.
- Concurrent LiveKit participants.
- Active video publishers.
- Active audio publishers.
- Concurrent competitions.
- Simultaneous market operations.
- Simultaneous financial operations.

100,000 connected users do not imply 100,000 users are publishing video.

The platform must support different activity profiles.

## Proposed architecture

```text
                  USERS
                    |
              CDN / DNS
                    |
             LOAD BALANCER
                    |
       +------------+------------+
       |            |            |
    API Node     API Node     API Node
       |            |            |
       +------------+------------+
                    |
             DOMAIN SERVICES
                    |
       +------------+------------+
       |            |            |
  PostgreSQL      Redis       BullMQ
       |            |            |
       +------------+------------+
                    |
            DURABLE OUTBOX
                    |
             EVENT WORKERS


              REALTIME MEDIA

                  USERS
                    |
             REGIONAL LB
                    |
           LIVEKIT SFU CLUSTER
             /      |      \
          SFU 1   SFU 2   SFU 3
             \      |      /
                 REDIS
                    |
               COTURN
```

This is a logical architecture. Actual network paths and media placement must be designed and benchmarked.

## Stateless application servers

NestJS instances should be horizontally scalable.

Do not keep authoritative user sessions, matchmaking state or financial state exclusively in application memory.

Use:

- Shared session storage where needed.
- Redis for ephemeral coordination.
- PostgreSQL for durable records.
- Durable event publication for critical changes.

## Connection management

Implement:

- Connection authentication.
- Room authorization.
- Heartbeats.
- Reconnection.
- Exponential backoff with jitter.
- Connection cleanup.
- Per-user connection limits.
- Per-IP rate limiting.
- Backpressure.
- Graceful server draining.

Avoid broadcasting every event to every connected user.

Use targeted rooms, subscriptions and interest-based event delivery.

---

# 5. REALTIME AUDIO AND VIDEO — REUSE OPEN SOURCE

This is a major infrastructure decision.

**Betaway must not build its own media transport infrastructure.**

Use LiveKit as the primary WebRTC SFU.

Use Coturn for TURN relay infrastructure where direct connectivity fails.

## Why LiveKit

LiveKit provides:

- WebRTC media routing.
- Selective Forwarding Unit architecture.
- Client SDKs.
- Room and participant management.
- Simulcast support.
- Selective subscriptions.
- Adaptive stream behavior.
- Audio and video tracks.
- Reconnection support.
- Distributed deployment support.
- Server-side access tokens.
- Webhooks.

Its media infrastructure is implemented in Go and uses Pion WebRTC.

Betaway's NestJS application should integrate with LiveKit through its server SDK and APIs.

Do not duplicate LiveKit's responsibilities.

## Responsibilities

### NestJS owns

- User authentication.
- Competition membership.
- Room authorization.
- Participant permissions.
- Call creation.
- Room metadata.
- Access token generation.
- Moderation commands.
- Competition-to-room association.
- Call lifecycle records.
- Webhook processing.

### LiveKit owns

- WebRTC media sessions.
- Audio transport.
- Video transport.
- Media forwarding.
- Track subscriptions.
- Media-related network adaptation.
- Participant media connectivity.

### Coturn owns

- TURN relay connectivity.
- NAT traversal fallback.
- Relay transport support.

Media must not pass through NestJS or Redis.

## SFU architecture

Use an SFU rather than peer-to-peer mesh for group communication.

In mesh networking, each participant must upload a separate media stream to other participants.

That becomes increasingly expensive as participant count increases.

An SFU receives publisher streams and forwards them to interested subscribers without requiring every participant to upload a separate copy to every other participant.

## Critical room-capacity distinction

For self-hosted LiveKit, a room must fit on a single SFU node.

Adding more SFU nodes supports more rooms; it does not automatically make one room infinitely scalable.

Therefore:

- Ordinary competition rooms should have bounded participant counts.
- Small groups can use interactive audio/video.
- Large audiences should use a broadcast architecture.
- Do not place tens of thousands of video subscribers into one ordinary interactive conference room.
- For large audiences, investigate LiveKit egress combined with a CDN-backed HLS or low-latency streaming delivery path.
- Keep a limited number of active speakers on the interactive WebRTC stage.

This distinction is mandatory for the 100k+ target.

## Large event architecture

For a large sports or esports event:

```text
              EVENT BROADCASTER
                      |
                LIVEKIT SFU
                      |
                EGRESS PIPELINE
                      |
                CDN DISTRIBUTION
                 /     |     \
              User   User   User
```

The broadcast stream is distributed through a CDN.

Interactive participants can still use a bounded LiveKit room.

Do not use WebRTC mesh for mass audience delivery.

## Media quality algorithms and mechanisms

Prefer existing LiveKit/WebRTC implementations of:

- Congestion control.
- Network bandwidth estimation.
- Simulcast.
- Scalable Video Coding where supported.
- Selective subscriptions.
- Packet-loss recovery.
- Retransmission.
- Adaptive video quality.
- Jitter buffering.
- Audio prioritization.

Use adaptive video quality based on subscriber bandwidth and visible video size.

Do not subscribe to every video track by default.

Subscribe only to the tracks required by the current interface and user permissions.

Prioritize audio continuity over unnecessary high-resolution video.

Handle:

- Packet loss.
- Jitter.
- High latency.
- Network changes.
- Participant reconnection.
- TURN fallback.
- Camera and microphone permission errors.

## Media capacity testing

Benchmark based on:

- Participants per room.
- Publishers per room.
- Number of subscribed tracks.
- Resolution.
- Frame rate.
- Audio bitrate.
- Video bitrate.
- Packet rate.
- Ingress bandwidth.
- Egress bandwidth.
- CPU consumption.
- Memory consumption.
- Network interface capacity.
- TURN relay percentage.

Use LiveKit's own benchmark tools and realistic client simulations.

Do not make capacity claims based solely on the number of connected sockets.

---

# 6. APPLICATION REALTIME ARCHITECTURE

Use Socket.IO for Betaway application events.

Use LiveKit for audio/video media.

These are separate systems.

Socket.IO handles:

- Competition events.
- Chat.
- Presence.
- Matchmaking updates.
- Live score updates.
- Market updates.
- Notifications.
- Call signaling where applicable.

Every event should have:

```typescript
interface RealtimeEvent<T> {
  eventId: string;
  type: string;
  aggregateId: string;
  sequence: number;
  timestamp: string;
  payload: T;
}
```

Requirements:

- Authentication.
- Authorization.
- Event deduplication.
- Sequence validation.
- Reconnection.
- Missed-event recovery.
- Rate limiting.
- Room isolation.
- Horizontal scaling.

Do not rely on Redis Pub/Sub as the only durable event delivery mechanism.

Use a transactional outbox for important business events.

---

# 7. ALGORITHM ENGINEERING STANDARD

Every performance-sensitive feature must document:

1. The selected algorithm.
2. Why it is appropriate.
3. Time complexity.
4. Space complexity.
5. Expected input size.
6. Worst-case behavior.
7. Concurrency implications.
8. Failure handling.
9. Benchmark strategy.
10. Alternative algorithms considered.

Use Big-O notation, but do not mistake theoretical complexity for real-world performance.

Benchmark actual implementations with realistic distributions.

Prefer bounded work per request.

Avoid algorithms that perform an unbounded full-table scan or iterate through every connected user for each event.

---

# 8. MATCHMAKING ALGORITHMS

Implement constraint-based matchmaking.

## Hard constraints

- Game.
- Game mode.
- Format.
- Currency.
- Agreed stake.
- User eligibility.
- Availability.
- Competition rules.
- Regional restrictions where applicable.

## Soft constraints

- Skill rating.
- Waiting time.
- Connection quality.
- Preferred language.
- Preferred format.

## Candidate selection

Partition queues by compatible hard constraints.

Example:

```text
game:chess
mode:rapid
currency:USD
stake:500
region:eligible-group
```

Use Redis sorted sets or partitioned queues.

Do not scan every user looking for an opponent.

Use a bounded candidate window.

## Skill compatibility formula

Let:

- \(r_u\) = requesting user's rating.
- \(r_c\) = candidate rating.
- \(t\) = request waiting time.
- \(\Delta_0\) = initial rating tolerance.
- \(g\) = tolerance growth rate.
- \(\Delta_{\max}\) = maximum tolerance.

Define:

\[
\Delta(t)=\min(\Delta_{\max},\Delta_0+gt)
\]

A candidate is eligible when:

\[
|r_u-r_c|\leq\Delta(t)
\]

This allows matching flexibility to grow as waiting time increases.

The actual tolerance curve must be tuned using observed completion and satisfaction data.

## Candidate ranking

Use a weighted score:

\[
S(c)=w_rR(c)+w_tT(c)+w_nN(c)+w_pP(c)
\]

Where:

- \(R\) = rating compatibility.
- \(T\) = waiting-time priority.
- \(N\) = network compatibility.
- \(P\) = preference compatibility.

Normalize inputs before scoring.

Never optimize matchmaking to pair users with opponents who are more likely to lose.

## Matching complexity

If a queue contains \(n\) candidates, a full sort costs:

\[
O(n\log n)
\]

Avoid sorting the entire queue for every new request.

Use:

- Redis sorted sets.
- Bounded candidate retrieval.
- Indexed compatibility partitions.
- Atomic candidate reservation.
- Time-based expiry.

Typical bounded candidate evaluation should be approximately:

\[
O(k)
\]

where \(k\) is the number of candidates actually inspected.

Use a distributed reservation mechanism to prevent two workers from matching the same user.

Test:

- Duplicate requests.
- Simultaneous matching.
- Cancellation during matching.
- Expired candidates.
- Worker restart.
- Redis failure.

---

# 9. GAME RATING ALGORITHMS

Use a suitable algorithm for each game.

## Elo

For standard 1v1 competition.

Expected score:

\[
E_A=\frac{1}{1+10^{(R_B-R_A)/400}}
\]

Rating update:

\[
R'_A=R_A+K(S_A-E_A)
\]

Use appropriate K-factors for provisional and established players.

## Glicko-2

Use when rating uncertainty and inactivity matter.

Maintain:

- Rating.
- Rating deviation.
- Volatility.

Do not reduce a player's uncertainty merely because they have created an account.

## TrueSkill

Consider for:

- Team competitions.
- Multiplayer games.
- Variable team sizes.

Maintain per-game rating systems.

Only verified completed competitions should affect rankings.

Test rating updates against known outcomes and edge cases.

---

# 10. MARKET MATCHING ALGORITHMS

The market engine must support peer-to-peer opposing positions.

An unmatched offer is not an accepted wager.

A match requires:

- Compatible market.
- Opposing outcomes.
- Compatible agreed pricing.
- Compatible amounts.
- Valid market state.
- Successful funding reservation.
- Atomic matching.

## Order book

Represent compatible positions using ordered price levels.

Use appropriate indexes for market ID, outcome, price and time priority.

A common price-time priority rule is:

1. Better compatible price first.
2. Earlier order first at equal price.

Do not load the entire market order book for each incoming order.

Use indexed candidate retrieval.

## Matching process

1. Validate order.
2. Validate market status.
3. Retrieve compatible opposing orders.
4. Check price compatibility.
5. Reserve funds.
6. Atomically match positions.
7. Persist the match.
8. Publish an event through the outbox.

All critical steps must be retry-safe.

If partial matching is supported, track filled and remaining quantities precisely.

Do not use JavaScript floating-point arithmetic for price or financial calculations.

Use integer ticks or exact decimal arithmetic.

---

# 11. TOURNAMENT ALGORITHMS

Support:

- Single elimination.
- Double elimination.
- Round robin.
- Swiss.

Use deterministic bracket generation.

For single elimination, the next power-of-two bracket size is:

\[
B=2^{\lceil\log_2(N)\rceil}
\]

Byes:

\[
\text{Byes}=B-N
\]

For a complete single-elimination tournament with \(N\) participants:

\[
\text{Matches}=N-1
\]

Round-robin match count for \(N\) participants:

\[
M=\frac{N(N-1)}{2}
\]

Do not regenerate brackets on every request.

Persist the bracket and match assignments.

Tournament progression must be idempotent and recoverable after worker restarts.

---

# 12. DISCOVERY AND RECOMMENDATION ALGORITHMS

Build deterministic filtering before sophisticated recommendation models.

Filter out:

- Expired competitions.
- Unavailable users.
- Cancelled competitions.
- Ineligible users.
- Invalid competition formats.

Use a relevance score based on:

- Game preference.
- Availability.
- Skill compatibility.
- Social relationships.
- Freshness.
- Competition format.
- Community relevance.

Use cursor-based pagination.

Do not use OFFSET pagination for large, frequently changing feeds.

A suitable keyset query should use an indexed, stable ordering tuple, such as:

```text
(created_at, id)
```

With appropriate indexes, retrieving the next page should avoid scanning all preceding records.

Target approximately:

\[
O(\log n+k)
\]

for indexed lookup plus page retrieval, depending on the query plan.

Only introduce machine-learning ranking when there is enough reliable data to justify it.

Do not optimize recommendations around users' likelihood of losing or spending more money.

---

# 13. LEADERBOARD ALGORITHMS

Support:

- Global.
- Per-game.
- Friends.
- Community.
- Weekly.
- Monthly.
- Seasonal.

Use:

- PostgreSQL for authoritative historical records.
- Redis sorted sets for fast ranking reads.
- Background aggregation for large historical datasets.

Do not recalculate an entire leaderboard for every competition result.

Update relevant aggregates incrementally.

For ranking retrieval:

\[
O(\log n+m)
\]

is a useful target for sorted-set insertion/range retrieval, where \(m\) is the number of returned entries.

Use deterministic tie-breaking.

---

# 14. RATE LIMITING AND TRAFFIC CONTROL

Implement token-bucket rate limiting.

Let:

- \(C\) = bucket capacity.
- \(r\) = refill rate.
- \(t\) = elapsed time.

The available tokens are:

\[
T_{\text{new}}=\min(C,T_{\text{old}}+rt)
\]

A request is allowed only if enough tokens remain.

Apply limits by:

- Account.
- IP address.
- Endpoint.
- Device/session where appropriate.
- Resource.
- Action type.

Critical endpoints:

- Authentication.
- Registration.
- Challenge creation.
- Matchmaking.
- Game actions.
- Chat.
- Market orders.
- Payments.
- Withdrawals.

Use atomic Redis operations, such as Lua scripts, for distributed rate-limit updates.

Do not trust frontend rate limits.

---

# 15. QUEUEING, BACKPRESSURE AND RETRIES

Use bounded queues.

Never allow an overloaded service to accumulate unlimited work.

Implement:

- Queue capacity limits.
- Backpressure.
- Worker concurrency limits.
- Dead-letter handling.
- Job deduplication.
- Retry budgets.
- Exponential backoff.
- Random jitter.

For retry number \(i\):

\[
d_i=\min(d_{\max},d_0 2^i)+J
\]

where \(J\) is a bounded random jitter.

Do not retry non-recoverable errors indefinitely.

Use circuit breakers around unstable external dependencies.

Do not allow slow clients to block event processing for healthy clients.

Drop or coalesce non-critical ephemeral updates when necessary, but never silently drop critical financial or settlement events.

---

# 16. DISTRIBUTED LOAD BALANCING AND SHARDING

Design partitioning around the aggregate that owns the work.

Examples:

- Competition ID.
- Market ID.
- Game session ID.
- Room ID.

Use consistent or rendezvous hashing where stable ownership assignment is useful.

For assigning a room to an available media node, consider:

- Available capacity.
- CPU utilization.
- Memory.
- Network bandwidth.
- Existing room load.
- Geographic proximity.

Do not assign rooms solely by round-robin when node workloads vary significantly.

A practical alternative for ordinary application workloads is the power-of-two-choices algorithm:

1. Randomly select two eligible nodes.
2. Compare their normalized load.
3. Assign the request to the less-loaded node.
4. Respect hard capacity limits.

Normalize the load metrics rather than comparing raw CPU percentages alone.

Rebalance only when necessary. Avoid moving active sessions without a controlled migration strategy.

For financial data, preserve aggregate ownership and transactional integrity. Do not distribute ledger writes across independent databases without a deliberate consistency design.

---

# 17. GAME RUNTIME AND STATE MACHINES

Every game must implement a common server-authoritative interface.

```typescript
interface GameEngine<State, Move, Result> {
  initialize(
    participants: string[],
    config: unknown,
  ): State;

  validateMove(
    state: State,
    participantId: string,
    move: Move,
  ): boolean;

  applyMove(
    state: State,
    participantId: string,
    move: Move,
  ): State;

  isFinished(state: State): boolean;

  calculateResult(state: State): Result;
}
```

Use explicit state machines.

Persist important game events.

Requirements:

- Deterministic validation where possible.
- Sequence numbers.
- Replay support.
- Duplicate-move prevention.
- Reconnection.
- Out-of-turn protection.
- Versioned rules.

Do not trust client-calculated results.

---

# 18. SOCIAL CHAT AND CALLS

A competition room must bring together:

- Competition interface.
- Participants.
- Chat.
- Audio.
- Video.
- Presence.
- Event timeline.
- Scores.
- Statistics.
- Moderation.

Persist chat messages.

Use WebSockets for delivery.

Use LiveKit for audio/video.

Use Redis for ephemeral presence.

Use PostgreSQL for durable messages and room records.

All operations require room membership authorization.

Implement message ordering where necessary.

Do not make the chat database a bottleneck for every transient presence update.

---

# 19. FINANCIAL INFRASTRUCTURE

Use double-entry accounting.

Never use a mutable wallet balance as the sole financial record.

Every transaction must satisfy:

\[
\sum Debits=\sum Credits
\]

Implement:

- Available balances.
- Locked balances.
- Payment clearing.
- Withdrawal clearing.
- Refund accounts.
- Platform revenue.
- Promotional credits.

Use atomic database transactions.

Use idempotency keys.

Use row locking or conditional balance updates to prevent concurrent overspending.

Use a transactional outbox for durable financial events.

Settlement must:

1. Verify the result.
2. Verify the matched position.
3. Verify unsettled status.
4. Calculate the result.
5. Calculate fees.
6. Create balanced ledger entries.
7. Update settlement status.
8. Publish a durable event.
9. Notify users.

Retries must never create duplicate payouts.

---

# 20. GLOBAL CURRENCIES AND TOKENS

USD is the primary reporting and default display currency.

Support ISO 4217 currencies where provider and jurisdiction support permit.

Examples:

USD, EUR, GBP, NGN, CAD, AUD, GHS, KES and ZAR.

Requirements:

- Explicit transaction currency.
- Integer minor units or exact decimal arithmetic.
- Currency-specific precision.
- Historical FX rate retention.
- Transparent conversion fees.
- No silent currency conversion.

Cash and virtual tokens must be separate ledgers.

Initial tokens should be free or promotional and non-withdrawable.

---

# 21. AUTHENTICATION AND VERIFICATION SCOPE

Anonymous accounts are not part of the current direction.

Require registration for account-based features.

Current implementation includes:

- Email registration.
- Email verification.
- Authentication.
- Secure sessions.
- Password recovery.
- User profiles.
- Account security.

Age and identity verification integrations are out of current development scope.

Do not invent verification results or mark users verified without a genuine verification process.

Keep eligibility and compliance boundaries explicit.

Betaway accepts real-money bets. Peer-to-peer betting is core product scope, not an optional module.

Real-money betting is released per jurisdiction. A jurisdiction is switched on only when all of these are live for it:

- The required licence or legal approval.
- Age verification.
- Identity verification (KYC) and anti-money-laundering (AML) checks.
- Geolocation enforcement.
- Deposit, stake and loss limits, and self-exclusion.
- The ledger, escrow and settlement, with passing transaction-safety tests.

Enforce the jurisdiction switch on the server.

Product copy describes Betaway as a betting platform. It must not say that Betaway does not accept bets, and must not offer a bet that the user cannot place.

---

# 22. DATABASE ENGINEERING

Use PostgreSQL.

Important entities:

```text
User
UserProfile
UserSession
Game
GameMode
GameRuleVersion
Competition
CompetitionParticipant
CompetitionEvent
CompetitionResult
Challenge
MatchmakingRequest
Tournament
TournamentParticipant
TournamentMatch
Market
MarketOutcome
MarketOrder
MatchedPosition
Wager
Wallet
LedgerAccount
LedgerTransaction
LedgerEntry
Payment
Withdrawal
Currency
ExchangeRate
ChatRoom
ChatMessage
CallSession
Notification
Achievement
LeaderboardEntry
Community
Dispute
AuditLog
OutboxEvent
```

This list is a set of candidates, not a schema to create up front. Each model must pass the rules below when its feature is built.

## Model design: normalize, but do not over-normalize

Every model must have a reason to exist. State that reason in a comment above the model in `schema.prisma`.

Give something its own table when at least one of these is true:

- It has its own identity or lifecycle.
- One parent can have many of them.
- Several other models reference it.
- It needs its own constraints, access rules, retention or audit history.
- It is written at a very different rate from its parent, and measurements or expected load show contention.

Otherwise, make it columns on the model that owns it. Do not split a table only because the fields form a neat group. A one-to-one table needs a specific justification.

Start from the queries:

- List the main reads and writes before designing the tables.
- If a common read needs many joins, reconsider the model boundaries.
- Use an enum or check constraint for a small fixed set of values, not a lookup table, unless the values carry data or change at runtime.

Denormalize deliberately:

- Duplicate a value only to serve a known, frequent read, or to preserve history, such as the fee rate or rule version that applied at the time.
- Document the source of truth and how the copy stays correct. Update both in one transaction where staleness is not acceptable.
- Never let a copied or cached balance replace the ledger as the financial record.

Prevent N+1 queries:

- Never run a query per item inside a loop. Fetch related rows with a join, a Prisma `include` or `select`, or one batched `IN` query.
- Select only the fields needed, and bound every nested list.
- Check the number of queries issued by list endpoints in tests.

Joins on indexed keys are normal. The goal is to avoid unnecessary joins, not every join.

## Database requirements

Use:

- Foreign keys.
- Unique constraints.
- Check constraints.
- Appropriate indexes.
- Transactions.
- Versioned migrations.
- Explicit state representations.

Avoid JSONB as a substitute for proper relational models.

Use JSONB for genuinely variable metadata.

Document indexes for high-volume queries.

Use EXPLAIN ANALYZE for important query plans.

Avoid unbounded queries.

Use keyset pagination for large feeds.

Use connection pooling.

Do not introduce database sharding before measurements justify it.

---

# 23. REDIS AND BACKGROUND JOBS

Redis handles:

- Presence.
- Caching.
- Matchmaking queues.
- Rate limiting.
- Distributed coordination.
- Short-lived reservations.
- WebSocket scaling.

PostgreSQL remains authoritative for durable financial and business records.

Use BullMQ for:

- Notifications.
- Payment reconciliation.
- Sports data ingestion.
- Result verification.
- Settlement orchestration.
- Leaderboard aggregation.
- Cleanup.
- Scheduled tasks.

Jobs must be idempotent, retry-safe and observable.

Use outbox processing for critical events.

---

# 24. FRONTEND PRODUCT DESIGN

Betaway must not look like a generic AI-generated SaaS dashboard.

Avoid:

- Excessive purple/blue gradients.
- Unnecessary glassmorphism.
- Random glowing borders.
- Generic dashboard templates.
- Decorative charts.
- Oversized empty hero sections.
- Unnecessary rounded cards around every element.
- Random animations.

The visual direction combines premium sports broadcasting, competitive gaming and modern financial-product clarity.

## Visual identity

Starting palette:

| Role | Direction |
|---|---|
| Main background | Near-black slate |
| Secondary surfaces | Graphite |
| Main text | Cool white |
| Secondary text | Slate grey |
| Actions and selected options | Yellow |
| The two sides of a market | Blue and pink |
| Live | Red |
| Money won | Green |
| Warning | Amber |
| Error | Light red |

Boards, pieces and dice look like the real objects, and do not use the interface's colours.

Typography:

- Archivo for everything, narrower for headings, scores and odds.

Use tabular numerals for scores, odds, balances and time.

## Main experiences

### Home / Discovery

- Featured competitions.
- Live sports.
- Esports.
- Open challenges.
- Recommended opponents.
- Active competitions.
- Communities.
- Recent activity.

### Live event discovery

- Live / upcoming / completed.
- Event scores.
- Team information.
- Timelines.
- Statistics.
- Available markets.
- Market suspension.
- Update timestamps.

Use compact event rows and rich expanded details.

### Competition room

- Competition details.
- Participant information.
- Scoreboard.
- Rules.
- Chat.
- Audio/video controls.
- Timeline.
- Evidence.
- Dispute and reporting.

### Wallet

- Available balance.
- Locked balance.
- Currency.
- Transaction history.
- Funding and withdrawal activity where supported.

### User profiles

- Avatar.
- Username.
- Game-specific rankings.
- Competition history.
- Achievements.
- Communities.

## Design system

Create reusable components:

```text
LiveEventRow
CompetitionCard
ChallengeCard
MarketRow
OddsDisplay
Scoreboard
ParticipantAvatar
UserRating
CompetitionTimeline
WalletBalance
TransactionRow
MatchmakingStatus
GameCategoryNavigation
LiveIndicator
CallControls
```

Not everything needs to be a card.

Use whitespace, typography, dividers and hierarchy intentionally.

Support desktop, laptop, tablet and mobile.

Every screen must handle loading, empty, error and success states.

Motion must communicate state changes rather than merely decorate the interface.

---

# 25. SECURITY

Implement:

- Secure password hashing.
- Authentication guards.
- Role-based authorization.
- Resource-level authorization.
- Input validation.
- Rate limiting.
- Secure sessions.
- CSRF protection where applicable.
- Secure HTTP headers.
- Webhook signature verification.
- Audit logging.
- Secrets management.
- Sensitive-data redaction.

Protect against:

- Account takeover.
- Credential stuffing.
- Fake results.
- Collusion.
- Replay attacks.
- Duplicate transactions.
- WebSocket room hijacking.
- Malicious uploads.
- Bot abuse.

Never trust frontend wallet balances, game results, permissions or market outcomes.

---

# 26. OBSERVABILITY

Use OpenTelemetry.

Track:

- API p50/p95/p99 latency.
- Error rate.
- Database query latency.
- Redis latency.
- Queue depth.
- Worker failures.
- WebSocket connection count.
- WebSocket message latency.
- Matchmaking wait time.
- Match success rate.
- Media packet loss.
- Media jitter.
- Media round-trip time.
- Video quality adaptation.
- TURN relay percentage.
- SFU CPU.
- SFU memory.
- SFU bandwidth.
- Settlement latency.
- Payment reconciliation failures.

Use structured logs.

Create alerts for financial inconsistencies, repeated settlement failures, queue backlogs and media degradation.

Do not log credentials or sensitive information.

---

# 27. PERFORMANCE TARGETS AND LOAD TESTING

The initial capacity objective is 100,000+ concurrent platform connections.

Do not claim the platform supports this until demonstrated.

Suggested initial targets:

| Operation | Target |
|---|---|
| Ordinary API reads | p95 below 200 ms |
| Challenge creation | p95 below 300 ms |
| Matchmaking | p95 below 500 ms |
| In-region application events | p95 below 150 ms |
| Internal settlement | p95 below 500 ms, excluding external dependencies |

These are objectives, not guarantees.

## Required test scenarios

- 10k concurrent WebSocket connections.
- 25k concurrent WebSocket connections.
- 50k concurrent WebSocket connections.
- 100k concurrent WebSocket connections.
- Sudden connection spikes.
- Mass reconnect after network interruption.
- Concurrent matchmaking.
- Concurrent market matching.
- High chat volume.
- Media publishers and subscribers.
- TURN-heavy connectivity.
- Worker restart.
- Redis failure.
- PostgreSQL failover.
- Duplicate payment webhooks.
- Settlement retries.

Use k6, purpose-built WebSocket clients and LiveKit's benchmarking tools.

Measure p50, p95 and p99.

Measure CPU, memory, bandwidth, queue depth, dropped messages and database saturation.

Test realistic traffic distributions.

A 100k socket test alone does not prove the platform can handle 100k active competitors, media publishers or financial transactions.

---

# 28. DEVELOPMENT ROADMAP

## Phase 1 — Foundation

- Monorepo.
- Next.js.
- NestJS.
- PostgreSQL.
- Redis.
- Docker Compose.
- Shared contracts.
- Design tokens.
- Authentication.
- User profiles.
- CI.
- Initial polished application shell.

## Phase 2 — Competition foundation

- Game catalogue.
- Competition lifecycle.
- Challenge creation.
- First playable game.
- Game engine interface.
- Competition room.
- Realtime events.

## Phase 3 — Social and media

- Chat.
- Presence.
- LiveKit integration.
- Coturn integration.
- Room authorization.
- Audio/video controls.
- Reconnection.
- Media observability.
- Initial media load tests.

## Phase 4 — Matchmaking and tournaments

- Constraint-based matchmaking.
- Skill rating.
- Tournament engine.
- Leaderboards.
- Discovery.

## Phase 5 — Financial foundations

- Ledger.
- Wallet.
- Currency system.
- Virtual tokens.
- Transaction history.
- Reconciliation infrastructure.

## Phase 6 — Markets and live events

- Sports data adapters.
- Live scores.
- Market engine.
- P2P matching.
- Market suspension.
- Result verification.
- Test-mode settlement.

## Phase 7 — Scale and production hardening

- Multi-node application deployment.
- Distributed LiveKit deployment.
- Regional routing.
- Load testing.
- Security testing.
- Failure injection.
- Observability.
- Backup and recovery.
- Compliance review.

Real-money betting goes live per jurisdiction through the release gate in section 21.

---

# 29. AGENT IMPLEMENTATION RULES

Before implementing:

1. Inspect the repository.
2. Read existing architecture.
3. Identify the correct domain.
4. Inspect existing dependencies.
5. Review official documentation for infrastructure integrations.
6. Produce an implementation plan.

During implementation:

1. Reuse existing libraries.
2. Avoid custom infrastructure when an appropriate maintained project exists.
3. Keep modules focused.
4. Validate all external inputs.
5. Write tests.
6. Run type checking.
7. Run linting.
8. Review performance.
9. Review concurrency and security implications.

After implementation:

1. List changed files.
2. Explain important decisions.
3. Report tests.
4. Report failures honestly.
5. Document limitations.
6. Identify next steps.

Do not implement the whole platform in one pass.

Do not introduce Kafka, Kubernetes or microservices without evidence.

Do not replace an established library with a homegrown implementation simply because it is easier to customize.

Do not claim a feature works when it is mocked.

---

# 30. DEFINITION OF DONE

A feature is complete only when:

- Business behavior works.
- Domain boundaries are respected.
- API contracts are documented.
- Authorization is enforced.
- Relevant tests pass.
- Error and loading states exist.
- Responsive layouts are checked.
- Observability is considered.
- Security implications are reviewed.
- Documentation is updated.

Financial features require transaction-safety and idempotency tests.

Realtime features require reconnection, ordering and duplicate-event tests.

Media features require realistic network and capacity testing.

Frontend features require desktop and mobile review.

---

# 31. FIRST ASSIGNMENT

Do not implement all of Betaway immediately.

First:

1. Inspect the repository.
2. Produce an architecture assessment.
3. Create or update CLAUDE.md.
4. Read this skills.md.
5. Establish the monorepo.
6. Configure Next.js and NestJS.
7. Configure PostgreSQL and Redis.
8. Add shared TypeScript contracts.
9. Build the initial design system.
10. Implement authentication.
11. Build a polished landing page and application shell.
12. Integrate a local LiveKit development environment.
13. Establish room authorization and token generation.
14. Implement a minimal audio/video competition room.
15. Add automated tests and CI.

The first visual deliverable must include:

- A polished landing page.
- An authenticated home screen.
- A responsive navigation system.
- A live-event component with clearly labelled sample data.
- A competition room UI.
- An audio/video control interface.

The first infrastructure deliverable must include:

- Running PostgreSQL.
- Running Redis.
- Running NestJS.
- Running Next.js.
- Running LiveKit.
- Documented local development setup.

Do not implement custom RTP, custom WebRTC forwarding or a custom media server.

---

# FINAL ENGINEERING PRINCIPLE

**Betaway must reuse the best existing infrastructure and engineer its competitive advantage on top of it.**

We are not building a new WebRTC protocol, a new database, a new queue or a new media server.

We are building a high-performance global competition platform.

The standard is not simply that the application works.

It must remain correct under concurrency, resilient under failure, efficient under load, observable in production and visually distinctive.

Build for 100k+ connections through measured engineering, not assumptions.

