import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

type LoadingStateProps = {
  label?: string;
  compact?: boolean;
  mode?: "contained" | "screen";
};

/** A predictable, vertically centered loading state for app surfaces. */
export function LoadingState({
  label = "Loading…",
  compact = false,
  mode = "screen",
}: LoadingStateProps) {
  const colors = useTheme();
  return (
    <View
      style={[
        styles.container,
        mode === "screen" && styles.screen,
        compact && styles.compact,
      ]}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
    >
      <ActivityIndicator color={colors.primary} />
      <Text style={[styles.label, { color: colors.onSurfaceVariant }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    gap: Spacing.sm,
    justifyContent: "center",
    minHeight: 180,
    padding: Spacing.xl,
  },
  screen: { flex: 1, width: "100%" },
  compact: { minHeight: 88, padding: Spacing.lg },
  label: { fontSize: 14, lineHeight: 20 },
});
