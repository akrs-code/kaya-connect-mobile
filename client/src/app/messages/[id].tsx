/**
 * @file messages/[id].tsx
 * @description Screen 5.3 — Private Chat & Message Thread.
 *
 * Why: Renders a paginated message thread for a conversation (GET /conversations/:id/messages)
 * and allows the user to send text messages (POST /conversations/:id/messages).
 * Cursor-based pagination via `before` message _id is used for infinite scroll upward.
 */

import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { subscribeConversationEvents } from "@/api/services/conversation-events";
import { conversationsService } from "@/api/services/conversations.service";
import { Message } from "@/api/types";
import {
  AppShell,
  EmptyState,
  Icon,
  InlineBanner,
  LoadingState,
} from "@/components/ui";
import {
  BorderRadius,
  Spacing,
  ThemeColors,
  TouchTarget,
  Typography,
} from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";
import { openPhotoPermissionSettings } from "@/utils/photo-permission";
import {
  normalizePhotoForUpload,
  pickPortfolioImage,
  SelectedPortfolioImage,
} from "@/utils/portfolio-image";

const MESSAGE_PAGE_SIZE = 30;
const GROUP_TIME_GAP_MS = 15 * 60 * 1000;

function formatDividerTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const sameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const time = date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
  if (sameDay) return time;

  const day = date.toLocaleDateString([], { weekday: "short" }).toUpperCase();
  return `${day} AT ${time}`;
}

