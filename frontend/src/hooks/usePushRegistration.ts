import { useEffect } from "react";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { registerExpoPushToken } from "../services/marketplace.service";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export function usePushRegistration(isAuthenticated: boolean) {
  useEffect(() => {
    if (!isAuthenticated || Platform.OS === "web") return;

    let cancelled = false;
    async function register() {
      try {
        const { status: existingStatus } =
          await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;
        if (existingStatus !== "granted") {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }
        if (finalStatus !== "granted" || cancelled) return;

        const tokenRes = await Notifications.getExpoPushTokenAsync();
        if (!cancelled && tokenRes.data) {
          await registerExpoPushToken(
            tokenRes.data,
            Platform.OS === "ios" ? "ios" : "android"
          );
        }
      } catch {
        // Gracefully ignore when running without EAS projectId or push capabilities
      }
    }

    void register();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);
}
