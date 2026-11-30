import { fetch as expoFetch } from "expo/fetch";
import { BASE_URL } from "../core/client";
import { Storage } from "../core/storage";

/** Opens an authenticated event stream and reconnects after transient network failures. */
export function subscribeConversationEvents(
  onConversation: (id: string) => void,
): () => void {
  const controller = new AbortController();
  let stopped = false;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  const connect = async () => {
    try {
      const token = await Storage.getAccessToken();
      if (!token || stopped) return;
      const response = await expoFetch(`${BASE_URL}/conversations/events`, {
        headers: {
          Accept: "text/event-stream",
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
      });
      if (!response.ok || !response.body)
        throw new Error("Chat event stream unavailable");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (!stopped) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";
        for (const frame of frames) {
          const data = frame
            .split("\n")
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trim())
            .join("\n");
          if (!data) continue;
          try {
            const event = JSON.parse(data);
            if (typeof event.conversationId === "string")
              onConversation(event.conversationId);
          } catch {
            /* Ignore malformed event frames. */
          }
        }
      }
    } catch {
      // Retry when connectivity returns.
    }
    if (!stopped) retryTimer = setTimeout(connect, 3000);
  };
  connect();
  return () => {
    stopped = true;
    controller.abort();
    if (retryTimer) clearTimeout(retryTimer);
  };
}