function MessageBubble({
  msg,
  isMe,
  colors,
  showDivider,
  isLatestMine,
  onImagePress,
}: {
  msg: Message;
  isMe: boolean;
  colors: ThemeColors;
  showDivider: boolean;
  isLatestMine: boolean;
  onImagePress: (url: string) => void;
}) {
  const [showTime, setShowTime] = useState(false);
  const hasText = Boolean(msg.text?.trim());
  const hasMedia = Boolean(msg.media?.length);

  return (
    <View style={styles.messageGroup}>
      {showDivider ? (
        <Text style={[styles.dividerTime, { color: colors.outline }]}>
          {formatDividerTime(msg.createdAt)}
        </Text>
      ) : null}

      <Pressable
        onPress={() => setShowTime((prev) => !prev)}
        style={[
          styles.bubbleWrap,
          isMe ? styles.bubbleRight : styles.bubbleLeft,
        ]}
      >
        {hasText ? (
          <View
            style={[
              styles.bubble,
              {
                backgroundColor: isMe
                  ? colors.primary
                  : colors.surfaceSecondary,
              },
            ]}
          >
            <Text
              style={[
                styles.bubbleText,
                { color: isMe ? colors.onPrimary : colors.onSurface },
              ]}
            >
              {msg.text}
            </Text>
            {hasMedia
              ? msg.media?.map((m, i) => (
                  <TouchableOpacity
                    key={i}
                    accessibilityRole="button"
                    accessibilityLabel="Open shared image"
                    onPress={() => onImagePress(m.url)}
                  >
                    <Image
                      source={{ uri: m.url }}
                      accessibilityLabel="Shared image"
                      resizeMode="cover"
                      style={[styles.messageImage, styles.imageWithText]}
                    />
                  </TouchableOpacity>
                ))
              : null}
          </View>
        ) : hasMedia ? (
          <View style={styles.mediaOnlyWrap}>
            {msg.media?.map((m, i) => (
              <TouchableOpacity
                key={i}
                accessibilityRole="button"
                accessibilityLabel="Open shared image"
                onPress={() => onImagePress(m.url)}
              >
                <Image
                  source={{ uri: m.url }}
                  accessibilityLabel="Shared image"
                  resizeMode="cover"
                  style={styles.messageImage}
                />
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

        {showTime ? (
          <Text
            style={[
              styles.externalMeta,
              {
                color: colors.outline,
                alignSelf: isMe ? "flex-end" : "flex-start",
              },
            ]}
          >
            {new Date(msg.createdAt).toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            })}
          </Text>
        ) : isLatestMine ? (
          <Text
            style={[
              styles.externalMeta,
              { color: colors.outline, alignSelf: "flex-end" },
            ]}
          >
            Sent
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
}

/**
 * Paginated direct messaging thread supporting text and photo attachments.
 */
export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useTheme();
  const { user } = useAuth();
  const router = useRouter();

  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [image, setImage] = useState<SelectedPortfolioImage | null>(null);
  const [sending, setSending] = useState(false);
  const [selectedMediaUrl, setSelectedMediaUrl] = useState<string | null>(null);
  const oldestId = useRef<string | undefined>(undefined);
  const listRef = useRef<FlatList<Message>>(null);

  const load = useCallback(
    async (before?: string) => {
      if (!id) return;
      try {
        if (before) setLoadingMore(true);
        else setLoading(true);
        setLoadError(null);
        const data = await conversationsService.getMessages(
          id,
          before,
          MESSAGE_PAGE_SIZE,
        );
        if (!before) conversationsService.markRead(id).catch(() => undefined);
        setMessages((prev) => {
          if (!before) return data;
          const existingIds = new Set(prev.map((message) => message._id));
          return [
            ...prev,
            ...data.filter((message) => !existingIds.has(message._id)),
          ];
        });
        setHasMore(data.length === MESSAGE_PAGE_SIZE);
        if (data.length > 0) {
          oldestId.current = data[data.length - 1]._id;
        } else {
          oldestId.current = undefined;
        }
      } catch (e: any) {
        setLoadError(e?.message ?? "Failed to load messages");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [id],
  );

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  useEffect(() => {
    if (!id) return;
    return subscribeConversationEvents((conversationId) => {
      if (conversationId !== id) return;
      conversationsService
        .getMessages(id)
        .then((latest) => {
          conversationsService.markRead(id).catch(() => undefined);
          setMessages((previous) => {
            const recentIds = new Set(latest.map((message) => message._id));
            return [
              ...latest,
              ...previous.filter((message) => !recentIds.has(message._id)),
            ];
          });
        })
        .catch(() => undefined);
    });
  }, [id]);

  const chooseImage = useCallback(async () => {
    if (sending) return;
    try {
      const picked = await pickPortfolioImage("library");
      const selected = picked ? await normalizePhotoForUpload(picked) : null;
      if (!selected) return;
      setError(null);
      setAttachmentError(null);
      setImage(selected);
    } catch (error: any) {
      setAttachmentError(error?.message ?? "Unable to access your photo library.");
    }
  }, [sending]);

  const handleSend = useCallback(async () => {
    const trimmed = text.trim();
    if ((!trimmed && !image) || sending || !id) return;
    try {
      setSending(true);
      const sent = image
        ? await conversationsService.sendImage(id, image, trimmed || undefined)
        : await conversationsService.sendText(id, trimmed);
      setText("");
      setImage(null);
      setMessages((prev) => [sent, ...prev]);
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    } catch (e: any) {
      setError(e?.message ?? "Failed to send message");
    } finally {
      setSending(false);
    }
  }, [id, image, text, sending]);

  const canSend = Boolean(text.trim() || image);

  return (
    <AppShell
      keyboardAvoiding
      bottomEdge
      header={{
        title: "Chat",
        showBack: true,
        onBack: () =>
          router.canGoBack() ? router.back() : router.replace("/messages"),
      }}
    >
      {loading ? (
        <LoadingState label="Loading messages…" mode="screen" />
      ) : loadError && !messages.length ? (
        <View style={styles.stateWrap}>
          <EmptyState
            icon="error"
            title="Unable to load messages"
            description={loadError}
            action="Retry"
            onAction={() => load()}
          />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          style={styles.messageList}
          data={messages}
          keyExtractor={(m) => m._id}
          inverted
          renderItem={({ item, index }) => {
            const olderMsg = messages[index + 1];
            const showDivider =
              !olderMsg ||
              new Date(item.createdAt).getTime() -
                new Date(olderMsg.createdAt).getTime() >
                GROUP_TIME_GAP_MS;
            const isMe = item.sender === user?.id;
            const isLatestMine = index === 0 && isMe;

            return (
              <MessageBubble
                msg={item}
                isMe={isMe}
                colors={colors}
                showDivider={showDivider}
                isLatestMine={isLatestMine}
                onImagePress={setSelectedMediaUrl}
              />
            );
          }}
          contentContainerStyle={styles.list}
          onEndReached={() => {
            if (hasMore && !loadingMore && oldestId.current) {
              load(oldestId.current);
            }
          }}
          onEndReachedThreshold={0.3}
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator
                color={colors.primary}
                style={styles.loadMore}
              />
            ) : undefined
          }
        />
      )}

      {image ? (
        <View
          style={[
            styles.imagePreview,
            {
              backgroundColor: colors.surfaceSecondary,
              borderColor: colors.border,
            },
          ]}
        >
          <Image source={{ uri: image.uri }} style={styles.previewImage} />
          <Text
            style={[styles.previewLabel, { color: colors.onSurfaceVariant }]}
          >
            Image ready to send
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Remove selected image"
            onPress={() => setImage(null)}
            style={styles.removePreviewBtn}
          >
            <Icon name="close" size={20} color={colors.outline} />
          </TouchableOpacity>
        </View>
      ) : null}

      {(error || attachmentError) && (messages.length > 0 || image) ? (
        <InlineBanner
          tone="error"
          message={attachmentError || error || ""}
          actionLabel={
            (attachmentError || error || "").includes("Open Settings")
              ? "Open Settings"
              : undefined
          }
          actionAccessibilityLabel="Open device settings to allow photo access"
          onAction={() => void openPhotoPermissionSettings()}
          style={styles.permissionNotice}
        />
      ) : null}

      <View
        style={[
          styles.compose,
          { backgroundColor: colors.canvas, borderTopColor: colors.border },
        ]}
      >
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Attach image"
          accessibilityHint="Choose a photo to attach to this conversation"
          onPress={chooseImage}
          disabled={sending}
          style={styles.attachButton}
        >
          <Icon name="image" size={22} color={colors.primary} />
        </TouchableOpacity>
        <TextInput
          accessibilityLabel="Message input"
          style={[
            styles.input,
            {
              backgroundColor: colors.surfaceSecondary,
              color: colors.onSurface,
            },
          ]}
          placeholder={image ? "Add a caption…" : "Message"}
          placeholderTextColor={colors.outline}
          value={text}
          onChangeText={setText}
          multiline
          maxLength={2000}
          returnKeyType="default"
        />
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Send message"
          style={[
            styles.sendBtn,
            {
              backgroundColor: canSend
                ? colors.primary
                : colors.surfaceSecondary,
            },
          ]}
          onPress={handleSend}
          disabled={!canSend || sending}
          activeOpacity={0.8}
        >
          {sending ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <Icon
              name="send"
              size={18}
              color={canSend ? colors.onPrimary : colors.outline}
            />
          )}
        </TouchableOpacity>
      </View>
      <Modal
        visible={Boolean(selectedMediaUrl)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedMediaUrl(null)}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close image"
          onPress={() => setSelectedMediaUrl(null)}
          style={styles.imageModal}
        >
          {selectedMediaUrl ? (
            <Image
              source={{ uri: selectedMediaUrl }}
              resizeMode="contain"
              style={styles.imageModalContent}
            />
          ) : null}
        </Pressable>
      </Modal>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  stateWrap: {
    padding: Spacing.gutter,
  },
  messageList: { flex: 1 },
  list: {
    paddingBottom: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
  },
  loadMore: { marginVertical: Spacing.sm },
  messageGroup: { width: "100%" },
  dividerTime: {
    fontSize: 11,
    fontWeight: "500",
    marginVertical: Spacing.md,
    textAlign: "center",
  },
  bubbleWrap: { marginBottom: 4, maxWidth: "78%" },
  bubbleLeft: { alignSelf: "flex-start" },
  bubbleRight: { alignSelf: "flex-end" },
  bubble: {
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleText: { fontSize: 15, lineHeight: 20 },
  mediaOnlyWrap: {
    borderRadius: 18,
    overflow: "hidden",
  },
  messageImage: {
    borderRadius: 18,
    height: 210,
    maxWidth: 240,
    width: 210,
  },
  imageWithText: {
    marginTop: Spacing.xs,
  },
  imageModal: {
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.9)",
    flex: 1,
    justifyContent: "center",
    padding: Spacing.lg,
  },
  imageModalContent: { height: "90%", width: "100%" },
  externalMeta: {
    fontSize: 11,
    marginHorizontal: 4,
    marginTop: 3,
  },
  compose: {
    alignItems: "flex-end",
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  attachButton: {
    alignItems: "center",
    height: TouchTarget.minSize,
    justifyContent: "center",
    width: TouchTarget.minSize,
  },
  input: {
    borderRadius: BorderRadius.xl,
    flex: 1,
    fontSize: Typography.input.fontSize,
    maxHeight: 110,
    minHeight: TouchTarget.minSize,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  sendBtn: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    height: TouchTarget.minSize,
    justifyContent: "center",
    width: TouchTarget.minSize,
  },
  imagePreview: {
    alignItems: "center",
    borderTopWidth: 1,
    flexDirection: "row",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  previewImage: { borderRadius: BorderRadius.sm, height: 42, width: 42 },
  previewLabel: { flex: 1, fontSize: 12, fontWeight: "600" },
  removePreviewBtn: {
    alignItems: "center",
    height: TouchTarget.minSize,
    justifyContent: "center",
    width: TouchTarget.minSize,
  },
  permissionNotice: {
    marginBottom: Spacing.xs,
    marginHorizontal: Spacing.md,
  },
});
