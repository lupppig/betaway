import { Inject, Injectable } from '@nestjs/common';
import {
  MATCH_PAGE_SIZE,
  type PastMatchPageResponse,
  type PlayerRecordResponse,
} from '@betaway/contracts';
import { ProfileService } from '../../accounts/application/profile.service.js';
import { publicName } from '../../accounts/domain/account.js';
import { RoomsService } from '../../rooms/application/rooms.service.js';
import { RecordRepository, type PageRequest, type PastMatch } from './record.repository.js';

const OPPONENT_LIMIT = 20;

@Injectable()
export class RecordsService {
  constructor(
    @Inject(RecordRepository) private readonly records: RecordRepository,
    @Inject(RoomsService) private readonly rooms: RoomsService,
    @Inject(ProfileService) private readonly profiles: ProfileService,
  ) {}

  async record(userId: string): Promise<PlayerRecordResponse> {
    const [totals, headToHeads] = await Promise.all([
      this.records.totals(userId),
      this.records.headToHeads(userId, OPPONENT_LIMIT),
    ]);
    const profiles = await this.profiles.findPublic(headToHeads.map((row) => row.opponentId));
    return {
      ...totals,
      opponents: headToHeads.flatMap(({ opponentId, ...counts }) => {
        const profile = profiles.get(opponentId);
        return profile ? [{ id: profile.id, name: publicName(profile), ...counts }] : [];
      }),
    };
  }

  playerMatches(userId: string, before?: string): Promise<PastMatchPageResponse> {
    // Across many rooms, so every player appears by their alias.
    return this.page(
      before,
      (page) => this.records.listForPlayer(userId, page),
      (ids) => this.aliases(ids),
    );
  }

  /** Members see every match in the room, including those from before they joined. */
  async roomMatches(
    roomId: string,
    userId: string,
    before?: string,
  ): Promise<PastMatchPageResponse> {
    await this.rooms.getOpenRoom(roomId, userId);
    return this.page(
      before,
      (page) => this.records.listForRoom(roomId, page),
      (ids) => this.rooms.namesIn(roomId, ids),
    );
  }

  private async page(
    before: string | undefined,
    load: (page: PageRequest) => Promise<PastMatch[]>,
    namesOf: (userIds: string[]) => Promise<Map<string, string>>,
  ): Promise<PastMatchPageResponse> {
    // One more than a page, to learn whether another page follows.
    const found = await load({ before, limit: MATCH_PAGE_SIZE + 1 });
    const matches = found.slice(0, MATCH_PAGE_SIZE);
    const playerIds = new Set(matches.flatMap(({ players }) => players.map((p) => p.userId)));
    const names = await namesOf([...playerIds]);
    return {
      matches: matches.map(({ id, game, openedAt, winnerId, drawn, players }) => ({
        id,
        game,
        openedAt: openedAt.toISOString(),
        winnerId,
        drawn,
        players: players.flatMap(({ userId, score }) => {
          const name = names.get(userId);
          return name === undefined ? [] : [{ id: userId, name, score }];
        }),
      })),
      next: found.length > matches.length ? (matches.at(-1)?.id ?? null) : null,
    };
  }

  private async aliases(userIds: string[]): Promise<Map<string, string>> {
    const profiles = await this.profiles.findPublic(userIds);
    return new Map([...profiles].map(([id, profile]) => [id, publicName(profile)]));
  }
}
