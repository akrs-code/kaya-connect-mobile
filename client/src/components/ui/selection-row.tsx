/**
 * @file selection-row.tsx
 * @description Reusable accessible radio/checkbox row card with minimum 48px touch target height.
 */

import React from "react";
import {
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native";
import {
  BorderRadius,
  Spacing,
  TouchTarget,
  Typography,
} from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { Icon } from "./icon";

export interface SelectionRowProps {
  mode?: "radio" | "checkbox";
  title: string;
  description?: string;
  icon?: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  tone?: "primary" | "danger";
  style?: StyleProp<ViewStyle>;
}

/**
 * Standardized radio or checkbox option card ensuring uniform border states,
 * semantic accessibility attributes, and comfortable mobile tap ergonomics.
 */
export function SelectionRow({
  mode = "radio",
  title,
  description,
  icon,
  selected,
  onPress,
  disabled = false,
  tone = "primary",
  style,
}: SelectionRowProps) {
  const colors = useTheme();
  const accentColor = tone === "danger" ? colors.alertText : colors.primaryContainer;
  const selectedBg = tone === "danger" ? colors.alertBg : colors.paidBg;
  const selectedBorder = tone === "danger" ? colors.alertText : colors.primaryContainer;

  return (
    <TouchableOpacity
      accessibilityRole={mode}
      accessibilityState={
        mode === "radio"
          ? { selected, disabled }
          : { checked: selected, disabled }
      }
      activeOpacity={0.8}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.row,
        {
          backgroundColor: selected ? selectedBg : colors.surface,
          borderColor: selected ? selectedBorder : colors.border,
          borderWidth: selected ? 1.5 : 1,
          opacity: disabled ? 0.6 : 1,
        },
        style,
      ]}
    >
      {icon ? (
        <Icon
          name={icon}
          size={20}
          color={selected ? accentColor : colors.onSurfaceVariant}
          style={styles.leadingIcon}
        />
      ) : null}

      <View style={styles.copy}>
        <Text
          style={[
            styles.title,
            {
              color: colors.onSurface,
              fontWeight: selected ? "700" : "600",
            },
          ]}
        >
          {title}
        </Text>
        {description ? (
          <Text
            style={[
              styles.description,
              {
                color: selected && tone === "primary"
                  ? colors.paidText
                  : colors.onSurfaceVariant,
              },
            ]}
          >
            {description}
          </Text>
        ) : null}
      </View>

      {mode === "radio" ? (
        <View
          style={[
            styles.radioOuter,
            {
              borderColor: selected ? accentColor : colors.outlineVariant,
              backgroundColor: selected ? accentColor : "transparent",
            },
          ]}
        >
          {selected ? (
            <View style={[styles.radioDot, { backgroundColor: colors.onPrimary }]} />
          ) : null}
        </View>
      ) : (
        <View
          style={[
            styles.checkboxBox,
            {
              backgroundColor: selected ? accentColor : "transparent",
              borderColor: selected ? accentColor : colors.outlineVariant,
            },
          ]}
        >
          {selected ? (
            <Icon name="check" size={14} color={colors.onPrimary} />
          ) : null}
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: "center",
    borderRadius: BorderRadius.md,
    flexDirection: "row",
    gap: Spacing.md,
    minHeight: TouchTarget.comfortable,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  leadingIcon: {
    flexShrink: 0,
  },
  copy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  title: {
    ...Typography.body,
  },
  description: {
    ...Typography.caption,
  },
  radioOuter: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    height: 20,
    justifyContent: "center",
    width: 20,
  },
  radioDot: {
    borderRadius: BorderRadius.full,
    height: 8,
    width: 8,
  },
  checkboxBox: {
    alignItems: "center",
    borderRadius: 6,
    borderWidth: 1.5,
    height: 22,
    justifyContent: "center",
    width: 22,
  },
});
