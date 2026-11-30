import { ConversationEventsService } from '../../src/modules/conversations/conversation-events.service';

describe('conversation events', () => {
  it('delivers a conversation update only to its participants', () => {
    const events = new ConversationEventsService();
    const first = jest.fn();
    const second = jest.fn();
    const outsider = jest.fn();
    const subscriptions = [
      events.subscribe('first').subscribe(first),
      events.subscribe('second').subscribe(second),
      events.subscribe('outsider').subscribe(outsider),
    ];
    try {
      events.publish(['first', 'second'], 'conversation');
      expect(first).toHaveBeenCalledWith({
        data: { conversationId: 'conversation' },
      });
      expect(second).toHaveBeenCalledWith({
        data: { conversationId: 'conversation' },
      });
      expect(outsider).not.toHaveBeenCalled();
    } finally {
      subscriptions.forEach((subscription) => subscription.unsubscribe());
    }
  });
});
