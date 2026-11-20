import * as ImagePicker from "expo-image-picker";
import {
  PhotoPermissionError,
  requestPhotoPermission,
} from "@/utils/photo-permission";

describe("photo permission recovery", () => {
  it("allows photo selection after permission is granted", async () => {
    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
    await expect(requestPhotoPermission("library")).resolves.toBeUndefined();
  });

  it("explains how to recover after a permanent denial", async () => {
    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false, canAskAgain: false });
    await expect(requestPhotoPermission("library")).rejects.toEqual(
      expect.objectContaining<Partial<PhotoPermissionError>>({
        canOpenSettings: true,
        name: "PhotoPermissionError",
      }),
    );
  });
});
