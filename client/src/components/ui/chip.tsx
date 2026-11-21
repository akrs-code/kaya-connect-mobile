/**
 * @file chip.tsx
 * @description Standardized interactive chip supporting selection toggles, removable tags, and weekly schedule day selectors.
 */

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { BorderRadius, Spacing, TouchTarget } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { Icon } from "./icon";

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  onRemove?: () => void;
  variant?: "filter" | "tag" | "day";
  subLabel?: string;
  icon?: string;
}

/**
 * Interactive chip supporting filter selection, removable tags, and weekly schedule day buttons,
 * each enforcing a minimum 44px touch height.
 */
export function Chip({
  label,
  selected = false,
  onPress,
  onRemove,
  variant = "filter",
  subLabel,
  icon,
}: ChipProps) {
  const colors = useTheme();

  if (variant === "day") {
    return (
      <TouchableOpacity
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={subLabel ? `${label} (${subLabel})` : label}
        activeOpacity={0.8}
        onPress={onPress}
        style={[
          styles.dayChip,
          {
            backgroundColor: selected ? colors.paidBg : colors.surface,
            borderColor: selected ? colors.primary : colors.border,
          },
        ]}
      >
        {subLabel ? (
          <Text
            style={[
              styles.daySubLabel,
              { color: selected ? colors.primary : colors.outline },
            ]}
          >
            {subLabel}
          </Text>
        ) : null}
        <Text
          style={[
            styles.dayLabel,
            { color: selected ? colors.primary : colors.onSurfaceVariant },
          ]}
        >
          {label}
        </Text>
      </TouchableOpacity>
    );
  }

  if (variant === "tag") {
    return (
      <View
        style={[
          styles.tag,
          {
            backgroundColor: colors.paidBg,
            borderColor: colors.border,
          },
        ]}
      >
        <Text style={[styles.tagText, { color: colors.paidText }]} numberOfLines={1}>
          {label}
        </Text>
        {onRemove ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Remove ${label}`}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={onRemove}
            style={styles.removeButton}
          >
            <Icon name="close" size={14} color={colors.paidText} />
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  return (
    <TouchableOpacity
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      activeOpacity={0.8}
      onPress={onPress}
      style={[
        styles.filterChip,
        {
          backgroundColor: selected ? colors.paidBg : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}
    >
      <Icon
        name={selected ? "check" : icon || "add"}
        size={15}
        color={selected ? colors.primary : colors.outline}
        style={styles.chipIcon}
      />
      <Text
        style={[
          styles.filterLabel,
          {
            color: selected ? colors.primary : colors.onSurface,
            fontWeight: selected ? "600" : "500",
          },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  filterChip: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    flexDirection: "row",
    marginBottom: Spacing.xs + 2,
    marginRight: Spacing.xs + 2,
    minHeight: TouchTarget.minSize,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  chipIcon: {
    marginRight: Spacing.xs,
  },
  filterLabel: {
    fontSize: 13,
  },
  tag: {
    alignItems: "center",
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flexDirection: "row",
    marginBottom: Spacing.xs,
    marginRight: Spacing.xs,
    minHeight: TouchTarget.minSize,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.xs,
  },
  tagText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "600",
    marginRight: Spacing.xs,
    maxWidth: 200,
  },
  removeButton: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
    minWidth: TouchTarget.minSize,
  },
  dayChip: {
    alignItems: "center",
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 52,
    minWidth: TouchTarget.minSize,
    paddingVertical: Spacing.sm,
  },
  daySubLabel: {
    fontSize: 11,
    marginBottom: 2,
  },
  dayLabel: {
    fontSize: 13,
    fontWeight: "700",
  },
});
