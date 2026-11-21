/**
 * @file empty-state.tsx
 * @description Reusable empty, error, and dashed prompt state card.
 */

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { BorderRadius, Spacing, Typography } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { Button } from "./button";
import { Icon } from "./icon";

type EmptyStateProps = {
  icon: string;
  title?: string;
  description: string;
  action?: string;
  onAction?: () => void;
  compact?: boolean;
  dashed?: boolean;
};

/**
 * Displays an accessible empty or retryable error card in compact or full presentation.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  onAction,
  compact = false,
  dashed = false,
}: EmptyStateProps) {
  const colors = useTheme();
  const isDashed = compact || dashed;
  return (
    <View
      style={[
        styles.container,
        compact && styles.compactContainer,
        isDashed && styles.dashedContainer,
        {
          backgroundColor: isDashed ? colors.surfaceSecondary : colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <Icon name={icon} size={compact ? 22 : 36} color={colors.outline} />
      {title ? (
        <Text style={[styles.title, { color: colors.onSurface }]}>{title}</Text>
      ) : null}
      <Text
        style={[
          styles.description,
          compact && styles.compactDescription,
          { color: colors.onSurfaceVariant },
        ]}
      >
        {description}
      </Text>
      {action && onAction ? (
        <Button title={action} variant="outline" size="md" onPress={onAction} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    gap: Spacing.sm,
    justifyContent: "center",
    marginVertical: Spacing.md,
    padding: Spacing.xl,
  },
  dashedContainer: {
    borderStyle: "dashed",
  },
  compactContainer: {
    gap: Spacing.xs,
    marginVertical: 0,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.lg,
  },
  title: {
    ...Typography.title,
    letterSpacing: -0.25,
    textAlign: "center",
  },
  description: {
    ...Typography.body,
    lineHeight: 21,
    maxWidth: 280,
    textAlign: "center",
  },
  compactDescription: { fontSize: 13, lineHeight: 19 },
});
