import { Inject, Injectable } from '@nestjs/common';
import {
  CHALLENGE_MINUTES,
  type ChooseInput,
  type MoveInput,
  type MoveTokenInput,
  type OpenMatchInput,
  type PostChallengeInput,
  type RollInput,
} from '@betaway/contracts';
import { UnitOfWork } from '../../../infrastructure/database/unit-of-work.js';
import { RoomChannel } from '../../rooms/application/room-channel.js';
import { RoomsService } from '../../rooms/application/rooms.service.js';
import { SafetyService } from '../../safety/application/safety.service.js';
import { WalletService } from '../../wallet/application/wallet.service.js';
import type { Action } from '../domain/game-engine.js';
import { MatchError } from '../domain/match-error.js';
import {
  act,
  cancel,
  closeRoom,
  inviteDeadline,
  movePiece,
  removePlayer,
  respond,
  start,
  take,
  timeOut,
  type Match,
  type MatchChange,
} from '../domain/match.js';
import { movementOf } from '../domain/prizes.js';
import { Dice } from './dice.js';
import { toMatchResponse } from './match.response.js';
import { MatchRepository } from './match.repository.js';

export interface MatchView {
  match: Match;
  /** Each player's name as the match's room sees it. */
  names: Map<string, string>;
}

/** Every method checks that the user is a member of the match's room. */
@Injectable()
export class MatchesService {
  constructor(
    @Inject(MatchRepository) private readonly matches: MatchRepository,
    @Inject(RoomsService) private readonly rooms: RoomsService,
    @Inject(RoomChannel) private readonly channel: RoomChannel,
    @Inject(WalletService) private readonly wallet: WalletService,
    @Inject(Dice) private readonly dice: Dice,
    @Inject(UnitOfWork) private readonly work: UnitOfWork,
    @Inject(SafetyService) private readonly safety: SafetyService,
  ) {}

  async latest(roomId: string, userId: string): Promise<MatchView | null> {
    await this.rooms.getOpenRoom(roomId, userId);
    const match = await this.matches.findLatest(roomId);
    return match && this.view(match);
  }

  async open(roomId: string, userId: string, input: OpenMatchInput): Promise<MatchView> {
    const room = await this.rooms.getOpenRoom(roomId, userId);
    const opponents = new Set(room.members.map((member) => member.userId));
    opponents.delete(userId);
    if (!input.playerIds.every((id) => opponents.has(id))) {
      throw new MatchError('OPPONENT_NOT_IN_ROOM');
    }
    const match = await this.work.transaction(async () => {
      await this.rooms.holdMembership(roomId, userId);
      const opened = await this.matches.open({
        roomId,
        openedBy: userId,
        opponentIds: input.playerIds,
        game: input.game,
        totalRounds: input.totalRounds ?? null,
        clockMinutes: input.clockMinutes ?? null,
        stake: BigInt(input.stake),
        prizeSplit: input.prizeSplit,
        seats: null,
        listed: false,
        dueAt: inviteDeadline(new Date()),
      });
      if (opened) await this.moveMoney(null, opened);
      return opened;
    });
    if (!match) throw new MatchError('MATCH_ALREADY_OPEN');
    return this.publish(match);
  }

  /** Opens a room for a challenge that anyone can take, and stakes the opener's money. */
  async post(userId: string, name: string, input: PostChallengeInput): Promise<MatchView> {
    const match = await this.work.transaction(async () => {
      const { room } = await this.rooms.create(name, userId);
      const opened = await this.matches.open({
        roomId: room.id,
        openedBy: userId,
        opponentIds: [],
        game: input.game,
        totalRounds: input.totalRounds ?? null,
        clockMinutes: input.clockMinutes ?? null,
        stake: BigInt(input.stake),
        prizeSplit: [100],
        seats: input.seats,
        listed: input.audience === 'EVERYONE',
        dueAt: inviteDeadline(new Date(), CHALLENGE_MINUTES[input.audience] * 60_000),
      });
      // The room is new, so nothing else can be open in it.
      await this.moveMoney(null, opened!);
      return opened!;
    });
    return this.view(match);
  }

  /** Takes a seat in a public challenge. The last one starts the match. */
  async take(matchId: string, userId: string): Promise<MatchView> {
    const current = await this.matches.find(matchId);
    if (!current || current.seats === null) throw new MatchError('MATCH_NOT_FOUND');
    await this.safety.refuseBlocked(
      userId,
      current.players.map((player) => player.userId),
    );
    const match = await this.work.transaction(async () => {
      await this.rooms.admit(current.roomId, userId);
      return this.save(matchId, (latest) =>
        take(latest, userId, new Date(), (playerIds) => this.dice.shuffle(playerIds)),
      );
    });
    if (!match) throw new MatchError('MATCH_NOT_FOUND');
    this.channel.publish(match.roomId, { type: 'room.updated' });
    return this.publish(match);
  }

