/**
 * @file admin/assignments/[id].tsx
 * @description Read-only administrator assignment inspection screen.
 */

import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { adminService } from "@/api/services/admin.service";
import type { AdminAssignmentDetail } from "@/api/types";
import {
  AdminDetailFacts,
  AdminDetailHero,
  AdminDetailSection,
  AppShell,
  EmptyState,
  LoadingState,
} from "@/components/ui";
import { Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
});

/**
 * Displays assignment agreement and payment status details for administrators.
 */
export default function AdminAssignmentDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const colors = useTheme();
  const [assignment, setAssignment] = useState<AdminAssignmentDetail | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    if (!id || user?.role !== "admin") {
      setLoading(false);
      return;
    }
    try {
      setError(false);
      setAssignment(await adminService.assignmentDetail(id));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [id, user?.role]);

  useFocusEffect(
    useCallback(() => {
      void Promise.resolve().then(load);
    }, [load]),
  );

  return (
    <AppShell
      bottomEdge
      header={{
        title: "Assignment details",
        showBack: true,
        onBack: () =>
          router.canGoBack() ? router.back() : router.replace("/admin"),
      }}
    >
      <ScrollView contentContainerStyle={styles.content}>
        {user?.role !== "admin" ? (
          <EmptyState
            icon="shield"
            title="Administrator access only"
            description="Sign in with an administrator account to inspect assignment details."
          />
        ) : null}
        {user?.role === "admin" && loading ? (
          <LoadingState label="Loading assignment…" />
        ) : null}
        {error ? (
          <EmptyState
            icon="error"
            title="Unable to load assignment"
            description="This assignment may no longer be available."
            action="Try again"
            onAction={load}
          />
        ) : null}
        {assignment ? (
          <>
            <AdminDetailHero
              title={assignment.opportunityTitle}
              meta="Assignment record"
              primaryPill={assignment.status.replaceAll("_", " ")}
              primaryTone="success"
            />
            <AdminDetailFacts
              facts={[
                {
                  icon: "person",
                  label: "Requester",
                  value: assignment.requesterName,
                },
                {
                  icon: "person",
                  label: "Provider",
                  value: assignment.providerName,
                },
                {
                  icon: "payments",
                  label: "Payment",
                  value: assignment.payment
                    ? peso.format(assignment.payment.amount)
                    : "No payment record",
                  accent: assignment.payment ? colors.primary : undefined,
                },
              ]}
            />
            <AdminDetailSection title="Payment status">
              <Text style={[styles.text, { color: colors.onSurfaceVariant }]}>
                {assignment.payment
                  ? assignment.payment.status === "mutually_acknowledged"
                    ? "Mutually acknowledged by both participants."
                    : "Awaiting provider confirmation."
                  : "No payment record is linked to this assignment."}
              </Text>
            </AdminDetailSection>
            {assignment.agreedDetails?.description ? (
              <AdminDetailSection title="Agreed details">
                <Text style={[styles.text, { color: colors.onSurface }]}>
                  {assignment.agreedDetails.description}
                </Text>
              </AdminDetailSection>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.md,
    padding: Spacing.gutter,
  },
  text: { fontSize: 14, lineHeight: 21 },
});
