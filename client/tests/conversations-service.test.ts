jest.mock("@/api/core/client", () => ({
  client: { post: jest.fn(), get: jest.fn() },
  uploadNativeFile: jest.fn(),
}));

import { uploadNativeFile } from "@/api/core/client";
import { conversationsService } from "@/api/services/conversations.service";

describe("conversations API service", () => {
  it("uploads a selected image using the chat endpoint and multipart image field", async () => {
    (uploadNativeFile as jest.Mock).mockResolvedValue({ _id: "message-1" });

    await conversationsService.sendImage(
      "conversation-1",
      { uri: "file:///photo.jpg", mimeType: "image/jpeg" },
      "A caption",
    );

    expect(uploadNativeFile).toHaveBeenCalledWith(
      "/conversations/conversation-1/messages",
      {
        uri: "file:///photo.jpg",
        mimeType: "image/jpeg",
        fieldName: "image",
        parameters: { text: "A caption" },
      },
    );
  });
});
