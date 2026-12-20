# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Primary: people who already bet.** Experienced bettors who know odds, markets and stakes, and want better prices than a bookmaker gives. They bet against strangers anywhere in the world, on football and on games of skill and chance that they play themselves. They compare Betaway with the betting sites they use now, and judge it by odds, liquidity, speed and how safe their money looks.

**Secondary: people who play someone they know.** They arrive from an invite link and settle it in a private room. The person who receives the link may know nothing about the product.

## Product Purpose

Betaway is a peer-to-peer betting platform. Players bet against each other on events, and play each other for stakes. Escrow holds every stake until the result is settled. No success metrics have been set.

## Positioning

A betting exchange and a games lobby in one wallet. People bet against people, never against the house.

## Operating Context

- Most visits start at the odds or the lobby. Visitors look before they register.
- Bettors act within seconds during live events. Odds, stake and payout must be readable at a glance.
- Participants may be on a phone or a computer, with changing network quality. Audio and video must tolerate that.
- Betaway will run some games itself, such as chess or rock-paper-scissors. Others happen elsewhere, such as EA Sports FC, and need a way to confirm the result.

## Capabilities and Constraints

**Working now:** registration, email confirmation, sign-in, password recovery, and a display name. Other players see an alias, such as "Player 3FA9C1", never the username; a player can choose to show their name in a room. Players can block and report each other. Reports are stored, but there is no review screen yet, so do not claim reports are acted on quickly. Visitors can see the odds and the open challenges without an account.

**The public lobby works with test money.** A player posts a challenge with a game, a stake and its terms, or takes one from a stranger. The winner takes the pot. There are no ratings.

**Rooms work:** a signed-in user can open a room, invite people with a link, and hold an audio and video call of up to 8 people. Members can write to each other in the room's text chat. The host can remove a member, but not one who has accepted a match, until it ends. Members can play rock-paper-scissors or a dice duel there with 2 to 8 players, chess or checkers with 2, and Ludo with 2 to 4. The server rolls all dice. In the dice duel they are shown once everyone has rolled. Chess and checkers have a clock for each player, resignation and draws. Everyone else in the room can watch. Finished matches give each player a private record: wins, losses, head-to-head scores and past matches. Members also see their room's past matches.

**Stakes work with test money only.** Every player starts with ₦10,000 of test money, which has no value. Deposits go through Paystack in test mode when the API has a Paystack test key: the player pays with a Paystack test card, and no real money moves. Without a key, deposits are simulated. Withdrawals are always simulated: the player chooses the result on a page titled "Simulated payment". Whoever opens a match sets the stake and the prize split: winner takes all, top two, top three, or custom percentages that add up to 100. A draw returns both stakes. Betaway takes no fee. The bar under the header says on every screen that money is test money. Stakes are held in a separate ledger account for each match and market, which the interface calls escrow. It is not a licensed escrow service, so do not say that it is.

**Football betting works with test money only.** Esports betting is built but switched off: Betaway starts with football. It is an exchange: players bet against each other, never against Betaway. A player takes the best odds on offer or offers odds of their own, pre-match and in-play, on home, draw, away, total goals and both teams to score. An offer that nobody takes is not a bet, and its stake is returned. Betaway takes no fee. The fixtures, live scores and results are real, from Sportmonks: the Premier League, the Bundesliga, the Danish Superliga and the Scottish Premiership. Scores can arrive about 30 seconds late, which is acceptable for test money only. Matches are never invented. Without the Sportmonks key no new ones arrive, only those saved before are shown, and the screens say when there are none. Bets on the matches that an earlier version invented stay in My bets and are labelled Simulated.

**Challenges can be shared:** a player can send a challenge by link on WhatsApp, Telegram, X, Facebook and LinkedIn, or copy a message for Instagram and Discord. They choose whether anyone in the lobby can take it, or only people with the link. The game starts when someone takes it.

**Profit and loss works:** a player sees their running profit over the last day, week, month or year, with what they staked, their return on stakes, win rate, biggest win and loss, and a breakdown by game. Losses are shown as plainly as wins.

**Not built:** real-money stakes, real deposits and withdrawals, real-money betting on any match (test money on real fixtures works), sports other than football, every other game, ratings, tournaments, rankings and communities. Never present these as available. Sample data must be labelled as sample data.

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

- The voice is direct and professional, like a good trading or betting desk. It never mocks someone for losing money.
- Copy is precise. Use the standard industry term and state exactly what happens. Slogans belong only in display headlines, never in instructions, labels or status text.
- "Betaway" is a working name and may change. Do not build the visual identity, illustrations or wordplay around it.
- Section 24 of the [handbook](../../skills.md) is binding for visual direction.

## Evidence on Hand

- The working account screens and the technical documentation in this repository.
- There are no users, testimonials, press, partners, photographs or usage figures. Do not invent them.
- The 100,000-connection figure is an untested engineering target. Do not use it publicly.

## Product Principles

1. **Odds first.** The quickest path on every betting screen goes from the odds to the slip to the bet.
2. **Show where the money is.** Say what is staked, what is in escrow, what it pays and who can release it.
3. **The result must be believed.** Show how it was decided, and give people a way to dispute it.
4. **Strangers need proof.** Show an opponent's record before someone stakes against them.
5. **Only promise what works.**

## Accessibility & Inclusion

No standard has been chosen. Existing screens support keyboard use and announce errors to screen readers, and new screens should do the same.
