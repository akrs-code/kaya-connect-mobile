import * as DocumentPicker from "expo-document-picker";
import {
  MAX_OPPORTUNITY_ATTACHMENT_SIZE,
  pickOpportunityAttachments,
} from "@/utils/opportunity-attachment";

describe("opportunity attachment picker", () => {
  const picker = DocumentPicker.getDocumentAsync as jest.Mock;

  beforeEach(() => picker.mockReset());

  it("returns an empty list when the picker is cancelled", async () => {
    picker.mockResolvedValue({ canceled: true });
    await expect(pickOpportunityAttachments()).resolves.toEqual([]);
  });

  it("accepts a PDF and a supported image", async () => {
    picker.mockResolvedValue({
      canceled: false,
      assets: [
        {
          uri: "file:///brief.pdf",
          name: "brief.pdf",
          mimeType: "application/pdf",
          size: 400,
        },
        {
          uri: "file:///reference.png",
          name: "reference.png",
          mimeType: "image/png",
          size: 500,
        },
      ],
    });
    await expect(pickOpportunityAttachments()).resolves.toHaveLength(2);
  });

  it("rejects unsupported and oversized files", async () => {
    picker.mockResolvedValue({
      canceled: false,
      assets: [
        {
          uri: "file:///bad.exe",
          name: "bad.exe",
          mimeType: "application/octet-stream",
          size: 10,
        },
      ],
    });
    await expect(pickOpportunityAttachments()).rejects.toThrow(
      "JPEG, PNG, WebP, or PDF",
    );
    picker.mockResolvedValue({
      canceled: false,
      assets: [
        {
          uri: "file:///large.pdf",
          name: "large.pdf",
          mimeType: "application/pdf",
          size: MAX_OPPORTUNITY_ATTACHMENT_SIZE + 1,
        },
      ],
    });
    await expect(pickOpportunityAttachments()).rejects.toThrow(
      "10 MB or smaller",
    );
  });
});
