import * as SecureStore from "expo-secure-store";
import { Storage } from "@/api/core/storage";

describe("native session storage", () => {
  const secure = SecureStore as jest.Mocked<typeof SecureStore>;

  beforeEach(() => jest.clearAllMocks());

  it("persists access and refresh tokens through SecureStore", async () => {
    secure.setItemAsync.mockResolvedValue(undefined);
    await Storage.setAccessToken("access-token");
    await Storage.setRefreshToken("refresh-token");
    expect(secure.setItemAsync).toHaveBeenCalledWith(
      "kc_access_token",
      "access-token",
    );
    expect(secure.setItemAsync).toHaveBeenCalledWith(
      "kc_refresh_token",
      "refresh-token",
    );
  });

  it("clears every stored credential on logout", async () => {
    secure.deleteItemAsync.mockResolvedValue(undefined);
    await Storage.clearAuth();
    expect(secure.deleteItemAsync).toHaveBeenCalledWith("kc_access_token");
    expect(secure.deleteItemAsync).toHaveBeenCalledWith("kc_refresh_token");
    expect(secure.deleteItemAsync).toHaveBeenCalledWith("kc_user_cache");
  });

  it("does not fall back to unprotected memory when native storage fails", async () => {
    secure.setItemAsync.mockRejectedValueOnce(new Error("unavailable"));
    await expect(Storage.setRefreshToken("refresh-token")).rejects.toThrow(
      "Secure device storage is unavailable",
    );
  });
});
