# Design

How the web app looks, and why. The tokens are in `app/globals.css`. Section 24 of the [handbook](../../skills.md) sets the direction.

## Reference

Established betting sites and exchanges: sports and games on the left, dense rows of odds in the middle, the bet slip on the right. Bettors know this layout, so we keep it. What is ours is the pair of colours: every bet has a person on each side.

## Colour

| Token                                            | Use                                                    |
| ------------------------------------------------ | ------------------------------------------------------ |
| `ground`, `surface`, `surface-raised`            | Page, panel, control inside a panel                    |
| `brand`                                          | The main action and the selected option. Nothing else. |
| `home`, `away`                                   | The two sides of a market: odds, badges and offers     |
| `live`                                           | Something is happening now, or time is running out     |
| `positive`                                       | Money won, and what a bet pays                         |
| `profit`, `loss`                                 | Lines of a graph, above and below break-even           |
| `amber`                                          | Warnings and the test-money label                      |
| `danger`                                         | Errors                                                 |
| `board-*`, `ivory`, `ebony`, `pip-red`, `seat-*` | Boards, pieces and dice only                           |

`.versus` splits a panel between the two sides with a diagonal. Use it only for a contest between two.

## Type

Archivo, one family. `h1`, `h2` and `.font-display` use its narrower width, for headings, scores, odds and amounts. Numbers that change or line up use `tabular-nums`.

## Layout

- The header, the side navigation and the bet slip stay in place. The page scrolls.
- The side navigation shows from 1024 px and the slip from 1280 px. Below that, games are filter buttons and the slip is a sheet from the bottom. Phones have a bottom bar.
- Lists are one panel with dividing lines, not a card for each row.
- A board always fits the height of the screen.

## Games

Boards and pieces look like the real objects: a wooden board and the standard chess set, turned discs, a classic Ludo board, and dice that roll in 3D. They never use `brand`.

## Motion

150 to 250 ms for feedback. Only dice and tokens take longer, because the player waits for them. Everything is off for people who ask for reduced motion.
