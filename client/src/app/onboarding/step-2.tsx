/**
 * @file step-2.tsx
 * @description Screen 1.3: Onboarding Wizard Step 2 - Core Skill Chips Matrix,
 * Custom Skill Tag Creation, and Experience Summary.
 */

import { useRouter } from "expo-router";
import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import {
  AppShell,
  Button,
  Chip,
  Input,
  Textarea,
  WizardStepper,
} from "@/components/ui";
import { Spacing, TouchTarget } from "@/constants/theme";
import { useOnboarding } from "@/context/onboarding-context";
import { useTheme } from "@/hooks/use-theme";

const CORE_CATEGORIES = [
  "Home Repair",
  "Tutoring",
  "Graphic Design",
  "Event Assistance",
  "Cleaning",
  "Programming",
  "Delivery/Errands",
];

/**
 * OnboardingStep2Screen Component
 *
 * Step 2 of the onboarding process: allows users to select from recognized campus skill domains
 * and enter custom tags. Updates the draft profile state in `OnboardingContext`.
 */
export default function OnboardingStep2Screen() {
  const router = useRouter();
  const colors = useTheme();
  const { draft, toggleSkill, addCustomSkill, removeSkill, setExperience } =
    useOnboarding();

  const [customInput, setCustomInput] = useState("");

  const handleAddCustom = () => {
    if (!customInput.trim()) return;
    addCustomSkill(customInput.trim());
    setCustomInput("");
  };

  const coreCategoryNormalized = CORE_CATEGORIES.map((c) => c.toLowerCase());
  const customTags = draft.skills.filter(
    (skill) => !coreCategoryNormalized.includes(skill.toLowerCase()),
  );

  return (
    <AppShell
      keyboardAvoiding
      header={{
        title: "KayaConnect",
        showBack: true,
        onBack: () =>
          router.canGoBack()
            ? router.back()
            : router.replace("/onboarding/step-1"),
      }}
      footer={
        <View style={styles.footerRow}>
          <Button
            title="Back"
            variant="outline"
            leftIcon="arrow_back"
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.replace("/onboarding/step-1")
            }
            style={styles.backButton}
          />
          <Button
            title="Next: Portfolio"
            rightIcon="arrow_forward"
            onPress={() => router.push("/onboarding/step-3")}
            style={styles.nextButton}
          />
        </View>
      }
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.stepperContainer}>
          <WizardStepper
            step={2}
            totalSteps={3}
            stepTitle="Skills & Expertise"
            percentage={66}
          />
        </View>

        <View style={styles.heroSection}>
          <Text style={[styles.mainHeadline, { color: colors.onSurface }]}>
            Add your skills
          </Text>
          <Text
            style={[styles.bodyDescription, { color: colors.onSurfaceVariant }]}
          >
            Select skills you can offer.
          </Text>
        </View>

        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
              Skills
            </Text>
            <Text style={[styles.selectedCountText, { color: colors.outline }]}>
              {draft.skills.length} Selected
            </Text>
          </View>

          <View style={styles.chipsWrap}>
            {CORE_CATEGORIES.map((category) => {
              const isSelected = draft.skills.includes(category.toLowerCase());
              return (
                <Chip
                  key={category}
                  label={category}
                  selected={isSelected}
                  onPress={() => toggleSkill(category)}
                />
              );
            })}
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
            Add a skill
          </Text>

          <View style={styles.customInputRow}>
            <View style={styles.customInputWrap}>
              <Input
                placeholder="e.g. PC Hardware Repair"
                leftIcon="sell"
                value={customInput}
                onChangeText={setCustomInput}
                onSubmitEditing={handleAddCustom}
              />
            </View>

            <Button
              title="Add"
              variant="outline"
              leftIcon="add"
              accessibilityLabel="Add skill tag"
              onPress={handleAddCustom}
              style={styles.addTagButton}
            />
          </View>

          {customTags.length > 0 ? (
            <View style={styles.tagsWrap}>
              {customTags.map((tag) => (
                <Chip
                  key={tag}
                  label={tag}
                  variant="tag"
                  onRemove={() => removeSkill(tag)}
                />
              ))}
            </View>
          ) : null}
        </View>

        <View style={styles.sectionBlock}>
          <Textarea
            label="Experience"
            placeholder="Brief experience summary"
            maxLength={250}
            rows={4}
            value={draft.experience}
            onChangeText={setExperience}
          />
        </View>
      </ScrollView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.sm,
  },
  stepperContainer: {
    marginBottom: Spacing.md,
  },
  heroSection: {
    marginBottom: Spacing.md,
  },
  mainHeadline: {
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.3,
    marginBottom: Spacing.xs,
    marginTop: Spacing.xs,
  },
  bodyDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
  sectionBlock: {
    marginBottom: Spacing.lg,
  },
  sectionHeaderRow: {
    alignItems: "baseline",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "600",
  },
  selectedCountText: {
    fontSize: 12,
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  customInputRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  customInputWrap: {
    flex: 1,
  },
  addTagButton: {
    minHeight: TouchTarget.controlHeight,
  },
  tagsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: Spacing.xs,
  },
  footerRow: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  backButton: {
    flex: 1,
  },
  nextButton: {
    flex: 2,
  },
});
