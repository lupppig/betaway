/**
 * The name to show for another player: their alias, or their own name in a room where they
 * chose to show it. The server decides which.
 */
export function nameOf(player: { name: string }): string {
  return player.name;
}
