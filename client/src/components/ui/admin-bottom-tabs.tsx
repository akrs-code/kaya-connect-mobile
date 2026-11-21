/**
 * @file admin-bottom-tabs.tsx
 * @description Bottom navigation bar for campus administrators with live moderation counts.
 */

import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  adminService,
  subscribeToAdminWorkSummary,
} from "@/api/services/admin.service";
import { roleNavigationConfig } from "@/constants/role-navigation";
import { BorderRadius, MaxContentWidth, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { Icon } from "./icon";

export type AdminTab =
  | "dashboard"
  | "reports"
  | "moderation"
  | "appeals"
  | "audit";

/**
 * Primary bottom tab bar for administrator consoles, respecting device safe areas.
 */
export function AdminBottomTabs({ active }: { active: AdminTab }) {
  const router = useRouter();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const [counts, setCounts] = React.useState({
    reports: 0,
    moderation: 0,
    appeals: 0,
  });
  const tabs = roleNavigationConfig.admin as readonly {
    id: AdminTab;
    label: string;
    icon: string;
    route: string;
  }[];

  React.useEffect(() => {
    let mounted = true;
    const loadCounts = () =>
      adminService
        .workSummary()
        .then((summary) => {
          if (mounted) {
            setCounts({
              reports: summary.openReports + summary.reviewReports,
              moderation: summary.visibleReviews,
              appeals: summary.pendingAppeals,
            });
          }
        })
        .catch(() => undefined);
    void loadCounts();
    const unsubscribe = subscribeToAdminWorkSummary(loadCounts);
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [active]);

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
        {tabs.map((tab) => {
          const selected = tab.id === active;
          const color = selected
            ? colors.primaryContainer
            : colors.onSurfaceVariant;
          const count =
            tab.id === "reports"
              ? counts.reports
              : tab.id === "moderation"
                ? counts.moderation
                : tab.id === "appeals"
                  ? counts.appeals
                  : 0;
          return (
            <TouchableOpacity
              key={tab.id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={
                count > 0 && tab.id === "moderation"
                  ? `${tab.label}, ${count} visible reviews`
                  : tab.label
              }
              onPress={() => router.replace(tab.route as any)}
              style={styles.tab}
            >
              <View
                style={[
                  styles.iconWrap,
                  selected && { backgroundColor: colors.backgroundSelected },
                ]}
              >
                <Icon name={tab.icon} size={21} color={color} />
                {count > 0 ? (
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: colors.primaryContainer },
                    ]}
                  >
                    <Text style={[styles.badgeText, { color: colors.onPrimary }]}>
                      {count > 99 ? "99+" : count}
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
                {tab.label}
              </Text>
              <View
                style={[
                  styles.indicator,
                  {
                    backgroundColor: selected
                      ? colors.primaryContainer
                      : "transparent",
                  },
                ]}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: 1, paddingTop: Spacing.xs },
  content: {
    alignSelf: "center",
    flexDirection: "row",
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.xs,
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
  label: { fontSize: 11, marginTop: 2 },
  badge: {
    borderRadius: BorderRadius.full,
    minWidth: 16,
    paddingHorizontal: 3,
    paddingVertical: 1,
    position: "absolute",
    right: -8,
    top: -5,
  },
  badgeText: { fontSize: 9, fontWeight: "700", textAlign: "center" },
  indicator: {
    borderRadius: BorderRadius.full,
    bottom: 0,
    height: 2,
    position: "absolute",
    width: 20,
  },
});
