import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { usersService } from "@/api/services/users.service";

/** Requests permission only after the member explicitly opts in. */
export async function enableDeviceNotifications() {
  if (Platform.OS === "web" || !Device.isDevice) {
    throw new Error("Device notifications are available in an installed mobile app.");
  }
  const current = await Notifications.getPermissionsAsync();
  const permission = current.granted
    ? current
    : await Notifications.requestPermissionsAsync();
  if (!permission.granted) throw new Error("Notification permission was not granted.");
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  const token = await Notifications.getExpoPushTokenAsync({ projectId });
  await usersService.registerPushToken(token.data, Platform.OS === "ios" ? "ios" : "android");
  return token.data;
}
