/**
 * @file filter-pills.tsx
 * @description Reusable pill selector for category, status, and activity filters.
 */

import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { BorderRadius, Spacing, TouchTarget, Typography } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export type FilterPill<T extends string | number> = { label: string; value: T };

type FilterPillsProps<T extends string | number> = {
  accessibilityLabel: string;
  pills: readonly FilterPill<T>[];
  value?: T;
  onChange: (value: T) => void;
  onClear?: () => void;
  scrollable?: boolean;
};

/**
 * Reusable pill selector for category, status, and activity filters with 44px touch height.
 */
export function FilterPills<T extends string | number>({
  accessibilityLabel,
  pills,
  value,
  onChange,
  onClear,
  scrollable = false,
}: FilterPillsProps<T>) {
  const colors = useTheme();
  const content = (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[styles.list, scrollable && styles.scrollableList]}
    >
      {pills.map((pill) => {
        const selected = pill.value === value;
        return (
          <TouchableOpacity
            key={pill.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            activeOpacity={0.8}
            onPress={() =>
              selected && onClear ? onClear() : onChange(pill.value)
            }
            style={[
              styles.pill,
              {
                backgroundColor: selected ? colors.paidBg : colors.surface,
                borderColor: selected ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                { color: selected ? colors.primary : colors.onSurface },
              ]}
            >
              {pill.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return scrollable ? (
    <ScrollView
      horizontal
      nestedScrollEnabled
      directionalLockEnabled
      showsHorizontalScrollIndicator={false}
    >
      {content}
    </ScrollView>
  ) : (
    content
  );
}

const styles = StyleSheet.create({
  list: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.xs,
  },
  scrollableList: {
    flexWrap: "nowrap",
    paddingVertical: 2,
  },
  pill: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
    paddingHorizontal: Spacing.md,
  },
  label: {
    ...Typography.label,
  },
});
