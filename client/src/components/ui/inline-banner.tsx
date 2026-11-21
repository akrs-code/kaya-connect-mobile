/**
 * @file inline-banner.tsx
 * @description Standardized feedback banner for inline errors, warnings, and informational notices
 * with an optional 44px-compliant action trigger.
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

export type InlineBannerTone = "error" | "warning" | "info" | "success";

export interface InlineBannerProps {
  message: string;
  title?: string;
  tone?: InlineBannerTone;
  icon?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionAccessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Displays inline feedback (errors, session notices, permission prompts, or policy notes)
 * using consistent semantic surface tokens and accessible action targets.
 */
export function InlineBanner({
  message,
  title,
  tone = "error",
  icon,
  actionLabel,
  onAction,
  actionAccessibilityLabel,
  style,
}: InlineBannerProps) {
  const colors = useTheme();

  const palette = {
    error: {
      bg: colors.alertBg,
      border: colors.error,
      fg: colors.alertText,
      defaultIcon: "error",
    },
    warning: {
      bg: colors.warningBg,
      border: colors.warningText,
      fg: colors.warningText,
      defaultIcon: "info",
    },
    info: {
      bg: colors.paidBg,
      border: colors.primary,
      fg: colors.paidText,
      defaultIcon: "info",
    },
    success: {
      bg: colors.volunteerBg,
      border: colors.secondary,
      fg: colors.volunteerText,
      defaultIcon: "verified",
    },
  }[tone];

  return (
    <View
      accessibilityRole={tone === "error" || tone === "warning" ? "alert" : undefined}
      style={[
        styles.banner,
        {
          backgroundColor: palette.bg,
          borderColor: tone === "info" || tone === "success" ? colors.border : "transparent",
        },
        style,
      ]}
    >
      <Icon
        name={icon ?? palette.defaultIcon}
        size={18}
        color={palette.fg}
        style={styles.icon}
      />
      <View style={styles.copy}>
        {title ? (
          <Text style={[styles.title, { color: palette.fg }]}>{title}</Text>
        ) : null}
        <Text style={[styles.message, { color: palette.fg }]}>{message}</Text>
      </View>
      {actionLabel && onAction ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={actionAccessibilityLabel ?? actionLabel}
          onPress={onAction}
          style={styles.actionButton}
        >
          <Text style={[styles.actionText, { color: palette.fg }]}>
            {actionLabel}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    alignItems: "center",
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  icon: {
    flexShrink: 0,
  },
  copy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  title: {
    ...Typography.label,
    fontWeight: "700",
  },
  message: {
    ...Typography.caption,
    fontWeight: "500",
  },
  actionButton: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
    minWidth: TouchTarget.minSize,
    paddingHorizontal: Spacing.xs,
  },
  actionText: {
    ...Typography.label,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
});
