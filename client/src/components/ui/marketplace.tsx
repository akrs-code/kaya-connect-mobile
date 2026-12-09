/**
 * @file marketplace.tsx
 * @description Shared marketplace presentation cards, headers, metrics, and opportunity rows.
 */

import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Opportunity } from "@/api/types";
import { formatCampusZone } from "@/constants/campus-zones";
import { BorderRadius, Spacing, TouchTarget } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { getOpportunityCategoryLabel } from "@/utils/opportunity-category";
import { Avatar } from "./avatar";
import { Card } from "./card";
import { Icon } from "./icon";
import { SkillTag } from "./skill-tag";

export type OpportunityCardStatusTone =
  | "info"
  | "success"
  | "warning"
  | "neutral"
  | "danger";

/**
 * Standardized section header with an optional 44px-tall trailing action trigger.
 */
export function SectionHeader({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: React.ReactNode;
  onAction?: () => void;
}) {
  const colors = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
        {title}
      </Text>
      {action ? (
        onAction ? (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={onAction}
            style={styles.headerAction}
          >
            <Text style={[styles.headerActionText, { color: colors.primary }]}>
              {action}
            </Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.headerAction}>
            <Text
              style={[
                styles.headerActionText,
                { color: colors.onSurfaceVariant },
              ]}
            >
              {action}
            </Text>
          </View>
        )
      ) : null}
    </View>
  );
}

/**
 * Compact stat tile used inside member profile headers.
 */
