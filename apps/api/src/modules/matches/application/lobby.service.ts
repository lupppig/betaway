import { Inject, Injectable } from '@nestjs/common';
import type {
  JoinedGameResponse,
  LobbyGameResponse,
  LobbyResponse,
  PostChallengeInput,
} from '@betaway/contracts';
import { ProfileService } from '../../accounts/application/profile.service.js';
import { RoomError } from '../../rooms/domain/room-error.js';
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
  ) {}

  async list(): Promise<LobbyResponse> {
    const now = new Date();
    const [open, playing, settled] = await Promise.all([
      this.lobby.list('INVITING', LIMITS.open, now),
      this.lobby.list('PLAYING', LIMITS.playing, now),
      this.lobby.list('FINISHED', LIMITS.settled, now),
    ]);
    const ids = new Set([...open, ...playing, ...settled].flatMap(({ playerIds }) => playerIds));
    const [profiles, tallies] = await Promise.all([
      this.profiles.findPublic([...ids]),
      this.lobby.tallies([...ids]),
    ]);
    const respond = (game: LobbyGame): LobbyGameResponse => ({
      id: game.id,
      roomId: game.roomId,
      game: game.game,
      totalRounds: game.totalRounds,
      clockMinutes: game.clockMinutes,
      stake: Number(game.stake),
      seats: game.seats,
      winnerId: game.winnerId,
      remainingMs: open.includes(game) ? game.dueAt!.getTime() - now.getTime() : null,
      players: game.playerIds.flatMap((playerId) => {
        const profile = profiles.get(playerId);
        if (!profile) return [];
        const { id, username, displayName } = profile;
        return [
          { id, username, displayName, ...(tallies.get(playerId) ?? { wins: 0, losses: 0 }) },
        ];
      }),
    });
    return {
      open: open.map(respond),
      playing: playing.map(respond),
      settled: settled.map(respond),
    };
  }

  /** Joins a challenge with the same terms, or posts this one for others to take. */
  async post(userId: string, input: PostChallengeInput): Promise<JoinedGameResponse> {
    if (input.matchNow) {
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
