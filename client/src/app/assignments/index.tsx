/**
 * @file assignments/index.tsx
 * @description Active and historical task assignments list for providers and requesters.
 */

import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { assignmentsService } from "@/api/services/assignments.service";
import { Assignment } from "@/api/types";
import {
  AppShell,
  Avatar,
  Button,
  Card,
  EmptyContentCard,
  EmptyState,
  LoadingState,
  SegmentedTabs,
} from "@/components/ui";
import { Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

const statusLabel: Record<string, string> = {
  awaiting_agreement: "Agreement pending",
  agreed: "Ready to start",
  in_progress: "In progress",
  completion_pending: "Completion review",
  completed: "Completed",
  cancelled: "Cancelled",
};

type AssignmentView = "active" | "history";

const isActiveAssignment = (status: Assignment["status"]) =>
  !["completed", "cancelled"].includes(status);

/**
 * Displays active and completed/cancelled task assignments for the signed-in member.
 */
export default function AssignmentsScreen() {
  const router = useRouter();
  const { isAuthenticated, profile, user } = useAuth();
  const colors = useTheme();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [view, setView] = useState<AssignmentView>("active");

  const load = useCallback(async () => {
    try {
      setError("");
      setAssignments(await assignmentsService.listMine());
    } catch (err: any) {
      setError(err.message || "Unable to load your tasks.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/auth/login");
      return;
    }
    void Promise.resolve().then(() => load());
  }, [isAuthenticated, load, router]);

  const activeAssignments = assignments.filter((assignment) =>
    isActiveAssignment(assignment.status),
  );
  const historyAssignments = assignments.filter(
    (assignment) => !isActiveAssignment(assignment.status),
  );
  const visibleAssignments =
    view === "active" ? activeAssignments : historyAssignments;
  const screenTitle =
    profile?.intent === "requester"
      ? "Task Requests"
      : profile?.intent === "both"
        ? "Work & Requests"
        : "My Work";
  const emptyAction =
    profile?.intent === "requester"
      ? { title: "Post a task", route: "/opportunities/create" }
      : { title: "Browse opportunities", route: "/" };

  const assignmentRole = (assignment: Assignment) => {
    const requesterId =
      typeof assignment.requester === "object"
        ? assignment.requester.id
        : assignment.requester;
    return requesterId === user?.id ? "Requesting help" : "Providing help";
  };
  const counterpart = (assignment: Assignment) => {
    const requesterId =
      typeof assignment.requester === "object"
        ? (assignment.requester.id ?? assignment.requester._id)
        : assignment.requester;
    const ref =
      requesterId === user?.id ? assignment.provider : assignment.requester;
    return typeof ref === "object" ? ref : null;
  };

  return (
    <AppShell
      bottomEdge
      header={{
        title: screenTitle,
        showBack: true,
        onBack: () => router.replace("/"),
      }}
    >
      {loading ? (
        <LoadingState label="Loading tasks…" mode="screen" />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
            />
          }
        >
          {error ? (
            <EmptyState
              icon="error"
              title="Couldn’t load tasks"
              description={error}
              action="Try again"
              onAction={() => {
                setLoading(true);
                load();
              }}
            />
          ) : null}

          {!error && assignments.length > 0 ? (
            <SegmentedTabs
              accessibilityLabel="Task assignment status"
              tabs={[
                { label: `Active (${activeAssignments.length})`, value: "active" },
                {
                  label: `History (${historyAssignments.length})`,
                  value: "history",
                },
              ]}
              value={view}
              onChange={setView}
            />
          ) : null}

          {!error && visibleAssignments.length === 0 ? (
            <EmptyContentCard
              icon="assignment"
              title={view === "active" ? "No active tasks" : "No task history"}
              description={
                view === "active"
                  ? "Tasks appear here when an application is selected."
                  : "Completed and cancelled tasks appear here."
              }
              action={view === "active" ? emptyAction.title : undefined}
              onAction={() => router.replace(emptyAction.route as any)}
            />
          ) : null}

          {!error &&
            visibleAssignments.map((assignment) => {
              const opportunity =
                typeof assignment.opportunity === "object"
                  ? assignment.opportunity
                  : null;
              const member = counterpart(assignment);
              return (
                <Card key={assignment._id} style={styles.card}>
                  <View style={styles.cardHeader}>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="Open member profile"
                      onPress={() => {
                        const memberId =
                          typeof member === "object"
                            ? member?._id || member?.id
                            : undefined;
                        if (memberId) router.push(("/users/" + memberId) as any);
                      }}
                    >
                      <Avatar
                        name={member?.fullName || "Member"}
                        uri={member?.avatarUrl}
                        size={40}
                      />
                    </TouchableOpacity>
                    <View style={styles.cardCopy}>
                      <Text style={[styles.title, { color: colors.onSurface }]}>
                        {opportunity?.title || "Campus task"}
                      </Text>
                      <Text
                        style={[
                          styles.role,
                          { color: colors.onSurfaceVariant },
                        ]}
                      >
                        {assignmentRole(assignment)} ·{" "}
                        {member?.fullName || "Member"}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={[
                      styles.status,
                      {
                        color:
                          assignment.status === "cancelled"
                            ? colors.error
                            : colors.secondary,
                      },
                    ]}
                  >
                    {statusLabel[assignment.status] || assignment.status}
                  </Text>
                  <Text
                    style={[styles.role, { color: colors.onSurfaceVariant }]}
                  >
                    {new Date(assignment.updatedAt).toLocaleString()}
                  </Text>
                  {assignment.status === "cancelled" &&
                  assignment.cancellationReason ? (
                    <Text
                      style={[styles.role, { color: colors.onSurfaceVariant }]}
                    >
                      Reason: {assignment.cancellationReason}
                    </Text>
                  ) : null}
                  <Button
                    title="Open task"
                    rightIcon="arrow_forward"
                    onPress={() =>
                      router.push(`/assignments/${assignment._id}` as any)
                    }
                  />
                </Card>
              );
            })}
        </ScrollView>
      )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.md,
    padding: Spacing.gutter,
  },
  card: { gap: Spacing.sm },
  cardHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.sm,
  },
  cardCopy: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, fontWeight: "700" },
  status: { fontSize: 13, fontWeight: "600" },
  role: { fontSize: 12 },
});
