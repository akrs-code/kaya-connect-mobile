import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { File } from "expo-file-system";
import { fetch as expoFetch } from "expo/fetch";
import { Platform } from "react-native";
import { ApiError, uploadNativeFile } from "@/api/core/client";
import { Storage } from "@/api/core/storage";
import { testCloudinaryUpload, uploadAssetToCloudinary } from "@/api/services/cloudinary.service";
import { pickOpportunityAttachments } from "@/utils/opportunity-attachment";
import { pickPortfolioImage } from "@/utils/portfolio-image";

jest.mock("expo/fetch", () => ({ fetch: jest.fn() }));
jest.mock("expo-file-system", () => ({
  File: jest.fn((uri: string) => ({ uri, size: 10 })),
}));

describe("end-to-end client upload pipeline", () => {
  const originalFetch = global.fetch;
  const originalXhr = global.XMLHttpRequest;
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    global.XMLHttpRequest = originalXhr;
    process.env = originalEnv;
    Platform.OS = "ios";
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  function mockNativeRequests(...responses: (string | Error | null)[]) {
    const requests: FakeXhr[] = [];
    class FakeXhr {
      onload?: () => void;
      onerror?: () => void;
      onabort?: () => void;
      status = 201;
      responseText = "";
      open = jest.fn();
      setRequestHeader = jest.fn();
      abort = jest.fn(() => this.onabort?.());
      send = jest.fn(() => {
        const response = responses.shift();
        if (response == null) return;
        if (response instanceof Error) {
          this.responseText = response.message;
          this.onerror?.();
          return;
        }
        this.responseText = response;
        this.onload?.();
      });
      constructor() {
        requests.push(this);
      }
    }
    global.XMLHttpRequest = FakeXhr as unknown as typeof XMLHttpRequest;
    return requests;
  }

  it("sends an Android content URI directly with a PDF filename and MIME type", async () => {
    Platform.OS = "android";
    const append = jest.spyOn(FormData.prototype, "append").mockImplementation(() => {});
    const requests = mockNativeRequests('{"_id":"att-1"}');

    await expect(uploadNativeFile("/opportunities/opp-1/attachments", {
      uri: "content://provider/document/123",
      mimeType: "application/pdf",
      fileName: "scope",
      fieldName: "file",
    })).resolves.toEqual({ _id: "att-1" });

    expect(append).toHaveBeenCalledWith("file", {
      uri: "content://provider/document/123",
      name: "scope.pdf",
      type: "application/pdf",
    });
    expect(requests[0].send).toHaveBeenCalledWith(expect.any(FormData));
    expect(requests[0].setRequestHeader).not.toHaveBeenCalledWith("Content-Type", expect.anything());
  });

  function setCloudinaryConfig() {
    Platform.OS = "android";
    process.env = {
      ...originalEnv,
      EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME: " demo \r\n",
      EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET: " upload ",
    };
    return jest.spyOn(FormData.prototype, "append").mockImplementation(() => {});
  }

  it("reports Android DNS failure without exposing native exception text", async () => {
    setCloudinaryConfig();
    jest.useFakeTimers();
    const dnsError = new Error(
      'java.net.UnknownHostException: Unable to resolve host "api.cloudinary.com"',
    );
    jest.mocked(expoFetch).mockRejectedValue(dnsError);
    const upload = uploadAssetToCloudinary("file:///photo.png");
    const assertion = expect(upload).rejects.toThrow("Check your connection and try again.");
    await jest.advanceTimersByTimeAsync(750);
    await assertion;
    expect(expoFetch).toHaveBeenCalledTimes(2);
  });

  it("aborts a slow Cloudinary upload and retries with a trimmed URL and typed file", async () => {
    const append = setCloudinaryConfig();
    jest.useFakeTimers();
    const uploaded = { secure_url: "https://res.cloudinary.com/demo/image/upload/scope.pdf", public_id: "scope", bytes: 10, resource_type: "image" };
    jest.mocked(expoFetch)
      .mockImplementationOnce(() => new Promise(() => {}))
      .mockResolvedValueOnce({ status: 200, text: async () => JSON.stringify(uploaded) } as Awaited<ReturnType<typeof expoFetch>>);

    const uri = "content://provider/scope.pdf";
    const upload = uploadAssetToCloudinary({ uri, mimeType: "application/pdf" });
    const assertion = expect(upload).resolves.toEqual(uploaded);
    await jest.advanceTimersByTimeAsync(60_750);
    await assertion;
    expect(append).toHaveBeenCalledWith("upload_preset", "upload");
    expect(File).toHaveBeenCalledWith(uri);
    expect(append).toHaveBeenCalledWith("file", expect.objectContaining({ uri }));
    const url = "https://api.cloudinary.com/v1_1/demo/auto/upload";
    const calls = jest.mocked(expoFetch).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[1]).toEqual([url, expect.objectContaining({ method: "POST", body: expect.any(FormData) })]);
    expect(calls[0][1]?.signal?.aborted).toBe(true);
    expect(calls[1][1]?.signal?.aborted).toBe(false);
  });

  it("uses URI multipart when Expo cannot read the selected PDF", async () => {
    const append = setCloudinaryConfig();
    const uri = "content://provider/document/123";
    jest.mocked(expoFetch).mockRejectedValueOnce(new Error('Missing READ permission'));
    const uploaded = {
      secure_url: "https://res.cloudinary.com/demo/image/upload/scope.pdf",
      public_id: "scope",
      bytes: 10,
      resource_type: "image",
    };
    const requests = mockNativeRequests(JSON.stringify(uploaded));

    await expect(uploadAssetToCloudinary({
      uri,
      mimeType: "application/pdf",
      fileName: "scope.pdf",
      size: 10,
    })).resolves.toEqual(uploaded);

    expect(expoFetch).toHaveBeenCalledTimes(1);
    expect(append).toHaveBeenCalledWith("file", { uri, name: "scope.pdf", type: "application/pdf" });
    expect(requests[0].open).toHaveBeenCalledWith("POST", "https://api.cloudinary.com/v1_1/demo/auto/upload");
    expect(requests[0].setRequestHeader).not.toHaveBeenCalledWith("Content-Type", expect.anything());
  });

  it("tests the configured preset from Expo without reading a local file", async () => {
    const append = setCloudinaryConfig();
    const uploaded = {
      secure_url: "https://res.cloudinary.com/demo/image/upload/test.jpg",
      public_id: "test",
      bytes: 10,
      resource_type: "image",
    };
    jest.mocked(expoFetch).mockResolvedValueOnce({
      status: 200,
      text: async () => JSON.stringify(uploaded),
    } as Awaited<ReturnType<typeof expoFetch>>);

    await expect(testCloudinaryUpload()).resolves.toEqual(uploaded);
    expect(File).not.toHaveBeenCalled();
    expect(append).toHaveBeenCalledWith("file", expect.stringMatching(/^https:\/\/upload\.wikimedia\.org\//));
    expect(append).toHaveBeenCalledWith("upload_preset", "upload");
    expect(expoFetch).toHaveBeenCalledWith("https://api.cloudinary.com/v1_1/demo/image/upload", expect.objectContaining({ method: "POST" }));
  });

  it("uploads the picker JPEG without reopening its native URI", async () => {
    const append = setCloudinaryConfig();
    jest.mocked(ImagePicker.requestMediaLibraryPermissionsAsync).mockResolvedValue({ granted: true } as Awaited<ReturnType<typeof ImagePicker.requestMediaLibraryPermissionsAsync>>);
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: "content://provider/photo.jpg", width: 1, height: 1, mimeType: "image/jpeg", base64: "/9j/2Q==" }],
    });
    const uploaded = {
      secure_url: "https://res.cloudinary.com/demo/image/upload/photo.jpg",
      public_id: "photo",
      bytes: 4,
      resource_type: "image",
    };
    jest.mocked(expoFetch).mockResolvedValueOnce({
      status: 200,
      text: async () => JSON.stringify(uploaded),
    } as Awaited<ReturnType<typeof expoFetch>>);

    const selected = await pickPortfolioImage("library", true);
    expect(selected).not.toBeNull();
    await expect(uploadAssetToCloudinary(selected!)).resolves.toEqual(uploaded);
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({ base64: true }));
    expect(File).not.toHaveBeenCalled();
    expect(append).toHaveBeenCalledWith("file", "data:image/jpeg;base64,/9j/2Q==");
    expect(expoFetch).toHaveBeenCalledWith("https://api.cloudinary.com/v1_1/demo/image/upload", expect.objectContaining({ method: "POST" }));
  });

  it("refreshes expired tokens once on 401 during web multipart upload", async () => {
    Platform.OS = "web";
    await Storage.setAccessToken("expired-token");
    await Storage.setRefreshToken("valid-refresh-token");

    const fileBlob = new Blob(["%PDF-1.7 test"], { type: "application/pdf" });
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        text: async () => JSON.stringify({ message: "Expired token" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          accessToken: "fresh-access-token",
          refreshToken: "fresh-refresh-token",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        text: async () =>
          JSON.stringify({ _id: "att-1", fileName: "scope.pdf" }),
      });
    global.fetch = fetchMock as any;

    const result = await uploadNativeFile("/opportunities/opp-1/attachments", {
      uri: "blob:http://localhost/scope",
      mimeType: "application/pdf",
      fieldName: "file",
      fileName: "scope.pdf",
      file: fileBlob,
    });

    expect(result).toEqual({ _id: "att-1", fileName: "scope.pdf" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe(
      "Bearer expired-token",
    );
    expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe(
      "Bearer fresh-access-token",
    );
  });

  it("rejects empty 0-byte web uploads before contacting the API", async () => {
    Platform.OS = "web";
    await Storage.setAccessToken("valid-token");
    const emptyBlob = new Blob([], { type: "image/png" });
    const fetchMock = jest.fn();
    global.fetch = fetchMock as any;

    await expect(
      uploadNativeFile("/conversations/conv-1/messages", {
        uri: "blob:http://localhost/empty",
        mimeType: "image/png",
        fieldName: "image",
        file: emptyBlob,
      }),
    ).rejects.toThrow(ApiError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects 0-byte opportunity attachments and infers missing PDF MIME type from extension", async () => {
    const picker = DocumentPicker.getDocumentAsync as jest.Mock;
    picker.mockResolvedValueOnce({
      canceled: false,
      assets: [
        {
          uri: "file:///empty.pdf",
          name: "empty.pdf",
          mimeType: "application/pdf",
          size: 0,
        },
      ],
    });
    await expect(pickOpportunityAttachments()).rejects.toThrow("empty");

    picker.mockResolvedValueOnce({
      canceled: false,
      assets: [
        {
          uri: "file:///brief.pdf",
          name: "brief.pdf",
          mimeType: undefined,
          size: 1024,
        },
      ],
    });
    await expect(pickOpportunityAttachments()).resolves.toMatchObject([
      { name: "brief.pdf", mimeType: "application/pdf", size: 1024 },
    ]);
    expect(picker).toHaveBeenCalledWith(expect.objectContaining({ copyToCacheDirectory: true }));
  });

  it("rejects 0-byte portfolio/chat images and infers MIME type from extension", async () => {
    const reqPerm =
      ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock;
    const launchLib = ImagePicker.launchImageLibraryAsync as jest.Mock;
    reqPerm.mockResolvedValue({ granted: true });

    launchLib.mockResolvedValueOnce({
      canceled: false,
      assets: [
        {
          uri: "file:///empty.png",
          fileName: "empty.png",
          mimeType: "image/png",
          fileSize: 0,
        },
      ],
    });
    await expect(pickPortfolioImage("library")).rejects.toThrow("empty");

    launchLib.mockResolvedValueOnce({
      canceled: false,
      assets: [
        {
          uri: "file:///sample.webp",
          fileName: "sample.webp",
          mimeType: undefined,
          fileSize: 5120,
        },
      ],
    });
    await expect(pickPortfolioImage("library")).resolves.toMatchObject({
      fileName: "sample.webp",
      mimeType: "image/webp",
      fileSize: 5120,
    });
  });
});
