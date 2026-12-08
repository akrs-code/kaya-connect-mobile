import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Sse,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ObjectIdPipe } from '../../common/pipes/object-id.pipe';
import { ZodPipe } from '../../common/pipes/zod.pipe';
import {
  cloudinaryMessageSchema,
  messagesQuery,
  sendSchema,
} from './conversations.dto';
import { ConversationsService } from './conversations.service';
import { ConversationEventsService } from './conversation-events.service';

// There is intentionally no admin route that reads messages (SRD 2.3.4).
@Controller('conversations')
@ApiTags('Conversations')
@ApiBearerAuth('access-token')
export class ConversationsController {
  constructor(
    private svc: ConversationsService,
    private events: ConversationEventsService,
  ) {}
  @Sse('events') eventsForUser(@CurrentUser('id') uid: string) {
    return this.events.subscribe(uid);
  }
  @Get() list(@CurrentUser('id') uid: string) {
    return this.svc.listMine(uid);
  }

  @Get(':id/messages')
  messages(
    @Param('id', ObjectIdPipe) id: string,
    @CurrentUser('id') uid: string,
    @Query(new ZodPipe(messagesQuery)) q: any,
  ) {
    return this.svc.messages(id, uid, q);
  }
  @Post(':id/read')
  markRead(
    @Param('id', ObjectIdPipe) id: string,
    @CurrentUser('id') uid: string,
  ) {
    return this.svc.markRead(id, uid);
  }

  @Post(':id/messages')
  send(
    @Param('id', ObjectIdPipe) id: string,
    @CurrentUser('id') uid: string,
    @Body(new ZodPipe(sendSchema)) b: { text?: string },
  ) {
    return this.svc.send(id, uid, b.text);
  }

  @Post(':id/messages/cloudinary')
  sendCloudinary(
    @Param('id', ObjectIdPipe) id: string,
    @CurrentUser('id') uid: string,
    @Body(new ZodPipe(cloudinaryMessageSchema))
    b: { text?: string; publicId: string; url: string },
  ) {
    return this.svc.sendCloudinary(id, uid, b);
  }
}
