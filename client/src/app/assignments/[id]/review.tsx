/**
 * @file assignments/[id]/review.tsx
 * @description Post-task feedback. A member can submit one review for the other participant
 * after an assignment is complete.
 */

import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { assignmentsService } from "@/api/services/assignments.service";
import { reviewsService } from "@/api/services/reviews.service";
import { Assignment, Review } from "@/api/types";
import {
  AppShell,
  Avatar,
  Button,
  Card,
  EmptyState,
  Icon,
  InlineBanner,
  LoadingState,
  Textarea,
} from "@/components/ui";
import { BorderRadius, Spacing, TouchTarget } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

const ratingCopy: Record<number, string> = {
  1: "Poor",
  2: "Needs improvement",
  3: "Okay",
  4: "Good",
  5: "Excellent",
};

/**
 * Allows a participant to submit or view their post-task star rating and feedback.
 */
export default function ReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const colors = useTheme();
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [submittedReview, setSubmittedReview] = useState<Review | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const returnToAssignments = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/assignments");
  }, [router]);

  const loadData = useCallback(async () => {
    if (!id) {
      setError("This review is missing its task details.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const [task, existingReview] = await Promise.all([
        assignmentsService.getOne(id),
        reviewsService.mineForAssignment(id),
      ]);
      setAssignment(task);
      setSubmittedReview(existingReview);
      if (existingReview) {
        setRating(existingReview.rating);
        setComment(existingReview.comment ?? "");
      }
    } catch (loadError: any) {
      setError(
        loadError?.message ?? "We could not load this review. Try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void Promise.resolve().then(() => loadData());
  }, [loadData]);

  const isRequester = assignment
    ? (typeof assignment.requester === "object"
        ? ((assignment.requester as any)?._id ??
          (assignment.requester as any)?.id)
        : assignment.requester) === user?.id
    : false;
  const counterpart = isRequester
    ? assignment?.provider
    : assignment?.requester;
  const counterpartName =
    typeof counterpart === "object" && counterpart?.fullName
      ? counterpart.fullName
      : isRequester
        ? "Provider"
        : "Requester";
  const taskTitle =
    typeof assignment?.opportunity === "object" && assignment.opportunity
      ? (assignment.opportunity.title ?? "Task assignment")
      : "Task assignment";

  const handleSubmit = async () => {
    if (!id || submitting) return;
    setSubmitError("");
    if (!comment.trim()) {
      setSubmitError("Please include a short comment with your star rating.");
      return;
    }
    try {
      setSubmitting(true);
      const createdReview = await reviewsService.create(id, {
        rating,
        comment: comment.trim(),
      });
      setSubmittedReview(createdReview);
    } catch (submitErr: any) {
      setSubmitError(
        submitErr?.message ?? "Could not submit review. Try again in a moment.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      keyboardAvoiding
      bottomEdge
      header={{
        title: "Rate your experience",
        showBack: true,
        onBack: returnToAssignments,
      }}
    >
      {loading ? (
        <LoadingState label="Loading review details…" />
      ) : error || !assignment ? (
        <View style={styles.stateWrap}>
          <EmptyState
            icon="error"
            title="Unable to load review"
            description={error ?? "Task not found."}
            action="Try again"
            onAction={loadData}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Card style={styles.taskCard}>
            <Text
              style={[styles.taskTitle, { color: colors.onSurface }]}
              numberOfLines={2}
            >
              {taskTitle}
            </Text>
            <View
              style={[
                styles.counterpart,
                { backgroundColor: colors.surfaceSecondary },
              ]}
            >
              <Avatar name={counterpartName} size={40} />
              <View style={styles.counterpartCopy}>
                <Text
                  style={[styles.counterpartName, { color: colors.onSurface }]}
                  numberOfLines={1}
                >
                  {counterpartName}
                </Text>
                <Text
                  style={[
                    styles.counterpartMeta,
                    { color: colors.onSurfaceVariant },
                  ]}
                >
                  Share feedback about your task counterpart
                </Text>
              </View>
            </View>
          </Card>

          {submittedReview ? (
            <Card style={styles.submittedCard}>
              <View style={styles.submittedHeader}>
                <View
                  style={[
                    styles.statusIcon,
                    { backgroundColor: colors.secondary },
                  ]}
                >
                  <Icon name="check" size={18} color={colors.onSecondary} />
                </View>
                <View style={styles.submittedCopy}>
                  <Text
                    style={[styles.sectionTitle, { color: colors.onSurface }]}
                  >
                    Review submitted
                  </Text>
                  <Text
                    style={[
                      styles.supportingText,
                      { color: colors.onSurfaceVariant },
                    ]}
                  >
                    Your feedback is saved and cannot be edited.
                  </Text>
                </View>
              </View>
              <View style={styles.savedRating}>
                <Text
                  style={[
                    styles.savedRatingLabel,
                    { color: colors.onSurfaceVariant },
                  ]}
                >
                  Your rating
                </Text>
                <Text style={[styles.savedStars, { color: colors.rating }]}>
                  {"★".repeat(submittedReview.rating)}
                  {"☆".repeat(5 - submittedReview.rating)}
                </Text>
              </View>
              <View
                style={[
                  styles.savedComment,
                  {
                    backgroundColor: colors.surfaceSecondary,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.savedCommentText,
                    { color: colors.onSurfaceVariant },
                  ]}
                >
                  {submittedReview.comment}
                </Text>
              </View>
              <Button
                title="Back to task"
                variant="outline"
                onPress={returnToAssignments}
              />
            </Card>
          ) : (
            <>
              <Card style={styles.formCard}>
                <Text
                  style={[styles.sectionTitle, { color: colors.onSurface }]}
                >
                  How was your experience?
                </Text>
                <View
                  style={styles.ratingRow}
                  accessibilityRole="radiogroup"
                  accessibilityLabel="Rating"
                >
                  {[1, 2, 3, 4, 5].map((star) => {
                    const selected = star <= rating;
                    return (
                      <TouchableOpacity
                        key={star}
                        accessibilityRole="radio"
                        accessibilityLabel={`${star} star${star === 1 ? "" : "s"}`}
                        accessibilityState={{ checked: star === rating }}
                        activeOpacity={0.72}
                        onPress={() => setRating(star)}
                        style={styles.starButton}
                      >
                        <Text
                          style={[
                            styles.star,
                            {
                              color: selected
                                ? colors.rating
                                : colors.outlineVariant,
                            },
                          ]}
                        >
                          ★
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text
                  style={[
                    styles.ratingCopy,
                    { color: colors.onSurfaceVariant },
                  ]}
                >
                  {ratingCopy[rating]}
                </Text>
              </Card>

              <View style={styles.commentSection}>
                <Textarea
                  label="Comment"
                  subLabel="Required"
                  helperText="Share useful, respectful feedback."
                  maxLength={500}
                  onChangeText={(value) => {
                    setSubmitError("");
                    setComment(value.slice(0, 500));
                  }}
                  placeholder="What went well? What could be improved?"
                  rows={4}
                  value={comment}
                />
              </View>

              {submitError ? (
                <InlineBanner tone="error" message={submitError} />
              ) : null}

              <View style={styles.actions}>
                <Button
                  title="Submit review"
                  loading={submitting}
                  onPress={handleSubmit}
                />
                <Button
                  title="Skip for now"
                  variant="ghost"
                  onPress={returnToAssignments}
                  disabled={submitting}
                />
              </View>
            </>
          )}
        </ScrollView>
      )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  stateWrap: {
    padding: Spacing.gutter,
  },
  content: {
    gap: Spacing.lg,
    padding: Spacing.gutter,
    paddingBottom: Spacing.xl,
  },
  taskCard: { gap: Spacing.md },
  taskTitle: { fontSize: 17, fontWeight: "700", lineHeight: 24 },
  counterpart: {
    alignItems: "center",
    borderRadius: BorderRadius.sm,
    flexDirection: "row",
    gap: Spacing.sm,
    padding: Spacing.sm,
  },
  counterpartCopy: { flex: 1, gap: 2, minWidth: 0 },
  counterpartName: { fontSize: 14, fontWeight: "700" },
  counterpartMeta: { fontSize: 13, lineHeight: 18 },
  formCard: {
    alignItems: "center",
    gap: Spacing.sm,
    paddingVertical: Spacing.xl,
  },
  sectionTitle: { fontSize: 17, fontWeight: "700", lineHeight: 24 },
  ratingRow: { flexDirection: "row", gap: Spacing.xs },
  starButton: {
    alignItems: "center",
    height: TouchTarget.minSize,
    justifyContent: "center",
    width: TouchTarget.minSize,
  },
  star: { fontSize: 29, lineHeight: 34 },
  ratingCopy: { fontSize: 14, fontWeight: "600", minHeight: 20 },
  commentSection: { paddingHorizontal: Spacing.xs },
  actions: { gap: Spacing.sm, paddingBottom: Spacing.lg },
  submittedCard: { gap: Spacing.lg },
  submittedHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.sm,
  },
  statusIcon: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  submittedCopy: { flex: 1, gap: 2 },
  supportingText: { fontSize: 13, lineHeight: 19 },
  savedRating: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  savedRatingLabel: { fontSize: 14, fontWeight: "600" },
  savedStars: { fontSize: 20, letterSpacing: 1 },
  savedComment: {
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    padding: Spacing.md,
  },
  savedCommentText: { fontSize: 14, lineHeight: 21 },
});
