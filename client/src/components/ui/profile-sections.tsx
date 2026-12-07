/**
 * @file profile-sections.tsx
 * @description Shared portfolio carousel and community review cards reused across personal
 * and public member profile screens for consistent mobile typography and layout.
 */

import React from "react";
import {
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import type { PortfolioItem, Review } from "@/api/types";
import { BorderRadius, Spacing, Typography } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { Card } from "./card";
import { EmptyState } from "./empty-state";
import { Icon } from "./icon";
import { SectionHeader } from "./marketplace";

export interface PortfolioSectionProps {
  items: PortfolioItem[];
  emptyDescription: string;
  showCount?: boolean;
}

/**
 * Displays a horizontal carousel of portfolio work samples or a compact empty state.
 */
export function PortfolioSectionCard({
  items,
  emptyDescription,
  showCount = false,
}: PortfolioSectionProps) {
  const colors = useTheme();
  return (
    <Card style={styles.sectionCard}>
      <SectionHeader
        title="Work samples"
        action={
          showCount && items.length
            ? `${items.length} item${items.length === 1 ? "" : "s"}`
            : undefined
        }
      />
      {items.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.portfolioList}
        >
          {items.map((item, index) => (
            <View
              key={item._id || `${item.title}-${index}`}
              style={[
                styles.portfolioItem,
                {
                  backgroundColor: colors.canvas,
                  borderColor: colors.border,
                },
              ]}
            >
              {item.imageUrl ? (
                <Image
                  source={{ uri: item.imageUrl }}
                  accessibilityLabel={item.title}
                  style={styles.portfolioThumb}
                />
              ) : (
                <TouchableOpacity
                  accessibilityRole="link"
                  accessibilityLabel="Open portfolio link"
                  onPress={() => item.linkUrl && Linking.openURL(item.linkUrl)}
                  style={[styles.portfolioThumb, styles.linkThumb]}
                >
                  <Icon name="link" size={28} color={colors.primary} />
                  <Text style={[styles.linkText, { color: colors.primary }]}>
                    Open link
                  </Text>
                </TouchableOpacity>
              )}
              <View style={styles.portfolioMeta}>
                <Text
                  style={[styles.portfolioTitle, { color: colors.onSurface }]}
                  numberOfLines={1}
                >
                  {item.title}
                </Text>
                {item.description ? (
                  <Text
                    style={[
                      styles.portfolioDescription,
                      { color: colors.onSurfaceVariant },
                    ]}
                    numberOfLines={1}
                  >
                    {item.description}
                  </Text>
                ) : null}
              </View>
            </View>
          ))}
        </ScrollView>
      ) : (
        <EmptyState compact icon="image" description={emptyDescription} />
      )}
    </Card>
  );
}

export interface ReviewsSectionProps {
  reviews: Review[];
  emptyDescription: string;
  showCount?: boolean;
}

/**
 * Displays peer ratings and review comments with consistent 14px body typography.
 */
export function ReviewsSectionCard({
  reviews,
  emptyDescription,
  showCount = true,
}: ReviewsSectionProps) {
  const colors = useTheme();
  return (
    <Card style={styles.sectionCard}>
      <SectionHeader
        title="Community feedback"
        action={
          showCount && reviews.length > 0
            ? `${reviews.length} ${reviews.length === 1 ? "review" : "reviews"}`
            : undefined
        }
      />
      {reviews.length > 0 ? (
        <View style={styles.reviewsList}>
          {reviews.map((review, index) => {
            const isLast = index === reviews.length - 1;
            const rating = Math.min(
              5,
              Math.max(0, Math.round(review.rating ?? 5)),
            );
            const reviewerName =
              review.reviewer && typeof review.reviewer === "object"
                ? review.reviewer.fullName || "Verified Peer"
                : "Verified Peer";
            const comment = review.comment?.trim();

            return (
              <View
                key={review._id ?? index}
                style={[
                  styles.reviewItem,
                  !isLast && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.border,
                    paddingBottom: Spacing.md,
                  },
                ]}
              >
                <View style={styles.reviewHeader}>
                  <Text
                    style={[styles.reviewerName, { color: colors.onSurface }]}
                    numberOfLines={1}
                  >
                    {reviewerName}
                  </Text>
                  <View style={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Icon
                        key={star}
                        name="star"
                        size={14}
                        color={star <= rating ? colors.rating : colors.outline}
                        filled={star <= rating}
                      />
                    ))}
                  </View>
                </View>
                <Text
                  style={[
                    styles.reviewComment,
                    { color: colors.onSurfaceVariant },
                  ]}
                >
                  {comment || `Rated ${rating} out of 5 stars`}
                </Text>
              </View>
            );
          })}
        </View>
      ) : (
        <EmptyState compact icon="rate_review" description={emptyDescription} />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  sectionCard: {
    marginBottom: Spacing.md,
  },
  portfolioList: {
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  portfolioItem: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    overflow: "hidden",
    width: 164,
  },
  portfolioThumb: {
    height: 104,
    width: "100%",
  },
  portfolioMeta: {
    gap: 2,
    padding: Spacing.sm,
  },
  linkThumb: { alignItems: "center", justifyContent: "center", gap: 4 },
  linkText: { fontSize: 12, fontWeight: "700" },
  portfolioTitle: {
    ...Typography.label,
  },
  portfolioDescription: {
    fontSize: 11,
    lineHeight: 15,
  },
  reviewsList: {
    gap: Spacing.md,
  },
  reviewItem: {
    gap: Spacing.xs,
  },
  reviewHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.sm,
    justifyContent: "space-between",
  },
  reviewerName: {
    ...Typography.bodyStrong,
    flex: 1,
  },
  starsRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 2,
  },
  reviewComment: {
    ...Typography.body,
  },
});
