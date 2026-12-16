import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { MediaServer } from '../application/media-server.js';
import { RoomsService } from '../application/rooms.service.js';

/** LiveKit reports here when people enter and leave calls. It retries after an error. */
@Controller('livekit/webhooks')
export class LiveKitWebhookController {
  constructor(
    @Inject(MediaServer) private readonly media: MediaServer,
    @Inject(RoomsService) private readonly rooms: RoomsService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  async receive(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: unknown,
  ): Promise<void> {
    const webhook =
      typeof body === 'string' ? await this.media.readWebhook(body, authorization) : null;
    if (!webhook) throw new UnauthorizedException();
    if (webhook.event) await this.rooms.handleCallEvent(webhook.event);
  }
}
