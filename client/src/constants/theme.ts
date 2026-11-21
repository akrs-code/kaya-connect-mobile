/**
 * @file theme.ts
 * @description Uniform design tokens and color definitions for the KayaConnect mobile application,
 * matching the application's light-first visual system.
 */

import "@/global.css";

import { Platform } from "react-native";

const lightColors = {
  text: "#0F172A",
  background: "#FFFFFF",
  backgroundElement: "#F1F5F9",
  backgroundSelected: "#EFF6FF",
  textSecondary: "#475569",

  // Core Brand Tokens
  primary: "#2563EB",
  primaryContainer: "#2563EB",
  primaryHover: "#1D4ED8",
  onPrimary: "#FFFFFF",
  primaryCtaHover: "#1D4ED8",

  // Surfaces & Canvas
  canvas: "#FFFFFF",
  surface: "#FFFFFF",
  surfaceSecondary: "#F1F5F9",
  surfaceContainerLow: "#FFFFFF",
  border: "#E2E8F0",

  // Content & Typography
  onSurface: "#0F172A",
  onSurfaceVariant: "#475569",
  outline: "#64748B",
  outlineVariant: "#CBD5E1",

  // Secondary & Civic / Mutual Aid
  secondary: "#0F766E",
  secondaryContainer: "#CCFBF1",
  onSecondary: "#FFFFFF",
  volunteerBg: "#DCFCE7",
  volunteerText: "#166534",

  // Gigs & Financial Accents
  paidBg: "#EFF6FF",
  paidText: "#1D4ED8",

  // States & Alerts
  error: "#B91C1C",
  errorContainer: "#FEE2E2",
  warningBg: "#FEF3C7",
  warningText: "#92400E",
  alertBg: "#FEE2E2",
  alertText: "#991B1B",

  // Existing visual-only values are named here so screens never need local colors.
  overlay: "rgba(15, 23, 42, 0.45)",
  overlaySubtle: "rgba(15, 23, 42, 0.16)",
  rating: "#FFB300",
  messageOnPrimaryMuted: "#cce0ff",
  splashStart: "#3C9FFE",
  splashEnd: "#0274DF",
  splashSolid: "#208AEF",
} as const;

/**
 * The app intentionally ships a single, bright appearance. Keeping the legacy
 * key as an alias avoids a risky, broad component migration while guaranteeing
 * that a system dark preference can never render a dark surface.
 */
export const Colors = {
  light: lightColors,
  dark: lightColors,
} as const;

export type ThemeColors = typeof Colors.light | typeof Colors.dark;
export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: "Avenir Next",
    serif: "ui-serif",
    rounded: "ui-rounded",
    mono: "ui-monospace",
  },
  default: {
    sans: "sans-serif",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "var(--font-display)",
    serif: "var(--font-serif)",
    rounded: "var(--font-rounded)",
    mono: "var(--font-mono)",
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 18,
  xl: 26,
  gutter: 20,
} as const;

/** Ergonomic minimum touch target dimensions (WCAG / Apple HIG / Material). */
export const TouchTarget = {
  minSize: 44,
  comfortable: 48,
  controlHeight: 50,
} as const;

/** A role-based rhythm for screen composition; all values remain on the 4px grid. */
export const Layout = {
  pageGutter: 20,
  sectionGap: 26,
  groupGap: 18,
  itemGap: 12,
  compactGap: 8,
  controlHeight: 50,
  maxContentWidth: 480,
  narrowBreakpoint: 380,
} as const;

export const BorderRadius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  full: 9999,
} as const;

/** Standardized elevation and shadow layers across cards, sticky bars, and sheets. */
export const Shadows = {
  card: {
    shadowColor: lightColors.onSurface,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  stickyBar: {
    shadowColor: lightColors.onSurface,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 8,
  },
  sheet: {
    shadowColor: lightColors.onSurface,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 12,
  },
} as const;

/** Shared z-index stack to prevent layering conflicts across headers, sheets, and overlays. */
export const ZIndex = {
  base: 0,
  header: 40,
  stickyBar: 50,
  popover: 100,
  modal: 500,
  splash: 1000,
  sessionGuard: 2000,
} as const;

/** Shared type scale for reusable screens and detail sections. */
export const Typography = {
  display: { fontSize: 24, fontWeight: "800" as const, lineHeight: 30 },
  pageTitle: { fontSize: 28, fontWeight: "700" as const, lineHeight: 34, letterSpacing: -0.6 },
  title: { fontSize: 18, fontWeight: "700" as const, lineHeight: 24 },
  sectionTitle: { fontSize: 16, fontWeight: "700" as const, lineHeight: 22 },
  // 16px input text prevents automatic viewport zoom on iOS Safari focus.
  input: { fontSize: 16, fontWeight: "400" as const, lineHeight: 22 },
  bodyLarge: { fontSize: 16, fontWeight: "400" as const, lineHeight: 24 },
  body: { fontSize: 14, fontWeight: "400" as const, lineHeight: 20 },
  bodyStrong: { fontSize: 14, fontWeight: "600" as const, lineHeight: 20 },
  label: { fontSize: 12, fontWeight: "600" as const, lineHeight: 16 },
  caption: { fontSize: 12, fontWeight: "400" as const, lineHeight: 17 },
  overline: {
    fontSize: 11,
    fontWeight: "700" as const,
    lineHeight: 14,
    textTransform: "uppercase" as const,
    letterSpacing: 0.3,
  },
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 480;
