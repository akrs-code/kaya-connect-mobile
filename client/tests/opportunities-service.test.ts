import { client, uploadNativeFile } from "@/api/core/client";
import {
  isCloudinaryPublicUploadConfigured,
  uploadImageToCloudinary,
} from "@/api/services/cloudinary.service";
import { opportunitiesService } from "@/api/services/opportunities.service";

jest.mock("@/api/core/client", () => ({
  client: { post: jest.fn(), get: jest.fn(), patch: jest.fn() },
  uploadNativeFile: jest.fn(),
}));
jest.mock("@/api/services/cloudinary.service", () => ({
  isCloudinaryPublicUploadConfigured: jest.fn(),
  uploadImageToCloudinary: jest.fn(),
}));

describe("opportunities API service", () => {
  it("uploads attachments to Cloudinary and saves their metadata", async () => {
    (isCloudinaryPublicUploadConfigured as jest.Mock).mockReturnValue(true);
    (uploadImageToCloudinary as jest.Mock).mockResolvedValue({
      secure_url: "https://res.cloudinary.com/demo/raw/upload/brief.pdf",
      public_id: "opportunities/brief",
      bytes: 120,
    });
    (client.post as jest.Mock).mockResolvedValue({ _id: "attachment-1" });

    await opportunitiesService.uploadAttachment("listing-1", {
      uri: "file:///brief.pdf",
      name: "brief.pdf",
      mimeType: "application/pdf",
      size: 120,
    });

    expect(uploadImageToCloudinary).toHaveBeenCalledWith(
      {
        uri: "file:///brief.pdf",
        mimeType: "application/pdf",
        fileName: "brief.pdf",
        size: 120,
      },
      "opportunities",
    );
    expect(client.post).toHaveBeenCalledWith(
      "/opportunities/listing-1/attachments/cloudinary",
      expect.objectContaining({
        url: "https://res.cloudinary.com/demo/raw/upload/brief.pdf",
        publicId: "opportunities/brief",
        fileName: "brief.pdf",
        mimeType: "application/pdf",
        size: 120,
      }),
    );
  });

  it("uses the API fallback when Cloudinary is not configured", async () => {
    (isCloudinaryPublicUploadConfigured as jest.Mock).mockReturnValue(false);
    (uploadNativeFile as jest.Mock).mockResolvedValue({ _id: "attachment-1" });

    await opportunitiesService.uploadAttachment("listing-1", {
      uri: "file:///brief.pdf",
      name: "brief.pdf",
      mimeType: "application/pdf",
    });

    expect(uploadNativeFile).toHaveBeenCalledWith(
      "/opportunities/listing-1/attachments",
      expect.objectContaining({
        uri: "file:///brief.pdf",
        fileName: "brief.pdf",
        mimeType: "application/pdf",
      }),
    );
  });
});
