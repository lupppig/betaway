import { Inject, Injectable } from '@nestjs/common';
import type {
  ChallengeResponse,
  JoinedGameResponse,
  LobbyGameResponse,
  LobbyResponse,
  PostChallengeInput,
} from '@betaway/contracts';
import { ProfileService } from '../../accounts/application/profile.service.js';
import { publicName } from '../../accounts/domain/account.js';
import { RoomError } from '../../rooms/domain/room-error.js';
import { SafetyService } from '../../safety/application/safety.service.js';
import { MatchError } from '../domain/match-error.js';
import { LobbyRepository, type LobbyGame } from './lobby.repository.js';
import { MatchesService, type MatchView } from './matches.service.js';

const LIMITS = { open: 50, playing: 20, settled: 12 };
/** Challenges to try before posting a new one. Others may be taking the same ones. */
const ATTEMPTS = 5;

const ROOM_NAMES: Record<PostChallengeInput['game'], string> = {
  ROCK_PAPER_SCISSORS: 'Rock-paper-scissors',
  DICE_DUEL: 'Dice duel',
  CHESS: 'Chess',
  CHECKERS: 'Checkers',
  LUDO: 'Ludo',
};

/** Games between people who do not know each other. */
@Injectable()
export class LobbyService {
  constructor(
    @Inject(LobbyRepository) private readonly lobby: LobbyRepository,
    @Inject(MatchesService) private readonly matches: MatchesService,
    @Inject(ProfileService) private readonly profiles: ProfileService,
    @Inject(SafetyService) private readonly safety: SafetyService,
  ) {}

  /** A signed-in viewer does not see open challenges from players with a block either way. */
  async list(viewerId?: string): Promise<LobbyResponse> {
    const now = new Date();
    const [listed, playing, settled] = await Promise.all([
      this.lobby.list('INVITING', LIMITS.open, now),
      this.lobby.list('PLAYING', LIMITS.playing, now),
      this.lobby.list('FINISHED', LIMITS.settled, now),
    ]);
    const blocked = viewerId
      ? await this.safety.blockedAmong(viewerId, [...new Set(listed.flatMap((g) => g.playerIds))])
      : new Set<string>();
    const open = listed.filter(({ playerIds }) => !playerIds.some((id) => blocked.has(id)));
    const respond = await this.responder([...open, ...playing, ...settled], now);
    return {
      open: open.map((game) => respond(game, true)),
      playing: playing.map((game) => respond(game, false)),
      settled: settled.map((game) => respond(game, false)),
    };
  }

  /** The challenge that a link leads to, whatever became of it. */
  async find(id: string): Promise<ChallengeResponse> {
    const now = new Date();
    const game = await this.lobby.find(id);
    if (!game) throw new MatchError('MATCH_NOT_FOUND');
    const isOpen = game.status === 'INVITING' && game.dueAt !== null && game.dueAt > now;
    const respond = await this.responder([game], now);
    const ended = game.status === 'PLAYING' || game.status === 'FINISHED' ? game.status : 'CLOSED';
    return { ...respond(game, isOpen), state: isOpen ? 'OPEN' : ended };
  }

  /** Joins a challenge with the same terms, or posts this one for others to take. */
  async post(userId: string, input: PostChallengeInput): Promise<JoinedGameResponse> {
    if (input.matchNow && input.audience === 'EVERYONE') {
      for (const id of await this.lobby.findMatching(userId, input, ATTEMPTS, new Date())) {
        try {
          return toJoined(await this.matches.take(id, userId));
        } catch (error) {
          if (!wasTaken(error)) throw error;
        }
      }
    }
    return toJoined(await this.matches.post(userId, ROOM_NAMES[input.game], input));
  }

  async take(matchId: string, userId: string): Promise<JoinedGameResponse> {
    return toJoined(await this.matches.take(matchId, userId));
  }

  /** Loads what the responses need about every player at once. */
  private async responder(games: LobbyGame[], now: Date) {
    const ids = [...new Set(games.flatMap(({ playerIds }) => playerIds))];
    const [profiles, tallies] = await Promise.all([
      this.profiles.findPublic(ids),
      this.lobby.tallies(ids),
    ]);
    return (game: LobbyGame, isOpen: boolean): LobbyGameResponse => ({
      id: game.id,
      roomId: game.roomId,
      game: game.game,
      totalRounds: game.totalRounds,
      clockMinutes: game.clockMinutes,
      stake: Number(game.stake),
      seats: game.seats,
      winnerId: game.winnerId,
      remainingMs: isOpen ? game.dueAt!.getTime() - now.getTime() : null,
      players: game.playerIds.flatMap((playerId) => {
        const profile = profiles.get(playerId);
        if (!profile) return [];
        // Strangers see each other's alias and record, never who they are.
        const tally = tallies.get(playerId) ?? { wins: 0, losses: 0 };
        return [{ id: profile.id, name: publicName(profile), ...tally }];
      }),
    });
  }
}

/** Someone else was faster, or the challenge has ended. The next one may still be open. */
function wasTaken(error: unknown): boolean {
  if (error instanceof MatchError) return error.code === 'CHALLENGE_TAKEN';
  return error instanceof RoomError;
}

const toJoined = ({ match }: MatchView): JoinedGameResponse => ({
  roomId: match.roomId,
  started: match.status === 'PLAYING',
});
