import { Catch, HttpStatus, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { ApiErrorBody } from '@betaway/contracts';
import type { Response } from 'express';
import { ChatError, type ChatErrorCode } from '../domain/chat-error.js';

const RESPONSES: Record<ChatErrorCode, { status: HttpStatus; message: string }> = {
  NOT_YOUR_MESSAGE: {
    status: HttpStatus.FORBIDDEN,
    message: 'Only its author or the host can delete a message.',
  },
};

@Catch(ChatError)
export class ChatErrorFilter implements ExceptionFilter<ChatError> {
  catch(error: ChatError, host: ArgumentsHost): void {
    const { status, message } = RESPONSES[error.code];
    const response = host.switchToHttp().getResponse<Response>();
    response.status(status).json({ code: error.code, message } satisfies ApiErrorBody);
  }
}
