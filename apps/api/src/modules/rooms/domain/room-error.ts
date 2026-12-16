export type RoomErrorCode =
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'INVITE_INVALID'
  | 'HOST_ONLY'
  | 'HOST_CANNOT_LEAVE'
  | 'MEDIA_UNAVAILABLE'
  | 'MEMBER_NOT_FOUND'
  | 'REMOVED_FROM_ROOM';

export class RoomError extends Error {
  constructor(readonly code: RoomErrorCode) {
    super(code);
  }
}
