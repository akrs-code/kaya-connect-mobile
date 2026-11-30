import { ConversationsService } from '../../src/modules/conversations/conversations.service';

describe('ConversationsService', () => {
  it('returns a signed URL for an uploaded message image', async () => {
    const message = {
      toObject: jest.fn().mockReturnValue({
        _id: 'message-1',
        text: '',
        media: [{ publicId: 'messages/photo' }],
      }),
      media: [{ publicId: 'messages/photo' }],
    };
    const conversations = {
      findOne: jest
        .fn()
        .mockResolvedValue({ participants: ['sender', 'recipient'] }),
      updateOne: jest.fn().mockResolvedValue(undefined),
    };
    const messages = { create: jest.fn().mockResolvedValue(message) };
    const media = {
      uploadImage: jest.fn().mockResolvedValue({ publicId: 'messages/photo' }),
      signedUrl: jest
        .fn()
        .mockReturnValue('https://media.example/messages/photo'),
    };
    const notifications = { notify: jest.fn() };
    const events = { publish: jest.fn() };
    const service = new ConversationsService(
      conversations as any,
      messages as any,
      {} as any,
      {} as any,
      {} as any,
      media as any,
      notifications as any,
      events as any,
    );

    await expect(
      service.send('conversation-1', 'sender', undefined, {
        buffer: Buffer.from([0xff, 0xd8, 0xff]),
      } as Express.Multer.File),
    ).resolves.toMatchObject({
      media: [{ url: 'https://media.example/messages/photo' }],
    });
    expect(media.uploadImage).toHaveBeenCalledWith(
      expect.any(Buffer),
      'messages',
      true,
    );
  });
});
