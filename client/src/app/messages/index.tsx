/**
 * @file messages/index.tsx
 * @description Screen 5.2 — Active Conversations List.
 *
 * Why: Displays all conversations the authenticated user participates in
 * (GET /conversations), sorted newest-message-first by the backend.
 * Each row shows the other participant's name and conversation timestamps.
 * Tapping a row navigates to the message thread screen (5.3).
 */

import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { subscribeConversationEvents } from "@/api/services/conversation-events";
import { conversationsService } from "@/api/services/conversations.service";
import { Conversation } from "@/api/types";
import {
  AppShell,
  Avatar,
  EmptyContentCard,
  EmptyState,
  LoadingState,
  SearchBar,
} from "@/components/ui";
import {
  BorderRadius,
  Spacing,
  ThemeColors,
  TouchTarget,
} from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

function otherParticipant(conv: Conversation, myId: string) {
  return conv.participants.find((p) => p._id !== myId) ?? conv.participants[0];
}

function timeLabel(conv: Conversation): string {
  const raw = conv.lastMessageAt ?? conv.updatedAt;
  if (!raw) return "";
  const date = new Date(raw);
  const now = new Date();
  const sameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();
  return sameDay
    ? date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString();
}

interface RowProps {
  conv: Conversation;
  myId: string;
  colors: ThemeColors;
  onPress: (conv: Conversation) => void;
  onProfile: (userId: string) => void;
}

function ConversationRow({ conv, myId, colors, onPress, onProfile }: RowProps) {
  const other = otherParticipant(conv, myId);
  const hasUnread = (conv.unreadCount ?? 0) > 0;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`Open conversation with ${other?.fullName ?? "Unknown"}`}
      style={[
        styles.row,
        { borderColor: colors.border, backgroundColor: colors.surface },
      ]}
      onPress={() => onPress(conv)}
      activeOpacity={0.7}
    >
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Open profile"
        onPress={(event) => {
          event.stopPropagation();
          if (other?._id) onProfile(other._id);
        }}
      >
        <Avatar name={other?.fullName} uri={other?.avatarUrl} />
      </TouchableOpacity>

      <View style={styles.rowContent}>
        <Text
          style={[
            styles.name,
            { color: colors.onSurface },
            hasUnread && styles.unreadText,
          ]}
          numberOfLines={1}
        >
          {other?.fullName ?? "Unknown"}
        </Text>
        {conv.lastMessageText ? (
          <Text
            style={[
              styles.preview,
              { color: hasUnread ? colors.onSurface : colors.onSurfaceVariant },
              hasUnread && styles.unreadText,
            ]}
            numberOfLines={1}
          >
            {conv.lastMessageText}
          </Text>
        ) : null}
      </View>

      <View style={styles.rowMeta}>
        <Text
          style={[
            styles.time,
            { color: hasUnread ? colors.onSurface : colors.outline },
            hasUnread && styles.unreadTime,
          ]}
        >
          {timeLabel(conv)}
        </Text>
        {hasUnread ? (
          <View
            style={[styles.unreadDot, { backgroundColor: colors.primary }]}
          />
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

/**
 * Active conversations inbox with real-time search and unread indicators.
 */
export default function MessagesScreen() {
  const colors = useTheme();
  const router = useRouter();
  const { user } = useAuth();

  const [items, setItems] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await conversationsService.list();
      setItems(data);
    } catch (e: any) {
      setError(e?.message ?? "Failed to load conversations");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  useEffect(() => {
    return subscribeConversationEvents(() => {
      conversationsService
        .list()
        .then(setItems)
        .catch(() => undefined);
    });
  }, []);

  const visibleItems = items.filter((conv) => {
    const text = `${conv.participants.map((participant) => participant.fullName).join(" ")} ${conv.lastMessageText ?? ""}`;
    return text.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
  });

  const handlePress = useCallback(
    (conv: Conversation) => {
      router.push(`/messages/${conv._id}` as any);
    },
    [router],
  );

  return (
    <AppShell
      header={{ title: "Messages", showBack: true }}
      activeTab="messages"
    >
      <SearchBar
        accessibilityLabel="Search messages"
        clearAccessibilityLabel="Clear message search"
        containerStyle={styles.searchBox}
        placeholder="Search conversations"
        value={query}
        onChangeText={setQuery}
      />

      {loading ? (
        <LoadingState label="Loading conversations…" mode="screen" />
      ) : error ? (
        <View style={styles.stateWrap}>
          <EmptyState
            icon="error"
            title="Unable to load messages"
            description={error}
            action="Retry"
            onAction={load}
          />
        </View>
      ) : visibleItems.length === 0 ? (
        <View style={styles.stateWrap}>
          <EmptyContentCard
            icon="chat"
            title={query ? "No matching conversations" : "No conversations yet"}
            description={
              query
                ? "Try a different name or message."
                : "Visit a member profile to start a conversation."
            }
          />
        </View>
      ) : (
        <FlatList
          data={visibleItems}
          keyExtractor={(c) => c._id}
          renderItem={({ item }) => (
            <ConversationRow
              conv={item}
              myId={user?.id ?? ""}
              colors={colors}
              onPress={handlePress}
              onProfile={(userId) => router.push(`/users/${userId}` as any)}
            />
          )}
          contentContainerStyle={styles.list}
        />
      )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  searchBox: { marginHorizontal: Spacing.gutter, marginTop: Spacing.md },
  stateWrap: {
    padding: Spacing.gutter,
  },
  list: { padding: Spacing.gutter, paddingBottom: Spacing.xl },
  row: {
    alignItems: "center",
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    flexDirection: "row",
    gap: Spacing.md,
    marginBottom: Spacing.sm,
    minHeight: TouchTarget.comfortable + 16,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  rowContent: {
    flex: 1,
    gap: 3,
    justifyContent: "center",
    minWidth: 0,
  },
  name: {
    fontSize: 15,
    fontWeight: "500",
  },
  preview: {
    fontSize: 13,
    fontWeight: "400",
  },
  unreadText: {
    fontWeight: "700",
  },
  rowMeta: {
    alignItems: "flex-end",
    gap: 6,
    justifyContent: "center",
  },
  time: {
    fontSize: 12,
  },
  unreadTime: {
    fontWeight: "600",
  },
  unreadDot: {
    borderRadius: BorderRadius.full,
    height: 10,
    width: 10,
  },
});
