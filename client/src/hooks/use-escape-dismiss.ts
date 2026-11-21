import React from "react";
import { Platform } from "react-native";

/** Adds a consistent web Escape-key dismissal path to React Native modals. */
export function useEscapeDismiss(visible: boolean, onDismiss: () => void) {
  React.useEffect(() => {
    if (!visible || Platform.OS !== "web") return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onDismiss, visible]);
}
