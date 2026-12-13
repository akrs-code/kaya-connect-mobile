/**
 * @file top-app-bar.tsx
 * @description Standardized navigation header bar displaying back button, brand title, and action buttons
 * with safe-area-aware mobile bottom-sheet menus for notifications and profile actions.
 */

import { useRouter } from "expo-router";
import React from "react";
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { notificationsService } from "@/api/services/notifications.service";
import { Notification } from "@/api/types";
import {
  BorderRadius,
  MaxContentWidth,
  Spacing,
  TouchTarget,
  Typography,
  ZIndex,
} from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";
import { Avatar } from "./avatar";
import { BottomSheet } from "./bottom-sheet";
import { Button } from "./button";
import { EmptyState } from "./empty-state";
import { Icon } from "./icon";

export interface TopAppBarProps {
  title?: string;
  showBack?: boolean;
  onBack?: () => void;
  /** @deprecated Help is no longer shown in app headers. */
  showHelp?: boolean;
  showNotifications?: boolean;
  /** Hide the account avatar trigger while viewing profile-related screens. */
  hideProfileAvatar?: boolean;
  rightAction?: React.ReactNode;
}

/**
 * Standardized top navigation bar with 44x44px action buttons and thumb-friendly
 * BottomSheet menus for notifications and account actions.
 */
