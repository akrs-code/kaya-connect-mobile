/**
 * @file admin/index.tsx
 * @description Admin Console Dashboard with marketplace KPIs, 8-week trend chart,
 * and mobile-first responsive recent activity cards with pagination.
 */

import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Line, Path } from "react-native-svg";
import { adminService } from "@/api/services/admin.service";
import type {
  AdminDashboard,
  AdminRecentItem,
  AdminRecentType,
} from "@/api/types";
import {
  AppShell,
  BottomSheet,
  Card,
  EmptyContentCard,
  EmptyState,
  Icon,
  InlineBanner,
  LoadingState,
  SegmentedTabs,
  SelectionRow,
} from "@/components/ui";
import {
  BorderRadius,
  Spacing,
  ThemeColors,
  TouchTarget,
} from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

type ChartMetric = keyof AdminDashboard["weeklySeries"];
const EMPTY_DASHBOARD: AdminDashboard = {
  metrics: {
    completedLast30Days: 0,
    acknowledgedPaymentTotal: 0,
    needsAttention: 0,
  },
  weeklySeries: { completed: [], payments: [], reports: [] },
};
const TABS: { value: AdminRecentType; label: string }[] = [
  { value: "payments", label: "Payments" },
  { value: "completed", label: "Completed" },
  { value: "reports", label: "Reports" },
  { value: "appeals", label: "Appeals" },
];
const CHART_OPTIONS: {
  key: ChartMetric;
  label: string;
  empty: string;
  icon: string;
}[] = [
  {
    key: "completed",
    label: "Completed work",
    empty: "No completed work in the last eight weeks.",
    icon: "task_alt",
  },
  {
    key: "payments",
    label: "Confirmed payments",
    empty: "No confirmed payments in the last eight weeks.",
    icon: "payments",
  },
  {
    key: "reports",
    label: "Reports raised",
    empty: "No reports were raised in the last eight weeks.",
    icon: "flag",
  },
];
const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
});
const compactPeso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  notation: "compact",
  maximumFractionDigits: 1,
});
const formatWeek = (value: string) =>
  new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric" }).format(
    new Date(value),
  );
const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric" }).format(
    new Date(value),
  );

