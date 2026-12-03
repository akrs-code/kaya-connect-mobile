/**
 * @file reports/create.tsx
 * @description Screen 7.3 — Content & User Reporting Sheet.
 *
 * Why: Empowers campus users to report safety concerns, payment fraud, harassment,
 * or Honor Code violations confidentially. Backed by POST /reports.
 */

import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { reportsService } from "@/api/services/reports.service";
import { ReportCategory, ReportTargetType } from "@/api/types";
import {
  AppShell,
  Button,
  Card,
  InlineBanner,
  Input,
  SegmentedTabs,
  SelectionRow,
  Textarea,
} from "@/components/ui";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

interface CategoryOption {
  key: ReportCategory;
  title: string;
  subtitle: string;
}

const CATEGORIES: CategoryOption[] = [
  {
    key: "fraud",
    title: "Misleading Task or Payment Fraud",
    subtitle:
      "Task scope differed drastically from agreement or payment was falsely claimed.",
  },
  {
    key: "harassment",
    title: "Harassing or Offensive Content",
    subtitle:
      "Vulgar language, discriminatory remarks, intimidation, or inappropriate contact.",
  },
  {
    key: "inappropriate",
    title: "Unsafe Conditions or Code Violation",
    subtitle:
      "Hazardous off-campus tasks, unauthorized dorm access, or housing violations.",
  },
  {
    key: "spam",
    title: "Spam, Duplicate, or Commercial Solicitation",
    subtitle:
      "Repeated listings, multi-level recruitment, or off-platform advertisements.",
  },
  {
    key: "other",
    title: "Other Campus Policy Infraction",
    subtitle:
      "Non-compliant behavior covered under MSU Student Handbook guidelines.",
  },
];

/**
 * Confidential incident reporting form for opportunity listings or user accounts.
 */
export default function CreateReportScreen() {
  const params = useLocalSearchParams<{
    targetType?: string;
    targetId?: string;
    targetTitle?: string;
    category?: string;
  }>();

  const colors = useTheme();
  const router = useRouter();

  const [targetType, setTargetType] = useState<ReportTargetType>(
    params.targetType === "user" ? "user" : "opportunity",
  );
  const [targetId, setTargetId] = useState<string>(params.targetId ?? "");
  const [category, setCategory] = useState<ReportCategory>(
    (params.category as ReportCategory) || "fraud",
  );
  const [description, setDescription] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const isTargetLocked = Boolean(params.targetId && params.targetType);

  const handleSubmit = async () => {
    if (submitting || submitted) return;
    setErrorMessage("");
    const cleanId = targetId.trim();
    const cleanDesc = description.trim();

    if (!cleanId) {
      setErrorMessage("Please provide a valid Target ID (User or Opportunity ID).");
      return;
    }
    if (cleanDesc.length < 5) {
      setErrorMessage(
        "Please provide at least 5 characters explaining the incident.",
      );
      return;
    }
    if (cleanDesc.length > 500) {
      setErrorMessage("Description cannot exceed 500 characters.");
      return;
    }

    try {
      setSubmitting(true);
      await reportsService.create({
        targetType,
        targetId: cleanId,
        category,
        description: cleanDesc,
      });
      setSubmitted(true);
    } catch (err: any) {
      setErrorMessage(err?.message ?? "Could not submit report.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      keyboardAvoiding
      bottomEdge
      header={{
        title: "Report Incident",
        showBack: true,
        onBack: () =>
          router.canGoBack() ? router.back() : router.replace("/"),
      }}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Card style={styles.card}>
          <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
            Incident Target
          </Text>

          <SegmentedTabs
            accessibilityLabel="Report target type"
            tabs={[
              { label: "Opportunity Listing", value: "opportunity" },
              { label: "User Account", value: "user" },
            ]}
            value={targetType}
            onChange={(value) => {
              if (!isTargetLocked) setTargetType(value);
            }}
          />

          <Input
            label={`${targetType === "opportunity" ? "Listing" : "User"} ID`}
            placeholder="Paste the ID"
            value={targetId}
            onChangeText={setTargetId}
            autoCapitalize="none"
            editable={!isTargetLocked}
          />
          {params.targetTitle ? (
            <Text style={[styles.targetContext, { color: colors.outline }]}>
              Target context: {params.targetTitle}
            </Text>
          ) : null}
          {isTargetLocked ? (
            <Text
              style={[styles.targetContext, { color: colors.onSurfaceVariant }]}
            >
              This report is linked to the selected target.
            </Text>
          ) : null}
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
            Select Infraction Category
          </Text>

          <View style={styles.categoryList}>
            {CATEGORIES.map((cat) => (
              <SelectionRow
                key={cat.key}
                mode="radio"
                tone="danger"
                title={cat.title}
                description={cat.subtitle}
                selected={category === cat.key}
                onPress={() => setCategory(cat.key)}
              />
            ))}
          </View>
        </Card>

        <Card style={styles.card}>
          <Textarea
            label="Details *"
            placeholder="Describe what happened"
            value={description}
            onChangeText={setDescription}
            maxLength={500}
            rows={4}
          />
        </Card>

        {errorMessage ? (
          <InlineBanner tone="error" message={errorMessage} />
        ) : null}

        {submitted ? (
          <>
            <InlineBanner
              tone="success"
              title="Report filed confidentially"
              message="Thank you for alerting campus moderators. Our safety team reviews all incident reports."
            />
            <Button
              title="Done"
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/")
              }
            />
          </>
        ) : (
          <View style={styles.actionRow}>
            <Button
              title="Submit report"
              variant="danger"
              loading={submitting}
              onPress={handleSubmit}
              disabled={submitting}
            />
            <Button
              title="Cancel"
              variant="outline"
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/")
              }
              disabled={submitting}
            />
          </View>
        )}
      </ScrollView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  scroll: { gap: Spacing.md, padding: Spacing.gutter, paddingBottom: Spacing.xl },
  card: {
    gap: Spacing.sm,
  },
  sectionTitle: { fontSize: 15, fontWeight: "700" },
  targetContext: { fontSize: 12, fontStyle: "italic" },
  categoryList: { gap: Spacing.xs },
  actionRow: { gap: Spacing.sm, paddingBottom: Spacing.lg },
});
