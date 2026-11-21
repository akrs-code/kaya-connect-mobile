/**
 * @file date-picker-field.tsx
 * @description A calendar-backed date field that stores values as YYYY-MM-DD.
 */

import React, { useMemo, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import {
  BorderRadius,
  Spacing,
  TouchTarget,
  Typography,
} from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { BottomSheet } from "./bottom-sheet";
import { Icon } from "./icon";

interface DatePickerFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  minimumDate?: Date;
}

const WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function parseDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );
  return formatDate(date) === value ? date : null;
}

function displayDate(value: string) {
  const date = parseDate(value);
  return date
    ? date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Select a date";
}

/**
 * Accessible calendar-backed date input using a safe-area-aware BottomSheet
 * and 44x44px minimum day & navigation touch targets.
 */
export function DatePickerField({
  label,
  value,
  onChange,
  minimumDate,
}: DatePickerFieldProps) {
  const colors = useTheme();
  const selectedDate = parseDate(value);
  const [visible, setVisible] = useState(false);
  const [month, setMonth] = useState(() => {
    const date = selectedDate ?? new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });

  const days = useMemo(() => {
    const firstWeekday = month.getDay();
    const daysInMonth = new Date(
      month.getFullYear(),
      month.getMonth() + 1,
      0,
    ).getDate();
    return Array.from({ length: 42 }, (_, index) => {
      const day = index - firstWeekday + 1;
      return day > 0 && day <= daysInMonth
        ? new Date(month.getFullYear(), month.getMonth(), day)
        : null;
    });
  }, [month]);

  const minimum = minimumDate
    ? new Date(
        minimumDate.getFullYear(),
        minimumDate.getMonth(),
        minimumDate.getDate(),
      )
    : undefined;

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.onSurface }]}>{label}</Text>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${displayDate(value)}`}
        onPress={() => {
          if (selectedDate) {
            setMonth(
              new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
            );
          }
          setVisible(true);
        }}
        style={[
          styles.field,
          {
            backgroundColor: colors.surfaceSecondary,
            borderColor: colors.border,
          },
        ]}
      >
        <Icon name="calendar_month" size={18} color={colors.outline} />
        <Text style={[styles.fieldText, { color: colors.onSurface }]}>
          {displayDate(value)}
        </Text>
        <Icon name="chevron_right" size={18} color={colors.outline} />
      </TouchableOpacity>

      <BottomSheet
        visible={visible}
        onClose={() => setVisible(false)}
        title="Select service date"
        scrollable={false}
        keyboardAvoiding={false}
      >
        <View style={styles.monthRow}>
          <TouchableOpacity
            accessibilityLabel="Previous month"
            accessibilityRole="button"
            onPress={() =>
              setMonth(
                (current) =>
                  new Date(current.getFullYear(), current.getMonth() - 1, 1),
              )
            }
            style={styles.monthButton}
          >
            <Icon name="arrow_back" size={18} color={colors.onSurfaceVariant} />
          </TouchableOpacity>
          <Text style={[styles.monthTitle, { color: colors.onSurface }]}>
            {month.toLocaleDateString(undefined, {
              month: "long",
              year: "numeric",
            })}
          </Text>
          <TouchableOpacity
            accessibilityLabel="Next month"
            accessibilityRole="button"
            onPress={() =>
              setMonth(
                (current) =>
                  new Date(current.getFullYear(), current.getMonth() + 1, 1),
              )
            }
            style={styles.monthButton}
          >
            <Icon
              name="arrow_forward"
              size={18}
              color={colors.onSurfaceVariant}
            />
          </TouchableOpacity>
        </View>
        <View style={styles.weekRow}>
          {WEEK_DAYS.map((day) => (
            <Text key={day} style={[styles.weekDay, { color: colors.outline }]}>
              {day}
            </Text>
          ))}
        </View>
        <View style={styles.calendar}>
          {days.map((date, index) => {
            if (!date) {
              return <View key={`blank-${index}`} style={styles.dayCell} />;
            }
            const dateValue = formatDate(date);
            const isSelected = dateValue === value;
            const isDisabled = Boolean(minimum && date < minimum);
            return (
              <TouchableOpacity
                key={dateValue}
                accessibilityRole="button"
                accessibilityLabel={date.toLocaleDateString()}
                accessibilityState={{
                  disabled: isDisabled,
                  selected: isSelected,
                }}
                disabled={isDisabled}
                onPress={() => {
                  onChange(dateValue);
                  setVisible(false);
                }}
                style={styles.dayCell}
              >
                <View
                  style={[
                    styles.day,
                    isSelected && { backgroundColor: colors.primary },
                    isDisabled && styles.disabledDay,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      {
                        color: isDisabled
                          ? colors.outlineVariant
                          : isSelected
                            ? colors.onPrimary
                            : colors.onSurface,
                      },
                    ]}
                  >
                    {date.getDate()}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: Spacing.sm, width: "100%" },
  label: { fontSize: 13, fontWeight: "700", marginBottom: Spacing.xs },
  field: {
    alignItems: "center",
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    flexDirection: "row",
    gap: Spacing.sm,
    minHeight: TouchTarget.controlHeight,
    paddingHorizontal: Spacing.md,
  },
  fieldText: { ...Typography.input, flex: 1 },
  monthRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: Spacing.md,
  },
  monthButton: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
    minWidth: TouchTarget.minSize,
  },
  monthTitle: { fontSize: 15, fontWeight: "700" },
  weekRow: { flexDirection: "row", marginBottom: Spacing.xs },
  weekDay: {
    fontSize: 11,
    fontWeight: "600",
    textAlign: "center",
    width: "14.2857%",
  },
  calendar: { flexDirection: "row", flexWrap: "wrap" },
  dayCell: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
    width: "14.2857%",
  },
  day: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  disabledDay: { opacity: 0.45 },
  dayText: { fontSize: 14, fontWeight: "600" },
});