export function MetricTile({
  icon,
  label,
  value,
}: {
  icon: string;
  label: string;
  value: string | number;
}) {
  const colors = useTheme();
  return (
    <View
      style={[
        styles.metricTile,
        {
          backgroundColor: colors.surfaceSecondary,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.metricContainer}>
        <Text
          style={[styles.metricValue, { color: colors.onSurface }]}
          numberOfLines={1}
        >
          {value}
        </Text>
        <Icon name={icon} size={20} color={colors.primary} />
      </View>
      <Text
        style={[styles.metricLabel, { color: colors.onSurfaceVariant }]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

/**
 * Shared profile identity header card used on both personal and public profile views.
 */
export function ProfileHeader({
  name,
  avatarUrl,
  subtitle,
  isMsuVerified = false,
  children,
}: {
  name: string;
  avatarUrl?: string | null;
  subtitle?: string;
  label?: string;
  isMsuVerified?: boolean;
  children?: React.ReactNode;
}) {
  const colors = useTheme();
  return (
    <Card style={styles.profileHeader}>
      <View style={styles.profileIdentity}>
        <View style={[styles.avatarHalo, { backgroundColor: colors.primary }]}>
          <Avatar name={name} uri={avatarUrl} size={100} />
        </View>
        <View style={styles.profileCopy}>
          <View style={styles.profileNameRow}>
            <Text
              style={[styles.profileName, { color: colors.onSurface }]}
              numberOfLines={2}
            >
              {name}
            </Text>
            {isMsuVerified ? (
              <Icon
                name="verified"
                size={19}
                color={colors.primary}
                accessibilityLabel="MSU verified"
              />
            ) : null}
          </View>
          {subtitle ? (
            <View style={styles.profileMeta}>
              <Icon name="location_on" size={15} color={colors.primary} />
              <Text
                style={[styles.profileSubtitle, { color: colors.primary }]}
                numberOfLines={2}
              >
                {subtitle}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
      {children ? (
        <View
          style={[styles.profileDetails, { borderTopColor: colors.border }]}
        >
          {children}
        </View>
      ) : null}
    </Card>
  );
}

/**
 * Compact status key-value row with leading icon.
 */
export function StatusRow({
  icon,
  label,
  value,
}: {
  icon: string;
  label: string;
  value?: string;
}) {
  const colors = useTheme();
  return (
    <View style={styles.statusRow}>
      <Icon name={icon} size={17} color={colors.outline} />
      <Text
        style={[styles.statusLabel, { color: colors.onSurfaceVariant }]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {value ? (
        <Text
          style={[styles.statusValue, { color: colors.onSurface }]}
          numberOfLines={1}
        >
          {value}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Interactive list row with leading icon badge, title, optional description, and chevron.
 */
export function ActionListRow({
  icon,
  title,
  description,
  onPress,
}: {
  icon: string;
  title: string;
  description?: string;
  onPress?: () => void;
}) {
  const colors = useTheme();
  const content = (
    <>
      <View
        style={[styles.rowIcon, { backgroundColor: colors.surfaceSecondary }]}
      >
        <Icon name={icon} size={18} color={colors.primary} />
      </View>
      <View style={styles.rowCopy}>
        <Text style={[styles.rowTitle, { color: colors.onSurface }]}>
          {title}
        </Text>
        {description ? (
          <Text
            style={[styles.rowDescription, { color: colors.onSurfaceVariant }]}
            numberOfLines={1}
          >
            {description}
          </Text>
        ) : null}
      </View>
      {onPress ? (
        <Icon name="chevron_right" size={20} color={colors.outline} />
      ) : null}
    </>
  );
  return onPress ? (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.actionRow, { borderColor: colors.border }]}
    >
      {content}
    </TouchableOpacity>
  ) : (
    <View style={[styles.actionRow, { borderColor: colors.border }]}>
      {content}
    </View>
  );
}

function formatOpportunityLocation(opportunity: Opportunity): string {
  const location = opportunity.location;
  if (typeof location === "string") return formatCampusZone(location);
  return formatCampusZone(location?.area || location?.address);
}

function formatOpportunitySchedule(opportunity: Opportunity): string {
  const schedule = opportunity.schedule;
  if (typeof schedule === "string") return schedule || "Flexible";
  if (!schedule?.start) return "Flexible";
  const start = new Date(schedule.start);
  if (Number.isNaN(start.valueOf())) return "Flexible";
  const date = start.toLocaleDateString([], { month: "short", day: "numeric" });
  const end = schedule.end ? new Date(schedule.end) : null;
  const followingDay = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate() + 1,
  );
  if (
    end &&
    !Number.isNaN(end.valueOf()) &&
    start.getHours() === 0 &&
    start.getMinutes() === 0 &&
    end.getHours() === 0 &&
    end.getMinutes() === 0 &&
    end.valueOf() === followingDay.valueOf()
  ) {
    return `${date} · Whole day`;
  }
  const startTime = start.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
  const endTime =
    end && !Number.isNaN(end.valueOf())
      ? `–${end.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
      : "";
  return `${date} · ${startTime}${endTime}`;
}

function formatOpportunityCompensation(
  opportunity: Opportunity,
  isVolunteer: boolean,
): string {
  if (isVolunteer) return "Volunteer";
  const amount =
    opportunity.compensationAmount ?? opportunity.compensation?.amount;
  if (!amount) return "Paid task";
  const unit = opportunity.compensationUnit ?? opportunity.compensation?.unit;
  return `₱${amount.toLocaleString()}${unit === "per_hour" ? "/hr" : ""}`;
}

/**
 * Shared three-column metadata summary for browse and owned listings.
 */
export function OpportunityMetaGrid({
  location,
  time,
  compensation,
  isVolunteer = false,
}: {
  location: string;
  time: string;
  compensation: string;
  isVolunteer?: boolean;
}) {
  const colors = useTheme();
  return (
    <View
      style={[
        styles.metaGrid,
        {
          backgroundColor: colors.surfaceSecondary,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.metaColumn}>
        <Text style={[styles.metaLabel, { color: colors.outline }]}>
          Location
        </Text>
        <Text
          style={[styles.metaValue, { color: colors.onSurface }]}
          numberOfLines={1}
        >
          {location}
        </Text>
      </View>
      <View style={[styles.metaDivider, { backgroundColor: colors.border }]} />
      <View style={styles.metaColumn}>
        <Text style={[styles.metaLabel, { color: colors.outline }]}>Time</Text>
        <Text
          style={[styles.metaValue, { color: colors.onSurface }]}
          numberOfLines={1}
        >
          {time}
        </Text>
      </View>
      <View style={[styles.metaDivider, { backgroundColor: colors.border }]} />
      <View style={styles.metaColumn}>
        <Text style={[styles.metaLabel, { color: colors.outline }]}>
          Compensation
        </Text>
        <Text
          style={[
            styles.metaValue,
            { color: isVolunteer ? colors.secondary : colors.primary },
          ]}
          numberOfLines={1}
        >
          {compensation}
        </Text>
      </View>
    </View>
  );
}

/**
 * Reusable opportunity feed card displaying requester info, status pills,
 * metadata grid, skills, and an optional footer slot.
 */
export function OpportunityCard({
  opportunity,
  onPress,
  onRequesterPress,
  statusLabel,
  statusTone = "info",
  trailing,
}: {
  opportunity: Opportunity;
  onPress: () => void;
  onRequesterPress?: (userId: string) => void;
  statusLabel?: string;
  statusTone?: OpportunityCardStatusTone;
  trailing?: React.ReactNode;
}) {
  const colors = useTheme();
  const requester =
    typeof opportunity.requester === "object" ? opportunity.requester : null;
  const requesterName = requester?.fullName || "Community member";
  const location = formatOpportunityLocation(opportunity);
  const schedule = formatOpportunitySchedule(opportunity);
  const category = getOpportunityCategoryLabel(opportunity);
  const isVolunteer =
    opportunity.opportunityType === "volunteer" ||
    opportunity.compensationType === "unpaid";
  const pay = formatOpportunityCompensation(opportunity, isVolunteer);
  const posted = new Date(opportunity.createdAt);
  const postedLabel = Number.isNaN(posted.valueOf())
    ? ""
    : `Posted ${posted.toLocaleDateString([], { month: "short", day: "numeric" })}`;
  const skills = (
    opportunity.skillsRequired ??
    opportunity.qualifications ??
    []
  ).slice(0, 3);
  const previewImage = opportunity.attachments?.find((item) =>
    item.mimeType.startsWith("image/"),
  );
  const typeLabel = (opportunity.opportunityType || "Opportunity").replace(
    /_/g,
    " ",
  );
  const statusColors = {
    info: {
      backgroundColor: colors.paidBg,
      borderColor: colors.primary,
      color: colors.paidText,
    },
    success: {
      backgroundColor: colors.volunteerBg,
      borderColor: colors.secondary,
      color: colors.volunteerText,
    },
    warning: {
      backgroundColor: colors.warningBg,
      borderColor: colors.warningText,
      color: colors.warningText,
    },
    neutral: {
      backgroundColor: colors.surfaceSecondary,
      borderColor: colors.border,
      color: colors.onSurfaceVariant,
    },
    danger: {
      backgroundColor: colors.alertBg,
      borderColor: colors.error,
      color: colors.alertText,
    },
  }[statusTone];
  const { color: statusTextColor, ...statusPillStyle } = statusColors;

  return (
    <Card
      onPress={onPress}
      style={styles.opportunityCard}
      accessibilityLabel={`View ${opportunity.title}`}
    >
      <View style={styles.oppTop}>
        <View style={styles.requester}>
          {requester && onRequesterPress ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Open requester profile"
              onPress={(event) => {
                event.stopPropagation();
                onRequesterPress(requester._id);
              }}
            >
              <Avatar name={requesterName} uri={requester.avatarUrl} size={36} />
            </TouchableOpacity>
          ) : (
            <Avatar name={requesterName} uri={requester?.avatarUrl} size={36} />
          )}
          <View style={styles.requesterCopy}>
            <Text
              style={[styles.requesterName, { color: colors.onSurface }]}
              numberOfLines={1}
            >
              {requesterName}
            </Text>
            <Text style={[styles.posted, { color: colors.outline }]} numberOfLines={1}>
              {postedLabel}
            </Text>
          </View>
        </View>
        <View style={styles.statusGroup}>
          <View style={[styles.statusPill, statusPillStyle]}>
            <Text
              style={[styles.statusPillText, { color: statusTextColor }]}
              numberOfLines={1}
            >
              {statusLabel ?? typeLabel}
            </Text>
          </View>
          {category ? (
            <View
              style={[
                styles.categoryPill,
                { backgroundColor: colors.primaryContainer },
              ]}
            >
              <Text
                style={[styles.categoryPillText, { color: colors.onPrimary }]}
                numberOfLines={1}
              >
                {category}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.titleBlock}>
        <Text
          style={[styles.oppTitle, { color: colors.onSurface }]}
          numberOfLines={2}
        >
          {opportunity.title}
        </Text>
        <Text
          style={[styles.oppDescription, { color: colors.onSurfaceVariant }]}
          numberOfLines={2}
        >
          {opportunity.description}
        </Text>
      </View>

      {previewImage ? (
        <Image
          source={{ uri: previewImage.url }}
          accessibilityLabel="Listing photo"
          style={styles.attachmentPreview}
        />
      ) : null}

      <OpportunityMetaGrid
        location={location}
        time={schedule}
        compensation={pay}
        isVolunteer={isVolunteer}
      />

      {skills.length ? (
        <View style={styles.skillSection}>
          <Text style={[styles.skillLabel, { color: colors.outline }]}>
            Skills needed
          </Text>
          <View style={styles.skillRow}>
            {skills.map((skill) => (
              <SkillTag key={skill} label={skill} />
            ))}
          </View>
        </View>
      ) : null}

      {trailing ? (
        <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
          {trailing}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: TouchTarget.minSize,
  },
  profileHeader: {
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  profileIdentity: {
    alignItems: "center",
    flexDirection: "column",
    gap: Spacing.md,
    width: "100%",
  },
  avatarHalo: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    height: 110,
    justifyContent: "center",
    width: 110,
  },
  profileCopy: {
    alignItems: "center",
    gap: 4,
    width: "100%",
  },
  profileName: {
    fontSize: 22,
    fontWeight: "700",
    lineHeight: 28,
    textAlign: "center",
  },
  profileNameRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
  },
  profileMeta: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
    justifyContent: "center",
    paddingHorizontal: Spacing.md,
  },
  profileSubtitle: {
    flexShrink: 1,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  profileDetails: {
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: Spacing.xs,
    paddingTop: Spacing.md,
  },
  sectionTitle: { fontSize: 17, fontWeight: "700" },
  headerAction: {
    alignItems: "flex-end",
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
    paddingLeft: Spacing.md,
  },
  headerActionText: { fontSize: 13, fontWeight: "700" },
  metricTile: {
    alignItems: "flex-start",
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flex: 1,
    gap: 3,
    minWidth: "45%",
    padding: Spacing.sm + 2,
  },
  metricContainer: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.xs,
    justifyContent: "space-between",
    width: "100%",
  },
  metricValue: {
    flexShrink: 1,
    fontSize: 20,
    fontVariant: ["tabular-nums"],
    fontWeight: "700",
  },
  metricLabel: { fontSize: 11 },
  statusRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.sm,
    minHeight: 32,
  },
  statusLabel: { flex: 1, fontSize: 13 },
  statusValue: {
    fontSize: 13,
    fontVariant: ["tabular-nums"],
    fontWeight: "600",
  },
  actionRow: {
    alignItems: "center",
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: Spacing.sm,
    minHeight: 64,
    paddingVertical: Spacing.sm,
  },
  rowIcon: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  rowCopy: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 14, fontWeight: "700" },
  rowDescription: { fontSize: 12 },
  opportunityCard: { gap: Spacing.sm },
  oppTop: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: Spacing.xs,
  },
  requester: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    gap: Spacing.xs + 2,
    minWidth: 0,
  },
  requesterCopy: { alignItems: "flex-start", flex: 1, gap: 1, minWidth: 0 },
  requesterName: { fontSize: 12, fontWeight: "700", textAlign: "left" },
  posted: { fontSize: 11, textAlign: "left" },
  titleBlock: { gap: 2 },
  statusGroup: {
    alignItems: "center",
    flexDirection: "row",
    flexShrink: 1,
    gap: Spacing.xs,
    marginLeft: Spacing.sm,
  },
  statusPill: {
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    flexShrink: 1,
    maxWidth: 112,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  categoryPill: {
    borderRadius: BorderRadius.full,
    flexShrink: 1,
    maxWidth: 112,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  categoryPillText: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  oppTitle: { fontSize: 17, fontWeight: "700", lineHeight: 23 },
  oppDescription: { fontSize: 14, lineHeight: 20 },
  metaGrid: {
    alignItems: "stretch",
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    flexDirection: "row",
    minHeight: 60,
    overflow: "hidden",
  },
  metaColumn: {
    flex: 1,
    gap: 3,
    justifyContent: "center",
    minWidth: 0,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  metaDivider: {
    marginVertical: Spacing.sm,
    width: StyleSheet.hairlineWidth,
  },
  metaLabel: { fontSize: 10, fontWeight: "700", textTransform: "uppercase" },
  metaValue: { fontSize: 12, fontVariant: ["tabular-nums"], fontWeight: "700" },
  skillSection: { gap: Spacing.xs },
  skillLabel: { fontSize: 10, fontWeight: "700", textTransform: "uppercase" },
  skillRow: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.xs },
  cardFooter: {
    borderTopWidth: 1,
    flexDirection: "column",
    marginTop: Spacing.xs,
    paddingTop: Spacing.sm,
    width: "100%",
  },
  attachmentPreview: {
    borderRadius: BorderRadius.md,
    height: 160,
    marginTop: Spacing.sm,
    width: "100%",
  },
});
