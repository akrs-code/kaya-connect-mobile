/**
 * @file opportunity-filter-sheet.tsx
 * @description Browse listing filters presented in a reusable bottom sheet.
 */

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { CAMPUS_ZONES } from "@/constants/campus-zones";
import { Spacing, TouchTarget } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { BottomSheet } from "./bottom-sheet";
import { FilterPills } from "./filter-pills";
import { SelectionRow } from "./selection-row";

export interface OpportunityFilterState {
  compensationType?: "paid" | "unpaid";
  category?: string;
  area?: string;
  minAmount?: number;
}

type OpportunityFilterSheetProps = {
  visible: boolean;
  filters: OpportunityFilterState;
  onChange: (filters: OpportunityFilterState) => void;
  onApply: () => void;
  onReset: () => void;
  onClose: () => void;
};

const SERVICE_AREAS = [...CAMPUS_ZONES];
const MINIMUM_AMOUNTS = [0, 300, 500, 1000];

/**
 * Browse listing filters presented in a reusable BottomSheet with 44px touch targets.
 */
export function OpportunityFilterSheet({
  visible,
  filters,
  onChange,
  onApply,
  onReset,
  onClose,
}: OpportunityFilterSheetProps) {
  const colors = useTheme();

  const selectCompensation = (
    compensationType: OpportunityFilterState["compensationType"],
  ) => onChange({ ...filters, compensationType });
  const selectArea = (area: string) =>
    onChange({ ...filters, area: filters.area === area ? undefined : area });
  const selectAmount = (minAmount: number) =>
    onChange({ ...filters, minAmount });

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Filter Opportunities"
      keyboardAvoiding={false}
      leftAction={
        <TouchableOpacity
          accessibilityRole="button"
          onPress={onReset}
          style={styles.headerAction}
        >
          <Text style={[styles.resetText, { color: colors.onSurfaceVariant }]}>
            Reset All
          </Text>
        </TouchableOpacity>
      }
      rightAction={
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Apply filters"
          onPress={onApply}
          style={[styles.headerAction, styles.headerActionRight]}
        >
          <Text style={[styles.doneText, { color: colors.primary }]}>Done</Text>
        </TouchableOpacity>
      }
    >
      <FilterSection title="Compensation & Opportunity Type">
        <View style={styles.optionList}>
          <SelectionRow
            mode="radio"
            title="All Opportunities"
            selected={!filters.compensationType}
            onPress={() => selectCompensation(undefined)}
          />
          <SelectionRow
            mode="radio"
            title="Paid Gigs Only"
            selected={filters.compensationType === "paid"}
            onPress={() => selectCompensation("paid")}
          />
          <SelectionRow
            mode="radio"
            title="Volunteer Tasks Only"
            selected={filters.compensationType === "unpaid"}
            onPress={() => selectCompensation("unpaid")}
          />
        </View>
      </FilterSection>

      <FilterSection title="Campus Location / Zone">
        <FilterPills
          accessibilityLabel="Campus location"
          pills={SERVICE_AREAS.map((label) => ({
            label,
            value: label.toLowerCase(),
          }))}
          value={filters.area}
          onChange={selectArea}
          onClear={() => onChange({ ...filters, area: undefined })}
        />
      </FilterSection>

      <FilterSection title="Minimum Compensation (PHP)">
        <FilterPills
          accessibilityLabel="Minimum compensation"
          pills={MINIMUM_AMOUNTS.map((amount) => ({
            label: amount === 0 ? "Any Amount" : `₱${amount}+`,
            value: amount,
          }))}
          value={filters.minAmount || 0}
          onChange={selectAmount}
        />
      </FilterSection>
    </BottomSheet>
  );
}

function FilterSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const colors = useTheme();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  headerAction: {
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
    minWidth: TouchTarget.minSize,
  },
  headerActionRight: {
    alignItems: "flex-end",
  },
  resetText: { fontSize: 13, fontWeight: "600" },
  doneText: { fontSize: 14, fontWeight: "700" },
  section: { marginBottom: Spacing.lg },
  sectionTitle: { fontSize: 13, fontWeight: "700", marginBottom: Spacing.xs },
  optionList: { gap: Spacing.xs },
});
