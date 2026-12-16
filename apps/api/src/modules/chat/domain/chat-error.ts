export type ChatErrorCode = 'NOT_YOUR_MESSAGE';

export class ChatError extends Error {
  constructor(readonly code: ChatErrorCode) {
    super(code);
  }
}
