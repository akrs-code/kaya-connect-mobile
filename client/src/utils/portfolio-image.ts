import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { Platform } from "react-native";
import { requestPhotoPermission } from "./photo-permission";
import { resolveUploadMimeType, uploadFileName } from "./upload-file";
import { MAX_BYTES, MAX_FILE_SIZE_MESSAGE } from "./upload-limits";

export const MAX_PORTFOLIO_FILE_SIZE = MAX_BYTES;
export const MAX_PORTFOLIO_ITEMS = 10;

export type PortfolioImageSource = "library" | "camera";

export interface SelectedPortfolioImage {
  uri: string;
  fileName: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  fileSize?: number;
  file?: Blob;
  jpegBase64?: string;
}
/**
 * Prompts camera/library photo selection with permission checks, empty/oversize validation,
 * and MIME/extension normalization.
 */
export async function pickPortfolioImage(
  source: PortfolioImageSource,
  includeUploadData = false,
): Promise<SelectedPortfolioImage | null> {
  await requestPhotoPermission(source);

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"],
    allowsEditing: false,
    ...(includeUploadData && Platform.OS !== "web" ? { base64: true, quality: 0.8 } : {}),
  };
  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);

  if (result.canceled || !result.assets?.[0]) return null;

  const asset = result.assets[0];
  const webFile = (asset as { file?: Blob }).file;
  const resolvedSize = asset.fileSize ?? webFile?.size;
  if (resolvedSize === 0) {
    throw new Error("Selected image is empty. Choose a valid JPEG, PNG, or WebP image.");
  }
  if (resolvedSize && resolvedSize > MAX_PORTFOLIO_FILE_SIZE) {
    throw new Error(MAX_FILE_SIZE_MESSAGE);
  }

  const mimeType = resolveUploadMimeType(
    asset.mimeType || webFile?.type,
    asset.fileName,
    asset.uri,
  );
  if (!mimeType || mimeType === "application/pdf") {
    throw new Error("Choose a JPEG, PNG, or WebP image.");
  }
  return {
    uri: asset.uri,
    fileName: uploadFileName(asset.fileName, mimeType, "image"),
    mimeType,
    fileSize: resolvedSize,
    ...(options.base64 && asset.base64 ? { jpegBase64: asset.base64 } : {}),
    ...(webFile ? { file: webFile } : {}),
  };
}

export async function normalizePhotoForUpload(
  image: SelectedPortfolioImage,
): Promise<SelectedPortfolioImage> {
  const result = await ImageManipulator.manipulateAsync(
    image.uri,
    [],
    { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG },
  );
  return {
    ...image,
    uri: result.uri,
    fileName: uploadFileName(image.fileName, "image/jpeg", "photo"),
    mimeType: "image/jpeg",
    file: undefined,
    fileSize: undefined,
  };
}
