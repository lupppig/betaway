import { Inject, Injectable } from '@nestjs/common';
import type { ChooseInput, OpenMatchInput } from '@betaway/contracts';
import { ProfileService } from '../../accounts/application/profile.service.js';
import type { PublicProfile } from '../../accounts/domain/account.js';
import { RoomChannel } from '../../rooms/application/room-channel.js';
import { RoomsService } from '../../rooms/application/rooms.service.js';
import { MatchError } from '../domain/match-error.js';
import {
  cancel,
  choose,
  inviteDeadline,
  respond,
  start,
  timeOut,
  type Match,
  type MatchChange,
} from '../domain/match.js';
import { toMatchResponse } from './match.response.js';
import { MatchRepository } from './match.repository.js';

export interface MatchView {
  match: Match;
  profiles: Map<string, PublicProfile>;
}

/** Every method checks that the user is a member of the match's room. */
@Injectable()
export class MatchesService {
  constructor(
    @Inject(MatchRepository) private readonly matches: MatchRepository,
    @Inject(RoomsService) private readonly rooms: RoomsService,
    @Inject(RoomChannel) private readonly channel: RoomChannel,
    @Inject(ProfileService) private readonly profiles: ProfileService,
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
    const match = await this.matches.open({
      roomId,
      openedBy: userId,
      opponentIds: input.playerIds,
      totalRounds: input.totalRounds,
      dueAt: inviteDeadline(new Date()),
    });
    if (!match) throw new MatchError('MATCH_ALREADY_OPEN');
    return this.publish(match);
  }

  respond(matchId: string, userId: string, accept: boolean): Promise<MatchView> {
    return this.change(matchId, userId, (match) => respond(match, userId, accept));
  }

  start(matchId: string, userId: string): Promise<MatchView> {
    return this.change(matchId, userId, (match) => start(match, userId, new Date()));
  }

  choose(matchId: string, userId: string, input: ChooseInput): Promise<MatchView> {
    return this.change(matchId, userId, (match) => choose(match, userId, input, new Date()));
  }

  cancel(matchId: string, userId: string): Promise<MatchView> {
    return this.change(matchId, userId, (match) => cancel(match, userId));
  }

  /** Moves a match on if its time is up. Safe to call from several servers at once. */
  async timeOut(matchId: string): Promise<void> {
    const match = await this.matches.change(matchId, (current) => timeOut(current, new Date()));
    if (match) await this.publish(match);
  }

  private async change(
    matchId: string,
    userId: string,
    decide: (match: Match) => MatchChange,
  ): Promise<MatchView> {
    const current = await this.matches.find(matchId);
    if (!current) throw new MatchError('MATCH_NOT_FOUND');
    await this.rooms.getOpenRoom(current.roomId, userId);
    const match = await this.matches.change(matchId, decide);
    if (!match) throw new MatchError('MATCH_NOT_FOUND');
    return this.publish(match);
  }

  private async publish(match: Match): Promise<MatchView> {
    const view = await this.view(match);
    this.channel.publish(match.roomId, { type: 'match.updated', match: toMatchResponse(view) });
    return view;
  }

  private async view(match: Match): Promise<MatchView> {
    const profiles = await this.profiles.findPublic(match.players.map(({ userId }) => userId));
    return { match, profiles };
  }
}
