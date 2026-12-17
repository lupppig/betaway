# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Primary: friends who compete.** People who already play each other and want one place to challenge, talk and settle who won. They arrive in small groups, usually because one of them sent an invitation. The person who receives that invitation may know nothing about the product.

Later audiences, in no confirmed order: competitive gamers looking for opponents at their level, casual game players, and sports fans.

## Product Purpose

Betaway is a peer-to-peer betting platform. People stake on contests against people they know, and later against people they don't. Each competition has a room where participants can play or follow the contest, talk to each other and see the result.

It should become where a group goes to settle who is better. No success metrics have been set.

## Positioning

People compete against each other, never against the platform. The contest and the conversation happen in the same room.

## Operating Context

- A challenge usually starts in a group chat or in person, outside the product.
- Participants may be on a phone or a computer, with changing network quality. Audio and video must tolerate that.
- Betaway will run some games itself, such as chess or rock-paper-scissors. Others happen elsewhere, such as EA Sports FC, and need a way to confirm the result.

## Capabilities and Constraints

**Working now:** registration, email confirmation, sign-in, password recovery, a display name, and a heads-or-tails chip toss that stakes and stores nothing.

**Rooms work:** a signed-in user can open a room, invite people with a link, and hold an audio and video call of up to 8 people. Members can write to each other in the room's text chat. The host can remove a member, but not one who has accepted a match, until it ends. Members can play rock-paper-scissors or a dice duel there with 2 to 8 players, chess or checkers with 2, and Ludo with 2 to 4. The server rolls all dice. In the dice duel they are shown once everyone has rolled. Chess and checkers have a clock for each player, resignation and draws. Everyone else in the room can watch. Finished matches give each player a private record: wins, losses, head-to-head scores and past matches. Members also see their room's past matches.

**Stakes work with test money only.** Every player starts with ₦10,000 of test money, which has no value. Deposits and withdrawals are simulated: no payment company is connected, and the player chooses the result on a page titled "Simulated payment". Whoever opens a match sets the stake and the prize split: winner takes all, top two, top three, or custom percentages that add up to 100. A draw returns both stakes. Betaway takes no fee. Every screen that shows a stake, pot or prize must say that it is test money.

**Esports betting works on simulated matches, with test money only.** It is an exchange: players bet against each other, never against Betaway. A player takes the best odds on offer or offers odds of their own, pre-match and in-play, on the match winner and each map winner. An offer that nobody takes is not a bet, and its stake is returned. Betaway takes no fee. The teams, scores and results are invented, because no data company is connected. Every screen that lists these matches must say that they are simulated.

**Not built:** real-money stakes, real deposits and withdrawals, betting on real matches, every other game, ratings, matchmaking, tournaments, rankings and communities. Never present these as available. Sample data must be labelled as sample data.

**Betting**

- The spirit of gambling belongs everywhere: risk, nerve, calling it, and somebody losing. Chips, slips, odds and stakes are part of the product's language.
- Betaway is a real-money P2P betting platform. Copy says so, and never says that Betaway does not accept bets.
- Betting is released per jurisdiction through the gate in section 21 of the [handbook](../../skills.md). Until it is live, say "Real-money betting opens at launch", and label every control that places a stake as test money.
- Nothing may pressure people to chase a loss or spend more.

**Terms**

- _Competition_: any contest between people.
- _Challenge_: an invitation to compete.
- _Room_: where a competition takes place and its participants talk.
- _Bet slip_: the record of a challenge's terms: opponents, game, format and stake.
- _Stake_: the amount each side commits.
- _Odds_: always decimal, such as 1.90.
- _Market_: a question people can take positions on, such as match winner. It is open, suspended or closed.
- _Offer_: odds and a stake that a player puts up for others to take. The part that is taken is _matched_ and becomes a bet.
- _Pre-match_ and _in-play_: before and after an event starts.
- _Settle_: apply the verified result to a bet slip or market.

**Undecided**

- How results are confirmed for games played elsewhere.
- Whether someone can open an invitation before creating an account. The handbook requires an account to take part.

## Brand Commitments

- The voice is competitive and a little ruthless between friends. It never mocks someone for losing money.
- Copy is precise. Use the standard industry term and state exactly what happens. Slogans belong only in display headlines, never in instructions, labels or status text.
- "Betaway" is a working name and may change. Do not build the visual identity, illustrations or wordplay around it.
- Section 24 of the [handbook](../../skills.md) is binding for visual direction.

## Evidence on Hand

- The working account screens and the technical documentation in this repository.
- There are no users, testimonials, press, partners, photographs or usage figures. Do not invent them.
- The 100,000-connection figure is an untested engineering target. Do not use it publicly.

## Product Principles

1. **Built for the group.** Judge each decision by whether it helps a few friends start, play and settle a competition.
2. **The invited friend matters most.** Someone who arrives from a link should understand what they were invited to and by whom.
3. **The result must be believed.** Show how it was decided, and give people a way to dispute it.
4. **Talking is part of competing.** Keep the contest and the conversation together.
5. **Only promise what works.**

## Accessibility & Inclusion

No standard has been chosen. Existing screens support keyboard use and announce errors to screen readers, and new screens should do the same.
