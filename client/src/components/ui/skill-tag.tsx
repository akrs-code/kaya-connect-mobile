import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { BorderRadius, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

/** Consistent read-only skill label used in profiles and opportunity cards. */
export function SkillTag({ label }: { label: string }) {
  const colors = useTheme();
  return <View style={[styles.tag, { backgroundColor: colors.surfaceSecondary, borderColor: colors.border }]}><Text style={[styles.label, { color: colors.onSurface }]} numberOfLines={1}>{label}</Text></View>;
}

const styles = StyleSheet.create({
  tag: { alignItems: "center", borderRadius: BorderRadius.sm, borderWidth: 1, justifyContent: "center", maxWidth: 160, paddingHorizontal: Spacing.sm + 2, paddingVertical: 5 },
  label: { fontSize: 11, fontWeight: "600", textTransform: "capitalize" },
});
