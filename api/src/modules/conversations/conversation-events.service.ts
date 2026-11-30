import { Injectable, MessageEvent } from '@nestjs/common';
import { Observable } from 'rxjs';

@Injectable()
export class ConversationEventsService {
  private listeners = new Map<string, Set<(event: MessageEvent) => void>>();

  subscribe(userId: string): Observable<MessageEvent> {
    return new Observable((subscriber) => {
      const listener = (event: MessageEvent) => subscriber.next(event);
      const group = this.listeners.get(userId) ?? new Set();
      group.add(listener);
      this.listeners.set(userId, group);
      const heartbeat = setInterval(
        () => subscriber.next({ data: { heartbeat: true } }),
        25000,
      );
      return () => {
        clearInterval(heartbeat);
        group.delete(listener);
        if (!group.size) this.listeners.delete(userId);
      };
    });
  }

  publish(userIds: string[], conversationId: string) {
    for (const userId of new Set(userIds)) {
      for (const listener of this.listeners.get(userId) ?? []) {
        listener({ data: { conversationId } });
      }
    }
  }
}