export function AppHeader({
  title = "KayaConnect",
  showBack = true,
  onBack,
  showNotifications = true,
  hideProfileAvatar = false,
  rightAction,
}: TopAppBarProps) {
  const router = useRouter();
  const { isAuthenticated, logout, user } = useAuth();
  const colors = useTheme();
  const [notificationMenuVisible, setNotificationMenuVisible] =
    React.useState(false);
  const [profileMenuVisible, setProfileMenuVisible] = React.useState(false);
  const [recentNotifications, setRecentNotifications] = React.useState<
    Notification[]
  >([]);
  const notificationTriggerRef = React.useRef<any>(null);

  const loadNotifications = React.useCallback(() => {
    if (!isAuthenticated) return;
    notificationsService
      .list()
      .then(setRecentNotifications)
      .catch(() => setRecentNotifications([]));
  }, [isAuthenticated]);

  const closeNotificationMenu = React.useCallback(() => {
    setNotificationMenuVisible(false);
    if (Platform.OS === "web") notificationTriggerRef.current?.focus?.();
  }, []);

  const closeProfileMenu = React.useCallback(() => {
    setProfileMenuVisible(false);
  }, []);

  React.useEffect(() => {
    loadNotifications();
    const refresh = setInterval(loadNotifications, 30_000);
    return () => clearInterval(refresh);
  }, [loadNotifications]);

  React.useEffect(() => {
    if (notificationMenuVisible) loadNotifications();
  }, [loadNotifications, notificationMenuVisible]);

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const handleLogout = async () => {
    closeProfileMenu();
    closeNotificationMenu();
    await logout();
    router.replace("/auth/login");
  };

  const unreadCount = recentNotifications.filter((item) => !item.read).length;

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.surface, borderBottomColor: colors.border },
      ]}
    >
      <View style={styles.content}>
        {showBack ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={handleBack}
            style={styles.iconButton}
          >
            <Icon name="arrow_back" size={22} color={colors.primary} />
          </TouchableOpacity>
        ) : (
          <View style={styles.spacer} />
        )}

        <Text
          numberOfLines={1}
          style={[styles.title, { color: colors.onSurface }]}
        >
          {title}
        </Text>

        <View style={styles.rightActions}>
          {rightAction}
          {isAuthenticated && showNotifications ? (
            <TouchableOpacity
              ref={notificationTriggerRef}
              accessibilityRole="button"
              accessibilityLabel={`${unreadCount} unread notifications`}
              onPress={() => setNotificationMenuVisible(true)}
              style={styles.iconButton}
            >
              <Icon name="notifications" size={20} color={colors.primary} />
              {unreadCount > 0 ? (
                <View
                  style={[
                    styles.notificationCount,
                    { backgroundColor: colors.error },
                  ]}
                >
                  <Text
                    style={[
                      styles.notificationCountText,
                      { color: colors.onPrimary },
                    ]}
                  >
                    {Math.min(99, unreadCount)}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
          ) : null}
          {isAuthenticated && !hideProfileAvatar ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Open profile menu"
              onPress={() => setProfileMenuVisible(true)}
              style={styles.iconButton}
            >
              <Avatar name={user?.fullName} uri={user?.avatarUrl} size={30} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <BottomSheet
        visible={notificationMenuVisible}
        onClose={closeNotificationMenu}
        title="Notifications"
        subtitle={
          unreadCount > 0
            ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`
            : undefined
        }
        footer={
          <Button
            title="View all notifications"
            variant="outline"
            size="md"
            rightIcon="arrow_forward"
            onPress={() => {
              closeNotificationMenu();
              router.push("/notifications");
            }}
          />
        }
      >
        {recentNotifications.length ? (
          <View style={styles.notificationList}>
            {recentNotifications.slice(0, 5).map((notification) => (
              <TouchableOpacity
                key={notification._id}
                accessibilityRole="button"
                onPress={() => {
                  closeNotificationMenu();
                  router.push("/notifications");
                }}
                style={[
                  styles.notificationItem,
                  {
                    backgroundColor: notification.read
                      ? colors.surface
                      : colors.paidBg,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  numberOfLines={2}
                  style={[
                    styles.notificationDescription,
                    {
                      color: notification.read
                        ? colors.onSurfaceVariant
                        : colors.onSurface,
                      fontWeight: notification.read ? "400" : "600",
                    },
                  ]}
                >
                  {notification.message}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <EmptyState
            compact
            icon="notifications"
            description="You have no recent notifications."
          />
        )}
      </BottomSheet>

      <BottomSheet
        visible={profileMenuVisible}
        onClose={closeProfileMenu}
        title={user?.fullName || "Account"}
        subtitle={user?.email}
        scrollable={false}
      >
        <View style={styles.profileMenuList}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            onPress={() => {
              closeProfileMenu();
              router.push(
                user?.role === "admin" ? "/admin/account" : "/profile",
              );
            }}
            style={[
              styles.menuItem,
              {
                backgroundColor: colors.surfaceSecondary,
                borderColor: colors.border,
              },
            ]}
          >
            <Icon name="person" size={20} color={colors.primary} />
            <Text style={[styles.menuItemText, { color: colors.onSurface }]}>
              Profile
            </Text>
            <Icon name="chevron_right" size={18} color={colors.outline} />
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Log out"
            onPress={handleLogout}
            style={[
              styles.menuItem,
              {
                backgroundColor: colors.alertBg,
                borderColor: colors.errorContainer,
              },
            ]}
          >
            <Icon name="logout" size={20} color={colors.alertText} />
            <Text style={[styles.menuItemText, { color: colors.alertText }]}>
              Log out
            </Text>
          </TouchableOpacity>
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderBottomWidth: 1,
    minHeight: 60,
    zIndex: ZIndex.header,
  },
  content: {
    alignItems: "center",
    alignSelf: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    maxWidth: MaxContentWidth,
    minHeight: 60,
    paddingHorizontal: Spacing.md,
    width: "100%",
  },
  iconButton: {
    alignItems: "center",
    borderRadius: BorderRadius.md,
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
    minWidth: TouchTarget.minSize,
    padding: Spacing.xs,
  },
  notificationCount: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    height: 18,
    justifyContent: "center",
    minWidth: 18,
    paddingHorizontal: 4,
    position: "absolute",
    right: 2,
    top: 4,
  },
  notificationCountText: { fontSize: 10, fontWeight: "700" },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: -0.35,
    marginHorizontal: Spacing.xs,
    textAlign: "center",
  },
  rightActions: {
    alignItems: "center",
    flexDirection: "row",
    gap: 2,
    justifyContent: "flex-end",
    minWidth: TouchTarget.minSize,
  },
  spacer: {
    width: TouchTarget.minSize,
  },
  notificationList: {
    gap: Spacing.xs,
  },
  notificationItem: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  notificationDescription: {
    ...Typography.caption,
  },
  profileMenuList: {
    gap: Spacing.sm,
  },
  menuItem: {
    alignItems: "center",
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: Spacing.sm,
    minHeight: TouchTarget.comfortable,
    paddingHorizontal: Spacing.md,
  },
  menuItemText: {
    ...Typography.bodyStrong,
    flex: 1,
  },
});

/** @deprecated Use AppHeader for new screens. */
export const TopAppBar = AppHeader;
