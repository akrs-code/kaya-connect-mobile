import { Platform } from "react-native";
import { File } from "expo-file-system";

const extensions = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
} as const;

export type UploadMimeType = keyof typeof extensions;

function pickerFileName(value?: string | null): string | undefined {
  const name = value
    ?.split(/[\\/]/)
    .pop()
    ?.replace(/[\r\n"]/g, "_")
    .trim();
  return name && name !== "." && name !== ".." ? name : undefined;
}

function fileNameFromUri(uri: string): string | undefined {
  if (!/^(file|content):\/\//i.test(uri)) return;
  const segment = uri.split(/[?#]/)[0].split("/").pop() || "";
  try {
    return pickerFileName(decodeURIComponent(segment));
  } catch {
    return pickerFileName(segment);
  }
}

export function resolveUploadMimeType(
  mimeType: string | undefined,
  fileName: string | null | undefined,
  uri: string,
): UploadMimeType | undefined {
  const type = mimeType?.split(";")[0].trim().toLowerCase();
  if (type === "image/jpg" || type === "image/pjpeg") return "image/jpeg";
  if (type && Object.hasOwn(extensions, type)) return type as UploadMimeType;
  for (const name of [fileName, fileNameFromUri(uri)]) {
    switch (name?.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase()) {
      case "pdf":
        return "application/pdf";
      case "jpeg":
      case "jpg":
        return "image/jpeg";
      case "png":
        return "image/png";
      case "webp":
        return "image/webp";
    }
  }
}

export function uploadFileName(
  fileName: string | null | undefined,
  mimeType: UploadMimeType,
  fallbackPrefix = "upload",
): string {
  const name = pickerFileName(fileName) || `${fallbackPrefix}-${Date.now()}`;
  return /\.[a-z0-9]+$/i.test(name) ? name : `${name}.${extensions[mimeType]}`;
}

type UploadAsset = {
  uri: string;
  fileName?: string;
  mimeType?: string;
  file?: Blob;
};

/** React Native's networking module accepts URI-backed parts on native. */
export async function appendUploadFile(
  form: FormData,
  field: string,
  asset: UploadAsset,
  signal?: AbortSignal,
) {
  if (Platform.OS !== "web") {
    if (!/^(file|content):\/\//i.test(asset.uri)) {
      throw new Error("Choose the file again before uploading.");
    }
    const mime = resolveUploadMimeType(asset.mimeType, asset.fileName, asset.uri);
    if (!mime) throw new Error("Choose a JPEG, PNG, WebP, or PDF file.");
    const name = uploadFileName(asset.fileName || fileNameFromUri(asset.uri), mime);
    try {
      const nativeFile = new File(asset.uri);
      if (nativeFile.size > 0) {
        form.append(field, nativeFile as unknown as Blob);
        return;
      }
    } catch {
      // Fall back to React Native's URI-backed multipart part below.
    }
    // React Native accepts this native part shape. The DOM declaration only lists Blob/string.
    form.append(field, { uri: asset.uri, name, type: mime } as unknown as Blob);
    return;
  }

  const blob = asset.file ?? (await (await fetch(asset.uri, { signal })).blob());
  if (!blob.size) throw new Error("Selected file is empty. Choose a valid file.");
  const fileName = asset.fileName ?? (blob as Blob & { name?: string }).name;
  const mime = resolveUploadMimeType(asset.mimeType || blob.type, fileName, asset.uri);
  if (!mime) throw new Error("Choose a JPEG, PNG, WebP, or PDF file.");
  form.append(
    field,
    blob.type === mime ? blob : new Blob([blob], { type: mime }),
    uploadFileName(fileName, mime),
  );
}

export function isUnreadableUpload(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /missing ['"]?read|permission deni|securityexception|could not retrieve file|could not open (file|input stream)/i.test(message);
}

export async function postUploadForm(
  url: string,
  form: FormData,
  headers: Record<string, string> = {},
  signal?: AbortSignal,
): Promise<{ status: number; body: string }> {
  if (Platform.OS === "web") {
    const response = await fetch(url, { method: "POST", body: form, headers, signal });
    return { status: response.status, body: await response.text() };
  }

  // Expo SDK 58 replaces global fetch with expo/fetch. XHR sends URI parts
  // through React Native's networking module, where Android opens the URI.
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Upload cancelled."));
      return;
    }
    const request = new XMLHttpRequest();
    request.open("POST", url);
    for (const [name, value] of Object.entries(headers)) {
      request.setRequestHeader(name, value);
    }
    const abort = () => request.abort();
    const cleanup = () => signal?.removeEventListener("abort", abort);
    request.onload = () => {
      cleanup();
      resolve({ status: request.status, body: request.responseText });
    };
    request.onerror = () => {
      cleanup();
      reject(new Error(request.responseText || "Network request failed."));
    };
    request.onabort = () => {
      cleanup();
      reject(new Error("Upload cancelled."));
    };
    signal?.addEventListener("abort", abort);
    try {
      request.send(form);
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}
