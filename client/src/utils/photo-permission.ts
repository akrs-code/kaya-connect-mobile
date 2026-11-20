import * as ImagePicker from "expo-image-picker";
import { Linking } from "react-native";

export type PhotoPermissionSource = "camera" | "library";

export class PhotoPermissionError extends Error {
  readonly canOpenSettings: boolean;

  constructor(source: PhotoPermissionSource, canOpenSettings: boolean) {
    super(
      `Photo ${source === "camera" ? "camera" : "library"} access was not allowed. Open Settings to allow access, then try again.`,
    );
    this.name = "PhotoPermissionError";
    this.canOpenSettings = canOpenSettings;
  }
}

export async function requestPhotoPermission(source: PhotoPermissionSource) {
  const permission =
    source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new PhotoPermissionError(source, permission.canAskAgain === false);
  }
}

export function isPhotoPermissionError(error: unknown): error is PhotoPermissionError {
  return error instanceof PhotoPermissionError;
}

export async function openPhotoPermissionSettings() {
  await Linking.openSettings();
}