function TrendChart({
  points,
  option,
  colors,
}: {
  points: { weekStart: string; value: number }[];
  option: (typeof CHART_OPTIONS)[number];
  colors: ThemeColors;
}) {
  const width = 336;
  const height = 144;
  const padX = 8;
  const padY = 16;
  const maximum = Math.max(1, ...points.map((point) => point.value));
  const valueLabel = (value: number) =>
    option.key === "payments"
      ? compactPeso.format(value)
      : value.toLocaleString();
  const path = points
    .map((point, index) => {
      const x =
        padX + (index * (width - padX * 2)) / Math.max(1, points.length - 1);
      const y = height - padY - (point.value / maximum) * (height - padY * 2);
      return `${index === 0 ? "M" : "L"}${x} ${y}`;
    })
    .join(" ");
  if (!points.some((point) => point.value > 0)) {
    return (
      <View style={styles.chartEmpty}>
        <Icon name={option.icon} size={22} color={colors.outline} />
        <Text
          style={[styles.chartEmptyText, { color: colors.onSurfaceVariant }]}
        >
          {option.empty}
        </Text>
      </View>
    );
  }
  return (
    <View
      accessible
      accessibilityLabel={`${option.label} over eight weeks. Peak: ${valueLabel(maximum)}.`}
    >
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {[0.2, 0.5, 0.8].map((ratio) => {
          const y = height - padY - ratio * (height - padY * 2);
          return (
            <Line
              key={ratio}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke={colors.border}
              strokeWidth={1}
            />
          );
        })}
        <Path
          d={path}
          fill="none"
          stroke={
            option.key === "reports"
              ? colors.alertText
              : option.key === "payments"
                ? colors.primary
                : colors.secondary
          }
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
      <View style={styles.chartTicks}>
        {points.map((point, index) => (
          <View key={point.weekStart} style={styles.chartTick}>
            <Text
              numberOfLines={1}
              style={[styles.chartDate, { color: colors.outline }]}
            >
              {index % 2 === 0 || points.length <= 4
                ? formatWeek(point.weekStart)
                : ""}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.chartCount, { color: colors.onSurface }]}
            >
              {valueLabel(point.value)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function describeRecentItem(item: AdminRecentItem) {
  if (item.kind === "payment") {
    return {
      title: item.taskTitle,
      meta: `${item.requesterName} → ${item.providerName}`,
      date: formatDate(item.confirmedAt),
      trailingValue: peso.format(item.amount),
      status: item.paymentStatus,
    };
  }
  if (item.kind === "completed") {
    return {
      title: item.taskTitle,
      meta: `${item.providerName} · ${item.requesterName}`,
      date: formatDate(item.verifiedAt),
      trailingValue: item.reportedAt ? `Reported ${formatDate(item.reportedAt)}` : undefined,
      status: item.completionStatus,
    };
  }
  if (item.kind === "report") {
    return {
      title: item.subject,
      meta: `${item.category} · ${item.reporterName}`,
      date: formatDate(item.raisedAt),
      trailingValue: undefined,
      status: item.reportStatus,
    };
  }
  return {
    title: item.accountHolderName,
    meta: item.appealReason,
    date: formatDate(item.submittedAt),
    trailingValue: item.accountStatus,
    status: item.appealStatus,
  };
}

function RecentActivityList({
  items,
  colors,
  onOpen,
}: {
  items: AdminRecentItem[];
  colors: ThemeColors;
  onOpen: (route: string) => void;
}) {
  return (
    <View style={styles.activityList}>
      {items.map((item, rowIndex) => {
        const info = describeRecentItem(item);
        const isOpenStatus = info.status === "Open";
        const content = (
          <View style={styles.activityRowInner}>
            <View style={styles.activityCopy}>
              <Text
                numberOfLines={1}
                style={[styles.activityTitle, { color: colors.onSurface }]}
              >
                {info.title}
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.activityMeta, { color: colors.onSurfaceVariant }]}
              >
                {info.meta}
              </Text>
              <Text style={[styles.activityDate, { color: colors.outline }]}>
                {info.date}
              </Text>
            </View>
            <View style={styles.activityRight}>
              {info.trailingValue ? (
                <Text
                  numberOfLines={1}
                  style={[styles.activityAmount, { color: colors.primary }]}
                >
                  {info.trailingValue}
                </Text>
              ) : null}
              <View
                style={[
                  styles.activityStatusPill,
                  {
                    backgroundColor: isOpenStatus
                      ? colors.alertBg
                      : colors.volunteerBg,
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.activityStatusText,
                    {
                      color: isOpenStatus
                        ? colors.alertText
                        : colors.volunteerText,
                    },
                  ]}
                >
                  {info.status}
                </Text>
              </View>
            </View>
            {item.route ? (
              <Icon name="chevron_right" size={18} color={colors.outline} />
            ) : null}
          </View>
        );

        return item.route ? (
          <TouchableOpacity
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={`Open ${info.title}`}
            onPress={() => onOpen(item.route!)}
            style={[
              styles.activityRow,
              rowIndex > 0 && {
                borderTopColor: colors.border,
                borderTopWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
            {content}
          </TouchableOpacity>
        ) : (
          <View
            key={item.id}
            style={[
              styles.activityRow,
              rowIndex > 0 && {
                borderTopColor: colors.border,
                borderTopWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
            {content}
          </View>
        );
      })}
    </View>
  );
}

/**
 * Primary campus administrator dashboard displaying marketplace activity metrics,
 * 8-week trend visualization, and paginated recent activity.
 */
export default function AdminHomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const colors = useTheme();
  const { width } = useWindowDimensions();
  const stackMetrics = width < 350;
  const [dashboard, setDashboard] = useState<AdminDashboard>(EMPTY_DASHBOARD);
  const [recentType, setRecentType] = useState<AdminRecentType>("payments");
  const [recentItems, setRecentItems] = useState<AdminRecentItem[]>([]);
  const [recentPage, setRecentPage] = useState(1);
  const [recentTotal, setRecentTotal] = useState(0);
  const [chartMetric, setChartMetric] = useState<ChartMetric>("completed");
  const [chartMenuVisible, setChartMenuVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [recentLoading, setRecentLoading] = useState(false);
  const [error, setError] = useState("");

  const loadRecent = useCallback(async (type: AdminRecentType, page = 1) => {
    setRecentLoading(true);
    try {
      const result = await adminService.recentDashboardItems(type, page);
      setRecentItems(result.items);
      setRecentTotal(result.total);
      setRecentPage(page);
    } catch (cause: any) {
      setError(cause?.message || "Unable to load recent activity.");
    } finally {
      setRecentLoading(false);
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      setError("");
      const [summary, recent] = await Promise.all([
        adminService.dashboard(),
        adminService.recentDashboardItems(recentType, 1),
      ]);
      setDashboard(summary);
      setRecentItems(recent.items);
      setRecentTotal(recent.total);
      setRecentPage(1);
    } catch (cause: any) {
      setError(cause?.message || "Unable to load the admin dashboard.");
    } finally {
      setLoading(false);
    }
  }, [recentType]);

  useFocusEffect(
    useCallback(() => {
      if (user?.role === "admin") void Promise.resolve().then(loadDashboard);
      else setLoading(false);
    }, [loadDashboard, user?.role]),
  );

  const changeTab = (type: AdminRecentType) => {
    setRecentType(type);
    setError("");
    void loadRecent(type, 1);
  };

  const metrics = useMemo(
    () => [
      {
        key: "completed",
        value: dashboard.metrics.completedLast30Days.toLocaleString(),
        label: "Completed",
        icon: "task_alt",
        accent: colors.secondary,
      },
      {
        key: "payments",
        value: compactPeso.format(dashboard.metrics.acknowledgedPaymentTotal),
        label: "Confirmed",
        icon: "payments",
        accent: colors.primary,
      },
      {
        key: "attention",
        value: dashboard.metrics.needsAttention.toLocaleString(),
        label: "Attention",
        icon: "error",
        accent: colors.alertText,
        route: "/admin/moderation",
      },
    ],
    [colors, dashboard.metrics],
  );

  const option = CHART_OPTIONS.find((item) => item.key === chartMetric)!;
  const showPagination = recentTotal >= 10;

  if (!user || user.role !== "admin") {
    const signedIn = Boolean(user);
    return (
      <AppShell
        bottomEdge
        header={{
          title: "Admin Console",
          showBack: true,
          onBack: () =>
            router.canGoBack() ? router.back() : router.replace("/"),
        }}
      >
        <View style={styles.stateWrap}>
          <EmptyState
            icon={signedIn ? "shield" : "lock"}
            title={
              signedIn ? "Administrator access only" : "Sign in required"
            }
            description={
              signedIn
                ? "Your signed-in account does not have campus administrator permissions."
                : "Sign in with an administrator account to continue."
            }
            action={signedIn ? "Return home" : "Sign in"}
            onAction={() => router.replace(signedIn ? "/" : "/auth/login")}
          />
        </View>
      </AppShell>
    );
  }

  return (
    <AppShell
      header={{ title: "Admin tools", showBack: false }}
      adminTab="dashboard"
    >
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={loadDashboard}
            tintColor={colors.primary}
          />
        }
      >
        {loading ? <LoadingState label="Loading dashboard…" /> : null}
        {error ? <InlineBanner tone="error" message={error} /> : null}
        {!loading ? (
          <>
            <View style={styles.pageHeader}>
              <Text style={[styles.pageTitle, { color: colors.onSurface }]}>
                Dashboard
              </Text>
              <Text
                style={[
                  styles.pageDescription,
                  { color: colors.onSurfaceVariant },
                ]}
              >
                Monitor marketplace activity, payment confirmations, and
                moderation needs.
              </Text>
            </View>

            <View
              style={[
                styles.metricGrid,
                stackMetrics && styles.metricGridStacked,
              ]}
            >
              {metrics.map((metric) => (
                <Card
                  key={metric.key}
                  style={[
                    styles.metricCard,
                    { borderTopColor: metric.accent, borderTopWidth: 3 },
                  ]}
                  onPress={
                    metric.route
                      ? () => router.push(metric.route as any)
                      : undefined
                  }
                >
                  <View style={styles.metricTop}>
                    <View
                      style={[
                        styles.metricIcon,
                        { backgroundColor: colors.surfaceSecondary },
                      ]}
                    >
                      <Icon
                        name={metric.icon}
                        size={16}
                        color={metric.accent}
                      />
                    </View>
                    {metric.route ? (
                      <Icon
                        name="arrow_forward"
                        size={14}
                        color={colors.outline}
                      />
                    ) : null}
                  </View>
                  <Text
                    style={[styles.metricValue, { color: colors.onSurface }]}
                    numberOfLines={1}
                  >
                    {metric.value}
                  </Text>
                  <Text
                    style={[
                      styles.metricLabel,
                      { color: colors.onSurfaceVariant },
                    ]}
                    numberOfLines={1}
                  >
                    {metric.label}
                  </Text>
                </Card>
              ))}
            </View>

            <Card style={styles.sectionCard}>
              <View style={styles.sectionHeading}>
                <Text
                  style={[styles.sectionTitle, { color: colors.onSurface }]}
                >
                  Activity trend
                </Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Choose chart metric"
                  onPress={() => setChartMenuVisible(true)}
                  style={[
                    styles.chartSelector,
                    {
                      borderColor: colors.border,
                      backgroundColor: colors.surfaceSecondary,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.chartSelectorText,
                      { color: colors.onSurface },
                    ]}
                  >
                    {option.label}
                  </Text>
                  <Icon
                    name="arrow_forward"
                    size={15}
                    color={colors.outline}
                    style={styles.selectorIcon}
                  />
                </TouchableOpacity>
              </View>
              <TrendChart
                points={dashboard.weeklySeries[chartMetric]}
                option={option}
                colors={colors}
              />
            </Card>

            <View style={styles.recentHeader}>
              <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
                Recent Activity
              </Text>
            </View>

            <SegmentedTabs
              accessibilityLabel="Recent activity type"
              tabs={TABS}
              value={recentType}
              onChange={changeTab}
            />

            {recentLoading || recentItems.length ? (
              <Card style={styles.tableCard}>
                {recentLoading ? (
                  <View style={styles.tableLoading}>
                    <LoadingState label="Loading recent activity…" compact />
                  </View>
                ) : (
                  <>
                    <RecentActivityList
                      items={recentItems}
                      colors={colors}
                      onOpen={(route) => router.push(route as any)}
                    />
                    {showPagination ? (
                      <View
                        style={[
                          styles.pagination,
                          { borderTopColor: colors.border },
                        ]}
                      >
                        <Text
                          style={[
                            styles.pageText,
                            { color: colors.onSurfaceVariant },
                          ]}
                        >
                          Page {recentPage} of{" "}
                          {Math.max(1, Math.ceil(recentTotal / 5))}
                        </Text>
                        <View style={styles.paginationActions}>
                          <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel="Previous recent items page"
                            disabled={recentPage === 1}
                            onPress={() =>
                              void loadRecent(recentType, recentPage - 1)
                            }
                            style={[
                              styles.pageButton,
                              { borderColor: colors.border },
                              recentPage === 1 && styles.pageButtonDisabled,
                            ]}
                          >
                            <Icon
                              name="arrow_back"
                              size={16}
                              color={colors.onSurface}
                            />
                          </TouchableOpacity>
                          <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel="Next recent items page"
                            disabled={recentPage * 5 >= recentTotal}
                            onPress={() =>
                              void loadRecent(recentType, recentPage + 1)
                            }
                            style={[
                              styles.pageButton,
                              { borderColor: colors.border },
                              recentPage * 5 >= recentTotal &&
                                styles.pageButtonDisabled,
                            ]}
                          >
                            <Icon
                              name="arrow_forward"
                              size={16}
                              color={colors.onSurface}
                            />
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : null}
                  </>
                )}
              </Card>
            ) : (
              <EmptyContentCard
                icon="history"
                title="No recent activity"
                description="New activity will appear here."
              />
            )}
          </>
        ) : null}
      </ScrollView>

      <BottomSheet
        visible={chartMenuVisible}
        onClose={() => setChartMenuVisible(false)}
        title="Activity trend metric"
        scrollable={false}
        keyboardAvoiding={false}
      >
        <View style={styles.chartMenuList}>
          {CHART_OPTIONS.map((item) => (
            <SelectionRow
              key={item.key}
              mode="radio"
              icon={item.icon}
              title={item.label}
              selected={item.key === chartMetric}
              onPress={() => {
                setChartMetric(item.key);
                setChartMenuVisible(false);
              }}
            />
          ))}
        </View>
      </BottomSheet>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  stateWrap: { padding: Spacing.gutter },
  content: {
    gap: Spacing.md,
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.lg,
  },
  pageHeader: { gap: Spacing.xs, marginBottom: Spacing.xs },
  pageTitle: { fontSize: 28, fontWeight: "700", letterSpacing: -0.6 },
  pageDescription: { fontSize: 14, lineHeight: 20 },
  metricGrid: {
    flexDirection: "row",
    gap: Spacing.xs + 2,
  },
  metricGridStacked: {
    flexDirection: "column",
  },
  metricCard: {
    flex: 1,
    gap: 3,
    minHeight: 102,
    minWidth: 0,
    padding: Spacing.sm + 2,
  },
  metricTop: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  metricIcon: {
    alignItems: "center",
    borderRadius: 8,
    height: 28,
    justifyContent: "center",
    width: 28,
  },
  metricValue: {
    fontSize: 18,
    fontVariant: ["tabular-nums"],
    fontWeight: "800",
    letterSpacing: -0.5,
    marginTop: 2,
  },
  metricLabel: { fontSize: 11, fontWeight: "700" },
  sectionCard: { gap: Spacing.md },
  sectionHeading: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.sm,
    justifyContent: "space-between",
  },
  sectionTitle: { fontSize: 16, fontWeight: "700" },
  chartSelector: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    flexDirection: "row",
    flexShrink: 1,
    gap: 4,
    minHeight: TouchTarget.minSize,
    paddingHorizontal: Spacing.md,
  },
  chartSelectorText: { fontSize: 12, fontWeight: "700" },
  selectorIcon: { transform: [{ rotate: "90deg" }] },
  chartEmpty: {
    alignItems: "center",
    gap: Spacing.sm,
    justifyContent: "center",
    minHeight: 160,
  },
  chartEmptyText: { fontSize: 13, lineHeight: 18, textAlign: "center" },
  chartTicks: { flexDirection: "row", marginTop: 2 },
  chartTick: { alignItems: "center", flex: 1, minWidth: 0 },
  chartDate: { fontSize: 10 },
  chartCount: {
    fontSize: 11,
    fontVariant: ["tabular-nums"],
    fontWeight: "700",
    marginTop: 2,
  },
  recentHeader: { marginTop: Spacing.xs },
  tableCard: { overflow: "hidden", padding: 0 },
  tableLoading: { justifyContent: "center", minHeight: 130 },
  activityList: { width: "100%" },
  activityRow: {
    justifyContent: "center",
    minHeight: TouchTarget.comfortable + 12,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  activityRowInner: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.sm,
  },
  activityCopy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  activityTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  activityMeta: {
    fontSize: 12,
  },
  activityDate: {
    fontSize: 11,
  },
  activityRight: {
    alignItems: "flex-end",
    gap: 4,
  },
  activityAmount: {
    fontSize: 13,
    fontVariant: ["tabular-nums"],
    fontWeight: "700",
  },
  activityStatusPill: {
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  activityStatusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  pagination: {
    alignItems: "center",
    borderTopWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    padding: Spacing.sm,
  },
  pageText: { fontSize: 12 },
  paginationActions: { flexDirection: "row", gap: Spacing.xs },
  pageButton: {
    alignItems: "center",
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    height: TouchTarget.minSize,
    justifyContent: "center",
    width: TouchTarget.minSize,
  },
  pageButtonDisabled: { opacity: 0.35 },
  chartMenuList: { gap: Spacing.xs },
});
