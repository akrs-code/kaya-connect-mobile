import * as DocumentPicker from "expo-document-picker";
import {
  resolveUploadMimeType,
  uploadFileName,
  type UploadMimeType,
} from "./upload-file";
import { MAX_BYTES, MAX_FILE_SIZE_MESSAGE } from "./upload-limits";

export const MAX_OPPORTUNITY_ATTACHMENTS = 5;
export const MAX_OPPORTUNITY_ATTACHMENT_SIZE = MAX_BYTES;

export type OpportunityAttachmentDraft = {
  uri: string;
  name: string;
  mimeType: UploadMimeType;
  size?: number;
  file?: Blob;
};

/**
 * Picks JPEG, PNG, WebP, or PDF attachments and enforces empty-file, size, and MIME checks.
 */
export async function pickOpportunityAttachments(): Promise<
  OpportunityAttachmentDraft[]
> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (result.canceled) return [];
  return result.assets.map((asset) => {
    const webFile = (asset as { file?: Blob }).file;
    const resolvedMime = resolveUploadMimeType(
      asset.mimeType || webFile?.type,
      asset.name,
      asset.uri,
    );

    if (!resolvedMime)
      throw new Error("Choose a JPEG, PNG, WebP, or PDF file.");

    const resolvedSize = asset.size ?? webFile?.size;
    if (resolvedSize === 0) {
      throw new Error("Selected file is empty. Choose a non-empty file.");
    }
    if (resolvedSize && resolvedSize > MAX_OPPORTUNITY_ATTACHMENT_SIZE) {
      throw new Error(MAX_FILE_SIZE_MESSAGE);
    }
    return {
      uri: asset.uri,
      name: uploadFileName(asset.name, resolvedMime, "attachment"),
      mimeType: resolvedMime,
      size: resolvedSize,
      ...(webFile ? { file: webFile } : {}),
    };
  });
}

