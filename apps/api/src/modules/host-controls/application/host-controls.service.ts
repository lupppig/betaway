import { Inject, Injectable } from '@nestjs/common';
import { MatchesService } from '../../matches/application/matches.service.js';
import type { Match } from '../../matches/domain/match.js';
import { RoomsService } from '../../rooms/application/rooms.service.js';

/**
 * What a host can do to a room that affects its match. It stands above both modules, because
 * rooms know nothing about matches.
 */
@Injectable()
export class HostControlsService {
  constructor(
    @Inject(RoomsService) private readonly rooms: RoomsService,
    @Inject(MatchesService) private readonly matches: MatchesService,
  ) {}

  /** Refused while players are bound to a match. */
  async close(roomId: string, hostId: string): Promise<void> {
    await this.rooms.close(roomId, hostId, () => this.matches.releaseRoom(roomId));
  }

  /** Refused while this person is bound to a match. */
  async remove(roomId: string, hostId: string, userId: string): Promise<void> {
    const changed: Match[] = [];
    try {
      await this.rooms.remove(roomId, hostId, userId, async () => {
        const match = await this.matches.releasePlayer(roomId, userId);
        if (match) changed.push(match);
      });
    } finally {
      // Also when the media server failed, because the removal is already saved by then.
      for (const match of changed) await this.matches.announce(match);
    }
  }

  async allowBack(roomId: string, hostId: string, userId: string): Promise<void> {
    await this.rooms.allowBack(roomId, hostId, userId);
  }
}
