/** The name to show for a user. */
export function nameOf(user: { username: string; displayName: string | null }): string {
  return user.displayName ?? user.username;
}
