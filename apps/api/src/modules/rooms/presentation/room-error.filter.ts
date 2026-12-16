import { Catch, HttpStatus, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { ApiErrorBody } from '@betaway/contracts';
import type { Response } from 'express';
import { RoomError, type RoomErrorCode } from '../domain/room-error.js';

const RESPONSES: Record<RoomErrorCode, { status: HttpStatus; message: string }> = {
  ROOM_NOT_FOUND: {
    status: HttpStatus.NOT_FOUND,
    message: 'This room is closed, or you are not a member of it.',
  },
  ROOM_FULL: {
    status: HttpStatus.CONFLICT,
    message: 'This room is full. Someone has to leave before you can join.',
  },
  INVITE_INVALID: {
    status: HttpStatus.NOT_FOUND,
    message: 'This invite has expired or was replaced. Ask the host for a new link.',
  },
  HOST_ONLY: { status: HttpStatus.FORBIDDEN, message: 'Only the host can do this.' },
  HOST_CANNOT_LEAVE: {
    status: HttpStatus.CONFLICT,
    message: 'The host cannot leave the room. Close it instead.',
  },
  MEMBER_NOT_FOUND: {
    status: HttpStatus.NOT_FOUND,
    message: 'This person is no longer in the room.',
  },
  REMOVED_FROM_ROOM: {
    status: HttpStatus.FORBIDDEN,
    message: 'The host removed you from this room. Only the host can let you back in.',
  },
  MEDIA_UNAVAILABLE: {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    message: 'The call server is not responding. Try again in a moment.',
  },
};

@Catch(RoomError)
export class RoomErrorFilter implements ExceptionFilter<RoomError> {
  catch(error: RoomError, host: ArgumentsHost): void {
    const { status, message } = RESPONSES[error.code];
    const response = host.switchToHttp().getResponse<Response>();
    response.status(status).json({ code: error.code, message } satisfies ApiErrorBody);
  }
}
