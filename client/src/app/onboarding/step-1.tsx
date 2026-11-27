/**
 * @file step-1.tsx
 * @description Screen 1.2: Onboarding Wizard Step 1 - Primary Intent / Role Selection,
 * Pilot Service Area, and Profile Tagline.
 */

import { useRouter } from "expo-router";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import {
  AppShell,
  Button,
  Card,
  Icon,
  InlineBanner,
  Input,
  SelectionRow,
  Textarea,
  WizardStepper,
} from "@/components/ui";
import { CAMPUS_ZONES, CUSTOM_CAMPUS_ZONE } from "@/constants/campus-zones";
import { BorderRadius, Spacing } from "@/constants/theme";
import { useOnboarding, type UserIntent } from "@/context/onboarding-context";
import { useTheme } from "@/hooks/use-theme";

const SERVICE_AREAS = [...CAMPUS_ZONES, CUSTOM_CAMPUS_ZONE];

const INTENT_OPTIONS: {
  value: UserIntent;
  title: string;
  description: string;
  icon: string;
}[] = [
  {
    value: "provider",
    title: "Offer help",
    description: "Find work and help others.",
    icon: "engineering",
  },
  {
    value: "requester",
    title: "Request help",
    description: "Post tasks and review applicants.",
    icon: "assignment_add",
  },
  {
    value: "both",
    title: "Both",
    description: "Offer and request help.",
    icon: "sync_alt",
  },
];

/**
 * OnboardingStep1Screen Component
 *
 * Guides the user through Step 1 of the onboarding wizard: selecting their primary engagement intent
 * (student freelancer, campus mutual aid volunteer, or task requester), designating active service
 * areas in MSU / Marawi, and crafting an introductory bio.
 */
export default function OnboardingStep1Screen() {
  const router = useRouter();
  const colors = useTheme();
  const { draft, setIntent, setServiceArea, setBiography } = useOnboarding();
  const [customArea, setCustomArea] = React.useState(
    CAMPUS_ZONES.includes(draft.serviceArea as any) ? "" : draft.serviceArea,
  );
  const [isCustomSelected, setIsCustomSelected] = React.useState(
    !CAMPUS_ZONES.includes(draft.serviceArea as any),
  );
  const [errorMessage, setErrorMessage] = React.useState("");

  const handleNext = () => {
    setErrorMessage("");
    if (isCustomSelected && customArea.trim().length < 2) {
      setErrorMessage("Enter a custom campus zone (at least 2 characters).");
      return;
    }
    router.push("/onboarding/step-2");
  };

  return (
    <AppShell
      keyboardAvoiding
      header={{
        title: "KayaConnect",
        showBack: true,
        onBack: () =>
          router.canGoBack() ? router.back() : router.replace("/auth/register"),
      }}
      footer={
        <View style={styles.footerRow}>
          <Button
            title="Skip for Now"
            variant="outline"
            onPress={() => router.replace("/")}
            style={styles.skipButton}
          />
          <Button
            title="Next: Skills"
            rightIcon="arrow_forward"
            onPress={handleNext}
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
            step={1}
            totalSteps={3}
            stepTitle="Preferences"
            percentage={33}
          />
        </View>

        <View style={styles.heroSection}>
          <Text style={[styles.mainHeadline, { color: colors.onSurface }]}>
            Set your preferences
          </Text>
          <Text
            style={[styles.bodyDescription, { color: colors.onSurfaceVariant }]}
          >
            Choose how you will use KayaConnect.
          </Text>
        </View>

        <View style={styles.sectionBlock}>
          <Text style={[styles.fieldLabel, { color: colors.onSurface }]}>
            How will you use KayaConnect?{" "}
            <Text style={{ color: colors.error }}>*</Text>
          </Text>

          <View style={styles.roleCardList}>
            {INTENT_OPTIONS.map((option) => {
              const selected = draft.intent === option.value;
              return (
                <Card
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  selected={selected}
                  onPress={() => setIntent(option.value)}
                  style={styles.roleCard}
                >
                  <View style={styles.roleCardContent}>
                    <View style={styles.roleLeftRow}>
                      <View
                        style={[
                          styles.roleIconBox,
                          {
                            backgroundColor: selected
                              ? colors.paidBg
                              : colors.surfaceSecondary,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Icon
                          name={option.icon}
                          size={22}
                          color={
                            selected
                              ? colors.paidText
                              : colors.onSurfaceVariant
                          }
                        />
                      </View>
                      <View style={styles.roleTextCol}>
                        <Text
                          style={[styles.roleTitle, { color: colors.onSurface }]}
                        >
                          {option.title}
                        </Text>
                        <Text
                          style={[
                            styles.roleDesc,
                            { color: colors.onSurfaceVariant },
                          ]}
                        >
                          {option.description}
                        </Text>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.checkIndicator,
                        {
                          backgroundColor: selected
                            ? colors.primaryContainer
                            : "transparent",
                          borderColor: selected
                            ? colors.primaryContainer
                            : colors.outlineVariant,
                        },
                      ]}
                    >
                      {selected ? (
                        <Icon name="check" size={14} color={colors.onPrimary} />
                      ) : null}
                    </View>
                  </View>
                </Card>
              );
            })}
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <Text style={[styles.fieldLabel, { color: colors.onSurface }]}>
            Service area <Text style={{ color: colors.error }}>*</Text>
          </Text>

          <View style={styles.serviceAreaList}>
            {SERVICE_AREAS.map((area) => {
              const isSelected =
                area === CUSTOM_CAMPUS_ZONE
                  ? isCustomSelected
                  : !isCustomSelected && draft.serviceArea === area;
              return (
                <SelectionRow
                  key={area}
                  mode="radio"
                  icon="location_on"
                  title={area}
                  selected={isSelected}
                  onPress={() => {
                    setErrorMessage("");
                    if (area === CUSTOM_CAMPUS_ZONE) {
                      setIsCustomSelected(true);
                      setServiceArea(customArea);
                    } else {
                      setIsCustomSelected(false);
                      setCustomArea("");
                      setServiceArea(area);
                    }
                  }}
                />
              );
            })}
            {isCustomSelected ? (
              <Input
                label="Area"
                value={customArea}
                placeholder="Enter your campus zone"
                onChangeText={(value) => {
                  setErrorMessage("");
                  setCustomArea(value);
                  setServiceArea(value);
                }}
              />
            ) : null}
            {errorMessage ? (
              <InlineBanner tone="error" message={errorMessage} />
            ) : null}
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <Textarea
            label="Bio"
            subLabel="Optional"
            helperText="Optional"
            placeholder="Brief introduction"
            maxLength={140}
            rows={3}
            value={draft.biography}
            onChangeText={setBiography}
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
  },
  bodyDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
  sectionBlock: {
    marginBottom: Spacing.lg,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: Spacing.sm,
  },
  roleCardList: {
    gap: Spacing.sm,
  },
  roleCard: {
    padding: Spacing.md,
  },
  roleCardContent: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  roleLeftRow: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    gap: Spacing.sm + 2,
    minWidth: 0,
  },
  roleIconBox: {
    alignItems: "center",
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  roleTextCol: {
    flex: 1,
    minWidth: 0,
  },
  roleTitle: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 2,
  },
  roleDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  checkIndicator: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    height: 22,
    justifyContent: "center",
    marginLeft: Spacing.xs,
    width: 22,
  },
  serviceAreaList: {
    gap: Spacing.xs + 2,
  },
  footerRow: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  skipButton: {
    flex: 2,
  },
  nextButton: {
    flex: 3,
  },
});
