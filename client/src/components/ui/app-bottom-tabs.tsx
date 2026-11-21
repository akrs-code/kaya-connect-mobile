/**
 * @file app-bottom-tabs.tsx
 * @description Role-aware bottom navigation bar for community members with safe-area padding.
 */

import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getRoleTab } from "@/constants/role-navigation";
import {
  BorderRadius,
  MaxContentWidth,
  Spacing,
} from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";
import { Icon } from "./icon";

export type AppTab =
  | "browse"
  | "applications"
  | "listings"
  | "tasks"
  | "messages";

interface AppBottomTabsProps {
  active: AppTab | null;
  applicationCount?: number;
}

/**
 * Primary bottom tab bar for regular member navigation, respecting home-indicator safe areas.
 */
export function AppBottomTabs({
  active,
  applicationCount = 0,
}: AppBottomTabsProps) {
  const router = useRouter();
  const { isAuthenticated, profile } = useAuth();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const intent = profile?.intent ?? "both";

  const navigate = (route: string, requiresAuth = false) => {
    router.replace(
      (requiresAuth && !isAuthenticated ? "/auth/login" : route) as any,
    );
  };

  const tab = (id: Exclude<AppTab, "browse"> | "browse", count?: number) => {
    const item = getRoleTab("user", id);
    if (!item) return null;
    const selected = active === id;
    const color = selected ? colors.primaryContainer : colors.onSurfaceVariant;
    const badgeCount = count ?? 0;
    return (
      <TouchableOpacity
        key={id}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        accessibilityLabel={item.label}
        style={styles.tab}
        onPress={() => navigate(item.route, item.requiresAuth)}
      >
        <View
          style={[
            styles.iconWrap,
            selected && { backgroundColor: colors.backgroundSelected },
          ]}
        >
          <Icon name={item.icon} size={22} color={color} />
          {badgeCount > 0 ? (
            <View
              style={[
                styles.badge,
                { backgroundColor: colors.primaryContainer },
              ]}
            >
              <Text style={[styles.badgeText, { color: colors.onPrimary }]}>
                {badgeCount > 99 ? "99+" : badgeCount}
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          numberOfLines={1}
          style={[
            styles.label,
            { color, fontWeight: selected ? "700" : "500" },
          ]}
        >
          {item.label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          minHeight: 60 + Math.max(insets.bottom, Spacing.sm),
          paddingBottom: Math.max(insets.bottom, Spacing.sm),
        },
      ]}
    >
      <View style={styles.content}>
        {tab("browse")}
        {intent === "requester"
          ? tab("listings")
          : tab("applications", applicationCount)}
        {intent === "provider" ? (
          tab("tasks")
        ) : (
          <View style={styles.postTab}>
            <TouchableOpacity
              accessibilityRole="tab"
              accessibilityLabel="Post a task"
              onPress={() =>
                navigate(getRoleTab("user", "post")?.route ?? "/", true)
              }
              style={[
                styles.postButton,
                { backgroundColor: colors.primaryContainer },
              ]}
            >
              <Icon name="add" size={20} color={colors.onPrimary} />
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  styles.postLabel,
                  { color: colors.onPrimary },
                ]}
              >
                Post
              </Text>
            </TouchableOpacity>
          </View>
        )}
        {intent === "both" ? tab("listings") : null}
        {tab("messages")}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderTopWidth: 1,
    paddingTop: Spacing.xs,
  },
  content: {
    alignSelf: "center",
    flexDirection: "row",
    height: 56,
    justifyContent: "space-between",
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.sm,
    width: "100%",
  },
  tab: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    minHeight: 56,
    minWidth: 0,
  },
  iconWrap: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    justifyContent: "center",
    minHeight: 28,
    minWidth: 38,
  },
  label: {
    fontSize: 11,
    marginTop: 2,
  },
  badge: {
    borderRadius: BorderRadius.full,
    minWidth: 16,
    paddingHorizontal: 3,
    paddingVertical: 1,
    position: "absolute",
    right: -8,
    top: -5,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: "700",
    textAlign: "center",
  },
  postTab: {
    alignItems: "center",
    flex: 1,
    height: 56,
    justifyContent: "center",
  },
  postButton: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    height: 46,
    justifyContent: "center",
    width: 46,
  },
  postLabel: { fontSize: 10, fontWeight: "700", marginTop: 0 },
});
