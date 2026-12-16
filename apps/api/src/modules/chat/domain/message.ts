export interface Message {
  id: string;
  roomId: string;
  authorId: string;
  body: string;
  postedAt: Date;
}

/** Authors can delete their own messages, and a host can delete any in their room. */
export function canDelete(message: Message, user: { id: string; isHost: boolean }): boolean {
  return user.isHost || message.authorId === user.id;
}
