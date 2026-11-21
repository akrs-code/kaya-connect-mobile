/**
 * @file icon.tsx
 * @description Cross-platform Lucide SVG icon renderer.
 * Uses native SVG paths instead of a font, so icon names can never render as text.
 */

import React from "react";
import type { StyleProp, ViewStyle } from "react-native";
import * as Lucide from "lucide-react-native";
import { Colors } from "@/constants/theme";

export interface IconProps {
  name: string;
  size?: number;
  color?: string;
  filled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const iconNames: Record<string, string> = {
  account_balance_wallet: "WalletCards",
  add: "Plus",
  add_photo_alternate: "ImagePlus",
  attach_file: "Paperclip",
  bookmark: "Bookmark",
  bookmark_border: "Bookmark",
  arrow_back: "ArrowLeft",
  arrow_forward: "ArrowRight",
  chevron_right: "ChevronRight",
  assignment: "ClipboardList",
  assignment_add: "ClipboardPlus",
  auto_awesome: "Sparkles",
  badge: "Badge",
  build: "Wrench",
  calendar_month: "CalendarDays",
  cancel: "CircleX",
  category: "Tags",
  chat: "MessageCircle",
  check: "Check",
  check_circle: "CircleCheck",
  close: "X",
  collections: "Images",
  delete: "Trash2",
  description: "FileText",
  edit: "Pencil",
  edit_note: "FilePenLine",
  engineering: "HardHat",
  error: "CircleAlert",
  event: "Calendar",
  event_available: "CalendarCheck",
  explore: "Compass",
  flag: "Flag",
  folder_special: "FolderHeart",
  format_quote: "Quote",
  group: "Users",
  groups: "UsersRound",
  handshake: "Handshake",
  handyman: "Hammer",
  home: "House",
  info: "CircleInfo",
  history: "History",
  gavel: "Gavel",
  more_horiz: "Ellipsis",
  image: "Image",
  inventory_2: "Package",
  laptop_mac: "Laptop",
  location_on: "MapPin",
  lock: "Lock",
  lock_reset: "KeyRound",
  logout: "LogOut",
  mail: "Mail",
  near_me: "Navigation",
  palette: "Palette",
  notifications: "Bell",
  payments: "Banknote",
  person: "User",
  photo_camera: "Camera",
  photo_library: "Images",
  pin_drop: "MapPin",
  post_add: "FilePlus",
  psychology: "Brain",
  radio_button_checked: "CircleDot",
  radio_button_unchecked: "Circle",
  rate_review: "MessageSquareText",
  schedule: "Clock3",
  school: "GraduationCap",
  search: "Search",
  sell: "Tag",
  send: "Send",
  shield: "Shield",
  star: "Star",
  stars: "Stars",
  storefront: "Store",
  sync_alt: "ArrowLeftRight",
  task_alt: "CircleCheckBig",
  travel_explore: "Map",
  tune: "SlidersHorizontal",
  upload_file: "Upload",
  verified: "BadgeCheck",
  verified_user: "ShieldCheck",
  visibility: "Eye",
  visibility_off: "EyeOff",
  volunteer_activism: "HeartHandshake",
  wb_twilight: "Sunset",
  sunny: "Sun",
  dark_mode: "Moon",
};

export function Icon({
  name,
  size = 20,
  color = Colors.light.onSurface,
  filled = false,
  style,
  accessibilityLabel,
}: IconProps) {
  const IconComponent =
    (Lucide as Record<string, React.ComponentType<any>>)[iconNames[name]] ??
    (Lucide as Record<string, React.ComponentType<any>>).CircleHelp;

  return (
    <IconComponent
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel ?? name.replaceAll("_", " ")}
      color={color}
      size={size}
      strokeWidth={filled ? 2.5 : 2}
      fill={filled ? color : "none"}
      style={style}
    />
  );
}
