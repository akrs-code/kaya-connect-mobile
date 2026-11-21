/**
 * @file empty-content-card.tsx
 * @description Dashed empty-content card delegating to EmptyState for consistent styling.
 */

import React from "react";
import { EmptyState } from "./empty-state";

type EmptyContentCardProps = {
  icon: string;
  title: string;
  description: string;
  action?: string;
  onAction?: () => void;
};

/**
 * A consistent, dashed-surface card for empty-content states.
 */
export function EmptyContentCard(props: EmptyContentCardProps) {
  return <EmptyState {...props} dashed />;
}
