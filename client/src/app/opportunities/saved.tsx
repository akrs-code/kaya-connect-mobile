/**
 * @file saved.tsx
 * @description Saved listings screen showing bookmarked opportunities.
 */

import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { usersService } from "@/api/services/users.service";
import { Opportunity } from "@/api/types";
import {
  AppShell,
  EmptyContentCard,
  EmptyState,
  LoadingState,
  OpportunityCard,
} from "@/components/ui";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

/**
 * Renders the user's saved opportunities list with pull-to-refresh and empty/error states.
 */
export default function SavedOpportunitiesScreen() {
  const router = useRouter();
  const colors = useTheme();
  const [items, setItems] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setItems(await usersService.listSavedOpportunities());
    } catch (err: any) {
      setError(err?.message || "Could not load saved listings.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <AppShell
      bottomEdge
      header={{
        title: "Saved listings",
        showBack: true,
        onBack: () =>
          router.canGoBack() ? router.back() : router.replace("/profile"),
      }}
    >
      {loading ? (
        <LoadingState label="Loading saved listings…" mode="screen" />
      ) : error ? (
        <View style={styles.stateWrap}>
          <EmptyState
            icon="error"
            title="Saved listings unavailable"
            description={error}
            action="Try again"
            onAction={load}
          />
        </View>
      ) : !items.length ? (
        <View style={styles.stateWrap}>
          <EmptyContentCard
            icon="bookmark"
            title="No saved listings"
            description="Save a listing to keep it handy and return to it later."
            action="Browse listings"
            onAction={() => router.replace("/")}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void load();
              }}
            />
          }
        >
          <View style={styles.intro}>
            <Text style={[styles.title, { color: colors.onSurface }]}>
              Saved for later
            </Text>
            <Text
              style={[styles.description, { color: colors.onSurfaceVariant }]}
            >
              Listings remain here while they are still open.
            </Text>
          </View>
          {items.map((opportunity) => (
            <OpportunityCard
              key={opportunity._id}
              opportunity={opportunity}
              onPress={() =>
                router.push(`/opportunities/${opportunity._id}` as any)
              }
            />
          ))}
        </ScrollView>
      )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  stateWrap: {
    padding: Spacing.gutter,
  },
  content: {
    gap: Spacing.md,
    padding: Spacing.gutter,
  },
  intro: { gap: Spacing.xs, marginBottom: Spacing.xs },
  title: { fontSize: 22, fontWeight: "700" },
  description: { fontSize: 14, lineHeight: 20 },
});
