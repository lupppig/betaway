import type { MessagePageResponse, MessageResponse } from '@betaway/contracts';

export interface ChatState {
  /** Oldest first. */
  messages: MessageResponse[];
  /** Where older messages continue. Null when there are none. */
  next: string | null;
  /** Deleted while this page was open, so a slower response cannot bring them back. */
  deleted: ReadonlySet<string>;
}

export type ChatAction =
  | { type: 'posted'; message: MessageResponse }
  | { type: 'deleted'; messageId: string }
  | { type: 'older'; page: MessagePageResponse }
  /** The newest page, loaded after a connection. `since` holds what arrived meanwhile. */
  | { type: 'reloaded'; page: MessagePageResponse; since: MessageResponse[] };

export const startChat = ({ messages, next }: MessagePageResponse): ChatState => ({
  messages,
  next,
  deleted: new Set(),
});

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  const { messages, next, deleted } = state;
  switch (action.type) {
    case 'posted':
      return { ...state, messages: combine(deleted, messages, [action.message]) };
    case 'deleted':
      return {
        ...state,
        messages: messages.filter(({ id }) => id !== action.messageId),
        deleted: new Set(deleted).add(action.messageId),
      };
    case 'older':
      return {
        ...state,
        messages: combine(deleted, action.page.messages, messages),
        next: action.page.next,
      };
    case 'reloaded': {
      const { page, since } = action;
      const oldest = page.messages[0]?.id;
      // Older messages stay if the page reaches them. Otherwise some between were missed, so
      // they are loaded again on request.
      const reaches = oldest !== undefined && messages.some(({ id }) => id <= oldest);
      const older = reaches ? messages.filter(({ id }) => id < oldest) : [];
      return {
        ...state,
        messages: combine(deleted, older, page.messages, since),
        next: older.length > 0 ? next : page.next,
      };
    }
  }
}

/** Joins messages in order, without repeats. */
function combine(deleted: ReadonlySet<string>, ...lists: MessageResponse[][]): MessageResponse[] {
  const byId = new Map(lists.flat().map((message) => [message.id, message]));
  return [...byId.values()]
    .filter(({ id }) => !deleted.has(id))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}
