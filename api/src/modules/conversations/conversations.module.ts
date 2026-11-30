import { Module } from '@nestjs/common';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';
import { ConversationEventsService } from './conversation-events.service';
@Module({
  controllers: [ConversationsController],
  providers: [ConversationsService, ConversationEventsService],
})
export class ConversationsModule {}
