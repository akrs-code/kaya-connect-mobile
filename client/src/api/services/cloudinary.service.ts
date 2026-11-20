import { File } from "expo-file-system";
import { fetch as expoFetch } from "expo/fetch";
import { Platform } from "react-native";
import { appendUploadFile, isUnreadableUpload, postUploadForm } from "@/utils/upload-file";
import { MAX_BYTES, MAX_FILE_SIZE_MESSAGE } from "@/utils/upload-limits";

export { MAX_BYTES } from "@/utils/upload-limits";

export type CloudinaryUpload = {
  secure_url: string;
  public_id: string;
  bytes: number;
  resource_type?: "image" | "video" | "raw";
};

const OFFLINE_MESSAGE =
  "Upload failed. Check your connection and try again.";
const TIMEOUT_MESSAGE =
  "The upload timed out. Check your connection and try again.";
const UNREADABLE_MESSAGE = "Couldn't read the selected file. Choose it again and retry.";
const UPLOAD_TIMEOUT_MS = 60_000;
const RETRY_DELAY_MS = 750;

function getCloudName() {
  const name = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim();
  return name && /^[a-z0-9_-]+$/i.test(name) ? name : undefined;
}

function addCloudinaryFields(form: FormData, preset: string, folder?: string) {
  form.append("upload_preset", preset);
  if (folder) form.append("folder", folder);
}

async function withTimeout<T>(
  timeoutMs: number,
  message: string,
  run: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      run(controller.signal),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(message));
          controller.abort();
        }, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Returns whether client-side unsigned Cloudinary uploads are configured via env vars.
 */
export function isCloudinaryPublicUploadConfigured(): boolean {
  return Boolean(
    getCloudName() && process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET?.trim(),
  );
}

/**
 * Uploads an image, video, or document using the unsigned Cloudinary preset.
 *
 * Cloudinary's `auto` endpoint selects the resource type from the file.
 */
