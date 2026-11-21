import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { BorderRadius, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { Avatar } from "./avatar";
import { Card } from "./card";
import { Icon } from "./icon";

type Tone = "info" | "success" | "warning" | "danger" | "neutral";

type AdminQueueCardProps = {
  actor: string;
  actorDetail?: string;
  date: string;
  primaryPill: string;
  primaryTone?: Tone;
  primaryIcon?: string;
  secondaryPill?: string;
  title: string;
  description: string;
  footer?: string;
  onPress?: () => void;
  children?: React.ReactNode;
};

/** Opportunity-card hierarchy adapted for admin queues. */
const titleCase = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export function AdminQueueCard({ actor, actorDetail, date, primaryPill, primaryTone = "info", primaryIcon, secondaryPill, title, description, footer, onPress, children }: AdminQueueCardProps) {
  const colors = useTheme();
  const tone = {
    info: { backgroundColor: colors.paidBg, color: colors.paidText },
    success: { backgroundColor: colors.volunteerBg, color: colors.volunteerText },
    warning: { backgroundColor: colors.warningBg, color: colors.warningText },
    danger: { backgroundColor: colors.alertBg, color: colors.alertText },
    neutral: { backgroundColor: colors.surfaceSecondary, color: colors.onSurfaceVariant },
  }[primaryTone];
  return <Card onPress={onPress} style={styles.card} accessibilityLabel={onPress ? `View ${title}` : undefined}>
    <View style={styles.top}>
      <View style={styles.actor}><Avatar name={actor} size={36} /><View style={styles.actorCopy}><Text numberOfLines={1} style={[styles.actorName, { color: colors.onSurface }]}>{actor}</Text><Text style={[styles.date, { color: colors.outline }]}>{actorDetail ? `${actorDetail} · ${date}` : date}</Text></View></View>
      <View style={styles.pills}><View style={[styles.pill, styles.primaryPill, { backgroundColor: tone.backgroundColor }]}>{primaryIcon ? <Icon name={primaryIcon} size={13} color={tone.color} filled /> : null}<Text numberOfLines={1} style={[styles.pillText, { color: tone.color }]}>{titleCase(primaryPill)}</Text></View>{secondaryPill ? <View style={[styles.pill, { backgroundColor: colors.primaryContainer }]}><Text numberOfLines={1} style={[styles.pillText, { color: colors.onPrimary }]}>{`(${titleCase(secondaryPill)})`}</Text></View> : null}</View>
    </View>
    <View style={styles.copy}><Text numberOfLines={2} style={[styles.title, { color: colors.onSurface }]}>{title}</Text><Text numberOfLines={2} style={[styles.description, { color: colors.onSurfaceVariant }]}>{description}</Text></View>
    {footer ? <Text style={[styles.footer, { color: colors.primary }]}>{footer}</Text> : null}
    {children}
  </Card>;
}

const styles = StyleSheet.create({
  card: { gap: Spacing.sm }, top: { alignItems: "flex-start", flexDirection: "row", gap: Spacing.sm, justifyContent: "space-between" }, actor: { alignItems: "center", flex: 1, flexDirection: "row", gap: Spacing.sm }, actorCopy: { flex: 1 }, actorName: { fontSize: 13, fontWeight: "700" }, date: { fontSize: 11, marginTop: 2 }, pills: { alignItems: "flex-end", flexDirection: "row", flexShrink: 1, flexWrap: "wrap", gap: Spacing.xs, justifyContent: "flex-end" }, pill: { borderRadius: BorderRadius.full, paddingHorizontal: Spacing.sm, paddingVertical: 3 }, primaryPill: { alignItems: "center", flexDirection: "row", gap: 2 }, pillText: { fontSize: 11, fontWeight: "700", maxWidth: 116 }, copy: { gap: Spacing.xs }, title: { fontSize: 16, fontWeight: "700" }, description: { fontSize: 13, lineHeight: 19 }, footer: { fontSize: 12, fontWeight: "700" },
});
