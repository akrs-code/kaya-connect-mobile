/**
 * @file notifications/index.tsx
 * @description Screen 5.1 — In-App Notifications & Activity Center.
 *
 * Why: Surfaces the user's recent 50 notifications (GET /notifications) with
 * a "Mark all read" action that batches PATCH /notifications/:id/read per unread item.
 * No backend mark-all-read endpoint exists, so we iterate client-side.
 */

import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { notificationsService } from "@/api/services/notifications.service";
import { Notification } from "@/api/types";
import {
  AppShell,
  EmptyContentCard,
  EmptyState,
  Icon,
  LoadingState,
} from "@/components/ui";
import {
  BorderRadius,
  Spacing,
  ThemeColors,
  TouchTarget,
} from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

function typeLabel(type: string): string {
  const map: Record<string, string> = {
    "application.new": "New Application",
    "payment.declared": "Payment Declared",
    "payment.confirmed": "Payment Confirmed",
    "review.new": "New Review",
    "message.new": "New Message",
  };
  return map[type] ?? type;
}

function typeIcon(type: string): string {
  if (type.startsWith("payment")) return "payments";
  if (type.startsWith("review")) return "star";
  if (type.startsWith("message")) return "chat";
  if (type.startsWith("application")) return "assignment";
  return "notifications";
}

interface RowProps {
  item: Notification;
  colors: ThemeColors;
  onPress?: (n: Notification) => void;
}

function NotificationRow({ item, colors, onPress }: RowProps) {
  const unread = !item.read;
  const content = (
    <>
      <View
        style={[styles.iconWrap, { backgroundColor: colors.surfaceSecondary }]}
      >
        <Icon name={typeIcon(item.type)} size={20} color={colors.primary} />
      </View>
      <View style={styles.rowContent}>
        <View style={styles.rowHeader}>
          <Text style={[styles.rowLabel, { color: colors.onSurface }]}>
            {typeLabel(item.type)}
          </Text>
          {unread ? (
            <View style={[styles.dot, { backgroundColor: colors.primary }]} />
          ) : null}
        </View>
        <Text
          style={[styles.rowMessage, { color: colors.onSurfaceVariant }]}
          numberOfLines={2}
        >
          {item.message}
        </Text>
        <Text style={[styles.rowTime, { color: colors.outline }]}>
          {new Date(item.createdAt).toLocaleString()}
        </Text>
      </View>
    </>
  );
  const style = [
    styles.row,
    {
      backgroundColor: unread ? colors.paidBg : colors.surface,
      borderColor: colors.border,
    },
  ];

  if (!onPress) return <View style={style}>{content}</View>;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      style={style}
      onPress={() => onPress(item)}
      activeOpacity={0.7}
    >
      {content}
    </TouchableOpacity>
  );
}

function notificationRoute(notification: Notification): string | null {
  if (!notification.refId) return null;
  switch (notification.refType) {
    case "conversation":
      return `/messages/${notification.refId}`;
    case "assignment":
      return `/assignments/${notification.refId}`;
    case "opportunity":
      return `/opportunities/${notification.refId}`;
    case "application":
      return "/applications";
    default:
      return null;
  }
}

/**
 * In-app notifications and activity feed with unread state and deep-linking.
 */
export default function NotificationsScreen() {
  const colors = useTheme();
  const router = useRouter();
  const { user } = useAuth();

  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await notificationsService.list();
      setItems(data);
    } catch (e: any) {
      setError(e?.message ?? "Failed to load notifications");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const handleMarkAllRead = useCallback(async () => {
    if (markingAll) return;
    setMarkingAll(true);
    const unread = items.filter((n) => !n.read);
    for (const n of unread) {
      try {
        await notificationsService.markRead(n._id);
      } catch {
        // fire-and-forget: skip failed individual mark
      }
    }
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    setMarkingAll(false);
  }, [items, markingAll]);

  const handlePress = useCallback(
    async (n: Notification) => {
      if (!n.read) {
        try {
          await notificationsService.markRead(n._id);
          setItems((prev) =>
            prev.map((x) => (x._id === n._id ? { ...x, read: true } : x)),
          );
        } catch {
          // non-blocking
        }
      }
      const route =
        user?.role === "admin"
          ? n.refType === "report" && n.refId
            ? `/admin/reports/${n.refId}`
            : null
          : notificationRoute(n);
      if (route) router.push(route as any);
    },
    [router, user?.role],
  );

  const unreadCount = items.filter((n) => !n.read).length;

  return (
    <AppShell
      bottomEdge
      header={{
        title: "Notifications",
        showBack: true,
        showNotifications: false,
        onBack: () =>
          router.canGoBack()
            ? router.back()
            : router.replace(user?.role === "admin" ? "/admin" : "/"),
        rightAction:
          unreadCount > 0 ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Mark all notifications as read"
              onPress={handleMarkAllRead}
              disabled={markingAll}
              style={styles.markAllBtn}
            >
              <Text
                style={[
                  styles.markAll,
                  { color: markingAll ? colors.outline : colors.primary },
                ]}
              >
                Mark all read
              </Text>
            </TouchableOpacity>
          ) : null,
      }}
    >
      {loading ? (
        <LoadingState label="Loading notifications…" mode="screen" />
      ) : error ? (
        <View style={styles.stateWrap}>
          <EmptyState
            icon="error"
            title="Unable to load notifications"
            description={error}
            action="Retry"
            onAction={load}
          />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.stateWrap}>
          <EmptyContentCard
            icon="notifications"
            title="No notifications yet"
            description="Updates about messages, applications and tasks will appear here."
          />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(n) => n._id}
          renderItem={({ item }) => (
            <NotificationRow
              item={item}
              colors={colors}
              onPress={handlePress}
            />
          )}
          ListHeaderComponent={
            <View
              style={[
                styles.summary,
                {
                  backgroundColor: colors.surfaceSecondary,
                  borderColor: colors.border,
                },
              ]}
            >
              <Icon name="notifications" size={18} color={colors.primary} />
              <Text style={[styles.summaryText, { color: colors.onSurface }]}>
                {unreadCount
                  ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`
                  : "You are all caught up"}
              </Text>
            </View>
          }
          contentContainerStyle={styles.list}
        />
      )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  stateWrap: {
    padding: Spacing.gutter,
  },
  list: { padding: Spacing.gutter },
  summary: {
    alignItems: "center",
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: Spacing.sm,
    marginBottom: Spacing.md,
    padding: Spacing.md,
  },
  summaryText: { fontSize: 13, fontWeight: "600" },
  row: {
    alignItems: "flex-start",
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    flexDirection: "row",
    gap: Spacing.md,
    marginBottom: Spacing.sm,
    padding: Spacing.lg,
  },
  iconWrap: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  rowContent: { flex: 1, gap: 2, minWidth: 0 },
  rowHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  rowLabel: { fontSize: 14, fontWeight: "600" },
  dot: { borderRadius: 4, height: 8, width: 8 },
  rowMessage: { fontSize: 13, lineHeight: 19 },
  rowTime: { fontSize: 11, marginTop: 2 },
  markAllBtn: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
    minWidth: TouchTarget.minSize,
    paddingHorizontal: Spacing.xs,
  },
  markAll: { fontSize: 13, fontWeight: "600" },
});