export async function uploadAssetToCloudinary(
  asset: string | {
    uri: string;
    mimeType?: string;
    fileName?: string;
    file?: Blob;
    size?: number;
    jpegBase64?: string;
  } | { remoteImageUrl: string },
  folder?: string,
): Promise<CloudinaryUpload> {
  const cloudName = getCloudName();
  const uploadPreset = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET?.trim();
  if (!cloudName || !uploadPreset) {
    throw new Error(
      "Cloudinary upload is not configured. Set the public cloud name and unsigned upload preset.",
    );
  }

  const remoteImageUrl = typeof asset !== "string" && "remoteImageUrl" in asset
    ? asset.remoteImageUrl
    : undefined;
  const file = typeof asset === "string" ? { uri: asset } : "uri" in asset ? asset : { uri: "" };
  const jpegBase64 = file.jpegBase64;
  if (jpegBase64) {
    const padding = jpegBase64.endsWith("==") ? 2 : jpegBase64.endsWith("=") ? 1 : 0;
    if (Math.floor(jpegBase64.length * 3 / 4) - padding > MAX_BYTES) {
      throw new Error(MAX_FILE_SIZE_MESSAGE);
    }
  }
  const resourceType = remoteImageUrl || jpegBase64 ? "image" : "auto";
  const url = `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`;
  if ((file.file?.size ?? file.size ?? 0) > MAX_BYTES) {
    throw new Error(MAX_FILE_SIZE_MESSAGE);
  }
  let form = new FormData();
  let useUriMultipart = false;
  const prepareUriMultipart = async (signal?: AbortSignal) => {
    const uriForm = new FormData();
    await appendUploadFile(uriForm, "file", file, signal);
    addCloudinaryFields(uriForm, uploadPreset, folder);
    form = uriForm;
    useUriMultipart = true;
  };
  try {
    if (remoteImageUrl) {
      form.append("file", remoteImageUrl);
    } else if (jpegBase64) {
      form.append("file", `data:image/jpeg;base64,${jpegBase64}`);
    } else if (Platform.OS === "web") {
      await withTimeout(UPLOAD_TIMEOUT_MS, TIMEOUT_MESSAGE, (signal) =>
        appendUploadFile(form, "file", file, signal),
      );
    } else {
      let nativeFile: File | undefined;
      let nativeSize: number | undefined;
      try {
        nativeFile = new File(file.uri);
        nativeSize = nativeFile.size;
      } catch (error) {
        if (!isUnreadableUpload(error)) throw error;
      }
      if ((nativeSize ?? 0) > MAX_BYTES) throw new Error(MAX_FILE_SIZE_MESSAGE);
      if (nativeFile && nativeSize !== 0 && nativeSize !== undefined) {
        form.append("file", nativeFile);
      } else {
        await prepareUriMultipart();
      }
    }
  } catch (error) {
    if (error instanceof Error && [TIMEOUT_MESSAGE, MAX_FILE_SIZE_MESSAGE].includes(error.message)) throw error;
    throw new Error("Couldn't prepare the selected file. Choose a valid file and try again.");
  }
  if (!useUriMultipart) addCloudinaryFields(form, uploadPreset, folder);

  let failure = OFFLINE_MESSAGE;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    let result;
    try {
      result = await withTimeout(UPLOAD_TIMEOUT_MS, TIMEOUT_MESSAGE, async (signal) => {
        if (useUriMultipart) return postUploadForm(url, form, {}, signal);
        const send = Platform.OS === "web" ? globalThis.fetch : expoFetch;
        let response;
        try {
          response = await send(url, { method: "POST", body: form, signal });
        } catch (error) {
          // Expo may reject a picker URI before it sends any request. React Native
          // can open the same URI through the OS with explicit filename and MIME.
          if (remoteImageUrl || jpegBase64 || Platform.OS === "web" || !isUnreadableUpload(error)) throw error;
          await prepareUriMultipart(signal);
          return postUploadForm(url, form, {}, signal);
        }
        return { status: response.status, body: await response.text() };
      });
    } catch (error) {
      if (isUnreadableUpload(error)) {
        throw new Error(UNREADABLE_MESSAGE);
      }
      failure = error instanceof Error && error.message === TIMEOUT_MESSAGE
        ? TIMEOUT_MESSAGE
        : OFFLINE_MESSAGE;
      continue;
    }

    const { status, body } = result;
    if (status >= 200 && status < 300) {
      let payload: Partial<CloudinaryUpload> | null;
      try {
        payload = JSON.parse(body);
      } catch {
        throw new Error("The upload service returned an unreadable response. Try again.");
      }
      if (
        typeof payload?.secure_url === "string" && payload.secure_url &&
        typeof payload.public_id === "string" && payload.public_id
      ) {
        return {
          secure_url: payload.secure_url,
          public_id: payload.public_id,
          bytes: typeof payload.bytes === "number" ? payload.bytes : 0,
          resource_type:
            payload.resource_type === "image" ||
            payload.resource_type === "video" ||
            payload.resource_type === "raw"
              ? payload.resource_type
              : undefined,
        };
      }
    }
    if (status === 408 || status === 429 || status >= 500) {
      failure = "The upload service is temporarily unavailable. Try again shortly.";
      continue;
    }
    if (status === 413) throw new Error("This file is too large to upload. Choose a smaller file.");
    let reason: unknown;
    try {
      reason = JSON.parse(body)?.error?.message;
    } catch {
      // Some upstream failures return plain text instead of JSON.
    }
    if (typeof reason === "string" && reason.trim()) {
      throw new Error(`Cloudinary rejected the upload. ${reason.trim()}`);
    }
    throw new Error("The upload service couldn't accept this file. Choose a supported file and try again.");
  }
  throw new Error(failure);
}

/** Kept for existing avatar and portfolio callers. */
export const uploadImageToCloudinary = uploadAssetToCloudinary;

export function testCloudinaryUpload() {
  return uploadAssetToCloudinary({
    remoteImageUrl: "https://upload.wikimedia.org/wikipedia/commons/a/a3/June_odd-eyed-cat_cropped.jpg",
  });
}

export function optimizedCloudinaryImage(
  publicId: string,
  width = 1200,
): string {
  const cloudName = getCloudName();
  if (!cloudName) return "";
  return `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,q_auto,c_limit,w_${width}/${publicId}`;
}
