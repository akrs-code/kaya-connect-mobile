/**
 * @file card.tsx
 * @description Standardized card surface container supporting selection states, clickable interactions, and semantic color tints.
 */

import React from "react";
import {
  StyleProp,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewProps,
  ViewStyle,
} from "react-native";
import { BorderRadius, Shadows, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export interface CardProps extends ViewProps {
  selected?: boolean;
  onPress?: () => void;
  variant?: "surface" | "secondary" | "paid" | "volunteer";
  style?: StyleProp<ViewStyle>;
}

/**
 * Standardized surface container supporting optional press interaction and selection highlighting.
 */
export function Card({
  children,
  selected = false,
  onPress,
  variant = "surface",
  style,
  ...rest
}: CardProps) {
  const colors = useTheme();

  const getBackgroundColor = () => {
    switch (variant) {
      case "paid":
        return colors.paidBg;
      case "volunteer":
        return colors.volunteerBg;
      case "secondary":
        return colors.surfaceSecondary;
      case "surface":
      default:
        return colors.surface;
    }
  };

  const borderStyle: ViewStyle = {
    borderColor: selected ? colors.primaryContainer : colors.border,
    borderWidth: selected ? 1.5 : 1,
  };

  const cardStyle = [
    styles.card,
    Shadows.card,
    borderStyle,
    { backgroundColor: getBackgroundColor() },
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity
        accessibilityRole="button"
        activeOpacity={0.92}
        onPress={onPress}
        style={cardStyle}
        {...rest}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return (
    <View style={cardStyle} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
  },
});
