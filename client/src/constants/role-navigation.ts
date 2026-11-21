import type { UserRole } from "@/api/types";

export type NavigationTabId =
  | "browse"
  | "applications"
  | "listings"
  | "tasks"
  | "post"
  | "messages"
  | "dashboard"
  | "reports"
  | "moderation"
  | "appeals"
  | "audit";

export type RoleNavigationItem = {
  id: NavigationTabId;
  label: string;
  icon: string;
  route: string;
  requiresAuth?: boolean;
};

/** Single source of truth for the tabs each authenticated role may access. */
export const roleNavigationConfig: Record<
  UserRole,
  readonly RoleNavigationItem[]
> = {
  user: [
    { id: "browse", label: "Browse", icon: "explore", route: "/" },
    {
      id: "applications",
      label: "Applications",
      icon: "assignment",
      route: "/applications",
      requiresAuth: true,
    },
    {
      id: "listings",
      label: "Listings",
      icon: "inventory_2",
      route: "/opportunities/mine",
      requiresAuth: true,
    },
    {
      id: "tasks",
      label: "My Tasks",
      icon: "assignment",
      route: "/assignments",
      requiresAuth: true,
    },
    {
      id: "post",
      label: "Post",
      icon: "add",
      route: "/opportunities/create",
      requiresAuth: true,
    },
    {
      id: "messages",
      label: "Chat",
      icon: "chat",
      route: "/messages",
      requiresAuth: true,
    },
  ],
  admin: [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: "shield",
      route: "/admin",
      requiresAuth: true,
    },
    {
      id: "reports",
      label: "Reports",
      icon: "error",
      route: "/admin/moderation",
      requiresAuth: true,
    },
    {
      id: "moderation",
      label: "Moderation",
      icon: "rate_review",
      route: "/admin/reviews",
      requiresAuth: true,
    },
    {
      id: "appeals",
      label: "Appeals",
      icon: "gavel",
      route: "/admin/appeals",
      requiresAuth: true,
    },
    {
      id: "audit",
      label: "Audit",
      icon: "history",
      route: "/admin/audit",
      requiresAuth: true,
    },
  ],
};

export const roleDefaultRoute: Record<UserRole, string> = {
  user: "/",
  admin: "/admin",
};

export function getRoleTab(role: UserRole, id: NavigationTabId) {
  return roleNavigationConfig[role].find((tab) => tab.id === id);
}