  respond(matchId: string, userId: string, accept: boolean): Promise<MatchView> {
    return this.change(matchId, userId, (match) => respond(match, userId, accept));
  }

  start(matchId: string, userId: string): Promise<MatchView> {
    return this.change(matchId, userId, (match) =>
      start(match, userId, new Date(), (playerIds) => this.dice.shuffle(playerIds)),
    );
  }

  choose(matchId: string, playerId: string, input: ChooseInput): Promise<MatchView> {
    return this.act(matchId, playerId, () => ({ type: 'CHOSE', playerId, ...input }));
  }

  /** Rolls the dice that the match's game uses. */
  roll(matchId: string, playerId: string, { turn }: RollInput): Promise<MatchView> {
    return this.act(matchId, playerId, ({ game }) =>
      game === 'LUDO'
        ? { type: 'DIE_ROLLED', playerId, turn, die: this.dice.die() }
        : { type: 'ROLLED', playerId, turn, dice: this.dice.roll() },
    );
  }

  moveToken(matchId: string, playerId: string, input: MoveTokenInput): Promise<MatchView> {
    return this.act(matchId, playerId, () => ({ type: 'TOKEN_MOVED', playerId, ...input }));
  }

  movePiece(matchId: string, playerId: string, { turn, move }: MoveInput): Promise<MatchView> {
    return this.change(matchId, playerId, (match) =>
      movePiece(match, playerId, { turn, ...move }, new Date()),
    );
  }

  /** Offers a draw, or accepts the opponent's offer. */
  offerDraw(matchId: string, playerId: string): Promise<MatchView> {
    return this.act(matchId, playerId, () => ({ type: 'DRAW_OFFERED', playerId }));
  }

  resign(matchId: string, playerId: string): Promise<MatchView> {
    return this.act(matchId, playerId, () => ({ type: 'RESIGNED', playerId }));
  }

  cancel(matchId: string, userId: string): Promise<MatchView> {
    return this.change(matchId, userId, (match) => cancel(match, userId));
  }

  /** Moves a match on if its time is up. Safe to call from several servers at once. */
  async timeOut(matchId: string): Promise<void> {
    const match = await this.save(matchId, (current) => timeOut(current, new Date()));
    if (match) await this.publish(match);
  }

  /**
   * Takes someone the host is removing out of the open match, or throws if they are bound to
   * it. Run it in the transaction that removes them, then `announce` the result.
   */
  releasePlayer(roomId: string, userId: string): Promise<Match | null> {
    return this.release(roomId, (match) => removePlayer(match, userId));
  }

  /** Ends the open match of a room that is closing, or throws if players are bound to it. */
  releaseRoom(roomId: string): Promise<Match | null> {
    return this.release(roomId, closeRoom);
  }

  async announce(match: Match): Promise<void> {
    await this.publish(match);
  }

  private async release(
    roomId: string,
    decide: (match: Match) => MatchChange | null,
  ): Promise<Match | null> {
    const id = await this.matches.findOpenId(roomId);
    return id ? this.save(id, decide) : null;
  }

  private act(
    matchId: string,
    userId: string,
    decide: (match: Match) => Action,
  ): Promise<MatchView> {
    return this.change(matchId, userId, (match) => act(match, decide(match), new Date()));
  }

  private async change(
    matchId: string,
    userId: string,
    decide: (match: Match) => MatchChange,
  ): Promise<MatchView> {
    const current = await this.matches.find(matchId);
    if (!current) throw new MatchError('MATCH_NOT_FOUND');
    const match = await this.work.transaction(async () => {
      await this.rooms.holdMembership(current.roomId, userId);
      return this.save(matchId, decide);
    });
    if (!match) throw new MatchError('MATCH_NOT_FOUND');
    return this.publish(match);
  }

  /** Saves a change together with the money it moves, or neither. */
  private save(
    matchId: string,
    decide: (match: Match) => MatchChange | null,
  ): Promise<Match | null> {
    return this.work.transaction(async () => {
      const change = await this.matches.change(matchId, decide);
      if (!change) return null;
      await this.moveMoney(change.before, change.after);
      return change.after;
    });
  }

  private async moveMoney(before: Match | null, after: Match): Promise<void> {
    const movement = movementOf(before, after);
    if (!movement) return;
    // Each version of a match moves money at most once.
    const key = `match:${after.id}:${after.version}`;
    if (movement.kind === 'STAKE') await this.wallet.holdStakes(after.id, key, movement.payments);
    else await this.wallet.payOut(after.id, key, movement.kind, movement.payments);
  }

  private async publish(match: Match): Promise<MatchView> {
    const view = await this.view(match);
    this.channel.publish(match.roomId, { type: 'match.updated', match: toMatchResponse(view) });
    return view;
  }

  private async view(match: Match): Promise<MatchView> {
    const names = await this.rooms.namesIn(
      match.roomId,
      match.players.map(({ userId }) => userId),
    );
    return { match, names };
  }
}
