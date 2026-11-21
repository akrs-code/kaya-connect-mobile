/**
 * @file segmented-tabs.tsx
 * @description Shared segmented navigation for compact date ranges, auth toggles, and mutually exclusive views.
 */

import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { BorderRadius, Spacing, TouchTarget } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export type SegmentedTab<T extends string | number> = { label: string; value: T };

type SegmentedTabsProps<T extends string | number> = {
  accessibilityLabel: string;
  tabs: readonly SegmentedTab<T>[];
  value: T;
  onChange: (value: T) => void;
  scrollable?: boolean;
  tone?: "surface" | "primary";
};

/**
 * Shared segmented navigation enforcing 44px touch targets for mutually exclusive views.
 */
export function SegmentedTabs<T extends string | number>({
  accessibilityLabel,
  tabs,
  value,
  onChange,
  scrollable = false,
  tone = "surface",
}: SegmentedTabsProps<T>) {
  const colors = useTheme();
  const content = (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.rail,
        scrollable && styles.scrollableRail,
        { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
      ]}
    >
      {tabs.map((tab) => {
        const selected = tab.value === value;
        const activeBg =
          tone === "primary" ? colors.primaryContainer : colors.surface;
        const activeText =
          tone === "primary" ? colors.onPrimary : colors.onSurface;
        return (
          <TouchableOpacity
            key={tab.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            activeOpacity={0.85}
            onPress={() => onChange(tab.value)}
            style={[
              styles.tab,
              scrollable && styles.scrollableTab,
              selected && {
                backgroundColor: activeBg,
                borderColor:
                  tone === "primary" ? colors.primaryContainer : colors.border,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                { color: selected ? activeText : colors.onSurfaceVariant },
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return scrollable ? (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      {content}
    </ScrollView>
  ) : (
    content
  );
}

const styles = StyleSheet.create({
  rail: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flexDirection: "row",
    padding: 3,
  },
  scrollableRail: {
    gap: 3,
  },
  tab: {
    alignItems: "center",
    borderColor: "transparent",
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
    minWidth: 0,
    paddingHorizontal: Spacing.xs,
  },
  scrollableTab: {
    flex: undefined,
    paddingHorizontal: Spacing.md,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
  },
});
