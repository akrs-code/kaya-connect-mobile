import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { BorderRadius, Spacing, Typography } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { Card } from "./card";
import { Icon } from "./icon";

const titleCase = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export function AdminDetailHero({ title, meta, primaryPill, primaryTone = "info", secondaryPill }: { title: string; meta: string; primaryPill: string; primaryTone?: "info" | "warning" | "danger" | "success" | "neutral"; secondaryPill?: string }) {
  const colors = useTheme();
  const tone = { info: [colors.paidBg, colors.paidText], warning: [colors.warningBg, colors.warningText], danger: [colors.alertBg, colors.alertText], success: [colors.volunteerBg, colors.volunteerText], neutral: [colors.surfaceSecondary, colors.onSurfaceVariant] }[primaryTone];
  return <Card style={styles.hero}><View style={styles.badges}><View style={[styles.pill, { backgroundColor: tone[0] }]}><Text style={[styles.pillText, { color: tone[1] }]}>{titleCase(primaryPill)}</Text></View>{secondaryPill ? <View style={[styles.pill, { backgroundColor: colors.surfaceSecondary }]}><Text style={[styles.pillText, { color: colors.onSurfaceVariant }]}>{titleCase(secondaryPill)}</Text></View> : null}</View><Text style={[styles.title, { color: colors.onSurface }]}>{title}</Text><View style={styles.meta}><Icon name="schedule" size={14} color={colors.outline} /><Text style={[styles.metaText, { color: colors.onSurfaceVariant }]}>{meta}</Text></View></Card>;
}

export function AdminDetailFacts({ facts }: { facts: { icon: string; label: string; value: string; accent?: string }[] }) {
  const colors = useTheme();
  return <Card style={styles.factsCard}><View style={[styles.facts, { backgroundColor: colors.surfaceSecondary, borderColor: colors.border }]}>{facts.map((fact, index) => <View key={fact.label} style={[styles.fact, index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}><Icon name={fact.icon} size={22} color={fact.accent ?? colors.primary} /><View style={styles.factCopy}><Text style={[styles.factLabel, { color: colors.outline }]}>{fact.label}</Text><Text style={[styles.factValue, { color: fact.accent ?? colors.onSurface }]}>{fact.value}</Text></View></View>)}</View></Card>;
}

export function AdminDetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  const colors = useTheme();
  return <Card style={styles.section}><Text style={[styles.sectionTitle, { color: colors.onSurface }]}>{title}</Text>{children}</Card>;
}

const styles = StyleSheet.create({
  hero: { gap: Spacing.sm }, badges: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.xs }, pill: { borderRadius: BorderRadius.sm, paddingHorizontal: Spacing.sm, paddingVertical: 4 }, pillText: { ...Typography.overline }, title: { ...Typography.display, letterSpacing: -0.3 }, meta: { alignItems: "center", flexDirection: "row", gap: Spacing.xs }, metaText: { ...Typography.label }, factsCard: { padding: 0 }, facts: { borderRadius: BorderRadius.md, borderWidth: 1, overflow: "hidden" }, fact: { alignItems: "center", flexDirection: "row", gap: Spacing.md, minHeight: 68, padding: Spacing.md }, factCopy: { flex: 1, gap: 2 }, factLabel: { ...Typography.overline }, factValue: { ...Typography.bodyStrong }, section: { gap: Spacing.sm }, sectionTitle: { ...Typography.sectionTitle },
});
