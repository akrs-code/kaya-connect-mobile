/**
 * @file button.tsx
 * @description Standardized button component with primary, secondary, outline, blueOutline, ghost, and danger variants,
 * loading state spinner, and icon slots.
 */

import React from "react";
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableOpacityProps,
  ViewStyle,
} from "react-native";
import { BorderRadius, Spacing, TouchTarget } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { Icon } from "./icon";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "blueOutline"
  | "ghost"
  | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: string;
  rightIcon?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Standardized accessible button enforcing at least 44px height across all sizes.
 */
export function Button({
  title,
  variant = "primary",
  size = "lg",
  loading = false,
  leftIcon,
  rightIcon,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const colors = useTheme();

  const getBackgroundColor = () => {
    if (disabled) return colors.surfaceSecondary;
    switch (variant) {
      case "primary":
        return colors.primaryContainer;
      case "secondary":
        return colors.surfaceSecondary;
      case "outline":
      case "blueOutline":
      case "ghost":
        return "transparent";
      case "danger":
        return colors.error;
    }
  };

  const getTextColor = () => {
    if (disabled) return colors.outline;
    switch (variant) {
      case "primary":
      case "danger":
        return colors.onPrimary;
      case "secondary":
      case "outline":
        return colors.onSurface;
      case "blueOutline":
      case "ghost":
        return colors.primary;
    }
  };

  const getBorderColor = () => {
    if (variant === "outline") {
      return disabled ? colors.outline : colors.border;
    }
    if (variant === "blueOutline") {
      return disabled ? colors.outline : colors.primary;
    }
    return "transparent";
  };

  const textColor = getTextColor();
  const isOutlined = variant === "outline" || variant === "blueOutline";

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{
        disabled: Boolean(disabled || loading),
        busy: loading,
      }}
      disabled={disabled || loading}
      activeOpacity={0.78}
      style={[
        styles.base,
        styles[size],
        {
          backgroundColor: getBackgroundColor(),
          borderColor: getBorderColor(),
          borderWidth: isOutlined ? 1 : 0,
          opacity: disabled ? 0.6 : 1,
        },
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <>
          {leftIcon ? (
            <Icon
              name={leftIcon}
              size={18}
              color={textColor}
              style={styles.leftIcon}
            />
          ) : null}
          <Text
            numberOfLines={1}
            style={[styles.text, styles[`${size}Text`], { color: textColor }]}
          >
            {title}
          </Text>
          {rightIcon ? (
            <Icon
              name={rightIcon}
              size={18}
              color={textColor}
              style={styles.rightIcon}
            />
          ) : null}
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    borderRadius: BorderRadius.md,
    flexDirection: "row",
    justifyContent: "center",
    minWidth: TouchTarget.minSize,
  },
  sm: {
    minHeight: TouchTarget.minSize,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
  },
  md: {
    minHeight: TouchTarget.minSize,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
  },
  lg: {
    minHeight: TouchTarget.controlHeight,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  text: {
    flexShrink: 1,
    fontWeight: "700",
    letterSpacing: -0.1,
    textAlign: "center",
  },
  smText: {
    fontSize: 13,
  },
  mdText: {
    fontSize: 14,
  },
  lgText: {
    fontSize: 15,
  },
  leftIcon: {
    marginRight: Spacing.xs + 2,
  },
  rightIcon: {
    marginLeft: Spacing.xs + 2,
  },
});
