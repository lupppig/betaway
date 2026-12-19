export type ChatErrorCode = 'NOT_YOUR_MESSAGE' | 'MESSAGE_ID_USED';

export class ChatError extends Error {
  constructor(readonly code: ChatErrorCode) {
    super(code);
  }
}
