/**
 * @file step-3.tsx
 * @description Screen 1.4: Onboarding Wizard Step 3 - Weekly Availability Schedule,
 * Preferred Academic Time Windows, and Portfolio Upload with endpoint submission.
 */

import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import {
  isCloudinaryPublicUploadConfigured,
  uploadImageToCloudinary,
} from "@/api/services/cloudinary.service";
import { usersService } from "@/api/services/users.service";
import { DayOfWeek } from "@/api/types";
import {
  AppShell,
  Badge,
  Button,
  Card,
  Chip,
  Icon,
  InlineBanner,
  Input,
  SelectionRow,
  Textarea,
  WizardStepper,
} from "@/components/ui";
import { BorderRadius, Layout, Spacing, TouchTarget } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useOnboarding } from "@/context/onboarding-context";
import { useTheme } from "@/hooks/use-theme";
import { openPhotoPermissionSettings } from "@/utils/photo-permission";
import {
  MAX_PORTFOLIO_ITEMS,
  pickPortfolioImage,
  PortfolioImageSource,
  SelectedPortfolioImage,
} from "@/utils/portfolio-image";

const DAYS_OF_WEEK: { key: DayOfWeek; label: string; sub: string }[] = [
  { key: "mon", label: "Mon", sub: "M" },
  { key: "tue", label: "Tue", sub: "T" },
  { key: "wed", label: "Wed", sub: "W" },
  { key: "thu", label: "Thu", sub: "T" },
  { key: "fri", label: "Fri", sub: "F" },
  { key: "sat", label: "Sat", sub: "S" },
  { key: "sun", label: "Sun", sub: "S" },
];

const TIME_WINDOWS = [
  {
    id: "mornings",
    title: "Mornings",
    hours: "8:00 AM – 12:00 PM",
    icon: "wb_twilight",
  },
  {
    id: "afternoons",
    title: "Afternoons",
    hours: "12:00 PM – 5:00 PM",
    icon: "sunny",
  },
  {
    id: "evenings",
    title: "Evenings",
    hours: "5:00 PM – 9:00 PM",
    icon: "dark_mode",
  },
  {
    id: "weekends",
    title: "Weekends Only",
    hours: "Full Saturday / Sunday availability",
    icon: "event_available",
  },
];

type QueuedPortfolioImage = {
  id: string;
  image: SelectedPortfolioImage;
  title: string;
  description: string;
  status: "ready" | "uploading" | "uploaded" | "failed";
  error?: string;
  uploadedAsset?: { url: string; publicId: string; bytes: number };
};

const titleFromFileName = (fileName: string) =>
  fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .trim();

/**
 * OnboardingStep3Screen Component
 *
 * Final setup step in the onboarding sequence: configures recurring weekly availability schedule
 * and submits the consolidated profile payload to the NestJS backend via `PUT /users/me/profile`.
 */
export default function OnboardingStep3Screen() {
  const router = useRouter();
  const colors = useTheme();
  const { width } = useWindowDimensions();
  const isNarrow = width <= Layout.narrowBreakpoint;
  const {
    draft,
    toggleDay,
    toggleTimeWindow,
    setAvailabilityFlexible,
    submitProfile,
  } = useOnboarding();
  const { refreshProfile } = useAuth();

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [queuedImages, setQueuedImages] = useState<QueuedPortfolioImage[]>([]);
  const [selectedImage, setSelectedImage] =
    useState<SelectedPortfolioImage | null>(null);
  const [imageTitle, setImageTitle] = useState("");
  const [imageDescription, setImageDescription] = useState("");

  const chooseImage = async (source: PortfolioImageSource) => {
    if (queuedImages.length >= MAX_PORTFOLIO_ITEMS) {
      setErrorMessage(
        `You can add up to ${MAX_PORTFOLIO_ITEMS} portfolio samples.`,
      );
      return;
    }
    try {
      setErrorMessage("");
      const image = await pickPortfolioImage(source, isCloudinaryPublicUploadConfigured());
      if (!image) return;
      setSelectedImage(image);
      setImageTitle(titleFromFileName(image.fileName));
      setImageDescription("");
    } catch (err: any) {
      setErrorMessage(err.message || "Unable to select this image.");
    }
  };

  const addSelectedImage = () => {
    if (!selectedImage) return;
    if (!imageTitle.trim()) {
      setErrorMessage("Add a title before adding this portfolio sample.");
      return;
    }
    setQueuedImages((current) => [
      ...current,
      {
        id: `${Date.now()}-${selectedImage.fileName}`,
        image: selectedImage,
        title: imageTitle.trim(),
        description: imageDescription.trim(),
        status: "ready",
      },
    ]);
    setSelectedImage(null);
    setImageTitle("");
    setImageDescription("");
  };

  const handleCompleteSetup = async () => {
    if (loading) return;
    setErrorMessage("");
    setLoading(true);
    try {
      if (selectedImage) {
        throw new Error(
          "Add or discard the selected photo before completing setup.",
        );
      }
      await submitProfile();
      let hasUploadFailure = false;
      const useDirectCloudinary = isCloudinaryPublicUploadConfigured();
      for (const item of queuedImages.filter(
        (image) => image.status !== "uploaded",
      )) {
        setQueuedImages((current) =>
          current.map((image) =>
            image.id === item.id
              ? { ...image, status: "uploading", error: undefined }
              : image,
          ),
        );
        try {
          if (useDirectCloudinary) {
            let uploadedAsset = item.uploadedAsset;
            if (!uploadedAsset) {
              const res = await uploadImageToCloudinary(
                item.image,
                "kayaconnect/portfolio",
              );
              uploadedAsset = {
                url: res.secure_url,
                publicId: res.public_id,
                bytes: res.bytes,
              };
              setQueuedImages((current) =>
                current.map((image) =>
                  image.id === item.id ? { ...image, uploadedAsset } : image,
                ),
              );
            }
            await usersService.saveCloudinaryPortfolio({
              url: uploadedAsset.url,
              publicId: uploadedAsset.publicId,
              size: uploadedAsset.bytes,
              title: item.title,
              description: item.description,
            });
          } else {
            await usersService.addPortfolio(
              item.image,
              item.title,
              item.description,
            );
          }
          setQueuedImages((current) =>
            current.map((image) =>
              image.id === item.id ? { ...image, status: "uploaded" } : image,
            ),
          );
        } catch (err: any) {
          hasUploadFailure = true;
          setQueuedImages((current) =>
            current.map((image) =>
              image.id === item.id
                ? {
                    ...image,
                    status: "failed",
                    error: err.message || "Upload failed",
                  }
                : image,
            ),
          );
        }
      }
      if (hasUploadFailure) {
        throw new Error(
          "Your profile was saved, but one or more photos failed to upload. Retry them below.",
        );
      }
      await refreshProfile();
      router.replace("/onboarding/complete");
    } catch (err: any) {
      setErrorMessage(
        err.message || "Failed to save profile. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      keyboardAvoiding
      header={{
        title: "KayaConnect",
        showBack: true,
        onBack: () =>
          router.canGoBack()
            ? router.back()
            : router.replace("/onboarding/step-2"),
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
                : router.replace("/onboarding/step-2")
            }
            style={styles.backButton}
          />
          <Button
            title="Finish setup"
            rightIcon="check"
            loading={loading}
            onPress={handleCompleteSetup}
            style={styles.completeButton}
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
            step={3}
            totalSteps={3}
            stepTitle="Availability & Work Samples"
            percentage={100}
          />
        </View>

        <View style={styles.heroSection}>
          <Text style={[styles.mainHeadline, { color: colors.onSurface }]}>
            Availability and samples
          </Text>
          <Text
            style={[styles.bodyDescription, { color: colors.onSurfaceVariant }]}
          >
            Set when you are available.
          </Text>
        </View>

        <Card style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardHeaderLeft}>
              <Icon name="calendar_month" size={20} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.onSurface }]}>
                Weekly Availability
              </Text>
            </View>
            <Text
              style={[
                styles.cardHeaderHint,
                { color: colors.onSurfaceVariant },
              ]}
            >
              Tap to toggle
            </Text>
          </View>
          <Text style={[styles.cardDesc, { color: colors.onSurfaceVariant }]}>
            Select available days.
          </Text>

          <View style={styles.daysGrid}>
            {DAYS_OF_WEEK.map((d) => (
              <Chip
                key={d.key}
                label={d.label}
                subLabel={d.sub}
                variant="day"
                selected={draft.availableDays.includes(d.key)}
                onPress={() => toggleDay(d.key)}
              />
            ))}
          </View>
        </Card>

        <Card style={styles.sectionCard}>
          <View style={styles.cardHeaderLeft}>
            <Icon name="schedule" size={20} color={colors.secondary} />
            <Text style={[styles.cardTitle, { color: colors.onSurface }]}>
              Available times
            </Text>
          </View>
          <Text style={[styles.cardDesc, { color: colors.onSurfaceVariant }]}>
            Select times that work for you.
          </Text>

          <View style={styles.timeWindowList}>
            <SelectionRow
              mode="checkbox"
              icon="schedule"
              title="Flexible hours"
              description="Available times can vary week to week"
              selected={draft.availabilityFlexible}
              onPress={() => setAvailabilityFlexible(!draft.availabilityFlexible)}
            />
            {TIME_WINDOWS.map((win) => (
              <SelectionRow
                key={win.id}
                mode="checkbox"
                icon={win.icon}
                title={win.title}
                description={win.hours}
                selected={draft.timeWindows.includes(win.id)}
                onPress={() => toggleTimeWindow(win.id)}
              />
            ))}
          </View>
        </Card>

        <Card style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardHeaderLeft}>
              <Icon name="photo_library" size={20} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.onSurface }]}>
                Work samples
              </Text>
            </View>
            <Badge label="Optional" variant="neutral" />
          </View>
          <Text style={[styles.cardDesc, { color: colors.onSurfaceVariant }]}>
            Optional photos of past work.
          </Text>

          <View
            style={[
              styles.uploadBox,
              {
                borderColor: colors.border,
                backgroundColor: colors.surfaceSecondary,
              },
            ]}
          >
            <View
              style={[styles.cameraBubble, { backgroundColor: colors.paidBg }]}
            >
              <Icon name="photo_camera" size={24} color={colors.paidText} />
            </View>
            <Text style={[styles.uploadHeading, { color: colors.onSurface }]}>
              Add a work sample
            </Text>
            <Text
              style={[styles.uploadSub, { color: colors.onSurfaceVariant }]}
            >
              Up to 10 MB each
            </Text>
            <View style={styles.uploadActions}>
              <Button
                title="Browse Photos"
                size="sm"
                variant="outline"
                leftIcon="add_photo_alternate"
                onPress={() => chooseImage("library")}
              />
              <Button
                title="Use Camera"
                size="sm"
                variant="outline"
                leftIcon="photo_camera"
                onPress={() => chooseImage("camera")}
              />
            </View>
          </View>

          {selectedImage ? (
            <View
              style={[
                styles.selectedImageForm,
                isNarrow && styles.selectedImageFormNarrow,
                { borderColor: colors.border, backgroundColor: colors.canvas },
              ]}
            >
              <Image
                source={{ uri: selectedImage.uri }}
                style={styles.selectedImagePreview}
              />
              <View style={styles.selectedImageFields}>
                <Input
                  label="Title"
                  value={imageTitle}
                  onChangeText={setImageTitle}
                  maxLength={100}
                />
                <Textarea
                  label="Description"
                  value={imageDescription}
                  onChangeText={setImageDescription}
                  maxLength={300}
                  rows={2}
                />
                <View style={styles.uploadActions}>
                  <Button
                    title="Cancel"
                    size="sm"
                    variant="outline"
                    onPress={() => setSelectedImage(null)}
                    style={styles.formAction}
                  />
                  <Button
                    title="Add sample"
                    size="sm"
                    onPress={addSelectedImage}
                    style={styles.formAction}
                  />
                </View>
              </View>
            </View>
          ) : null}

          <View style={styles.thumbnailsSection}>
            <Text
              style={[
                styles.thumbnailsCount,
                { color: colors.onSurfaceVariant },
              ]}
            >
              Portfolio samples ({queuedImages.length}/{MAX_PORTFOLIO_ITEMS})
            </Text>

            <View style={styles.thumbnailsGrid}>
              {queuedImages.map((item) => (
                <View
                  key={item.id}
                  style={[styles.thumbnailCard, { borderColor: colors.border }]}
                >
                  <Image
                    source={{ uri: item.image.uri }}
                    style={styles.thumbnailImg}
                  />
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${item.title}`}
                    disabled={item.status === "uploading"}
                    onPress={() =>
                      setQueuedImages((current) =>
                        current.filter((image) => image.id !== item.id),
                      )
                    }
                    style={styles.removeThumbBtn}
                  >
                    <View
                      style={[
                        styles.removeThumbPill,
                        { backgroundColor: colors.alertBg },
                      ]}
                    >
                      <Icon name="close" size={14} color={colors.alertText} />
                    </View>
                  </TouchableOpacity>
                  <View
                    style={[
                      styles.thumbLabelBadge,
                      { backgroundColor: colors.overlay },
                    ]}
                  >
                    <Text
                      style={[styles.thumbLabelText, { color: colors.onPrimary }]}
                      numberOfLines={1}
                    >
                      {item.status === "uploaded"
                        ? "Uploaded"
                        : item.status === "failed"
                          ? "Retry pending"
                          : item.title}
                    </Text>
                  </View>
                </View>
              ))}

              {queuedImages.length < MAX_PORTFOLIO_ITEMS ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Add portfolio sample"
                  activeOpacity={0.8}
                  onPress={() => chooseImage("library")}
                  style={[
                    styles.emptySlot,
                    {
                      borderColor: colors.border,
                      backgroundColor: colors.canvas,
                    },
                  ]}
                >
                  <Icon name="add" size={20} color={colors.outline} />
                  <Text
                    style={[styles.emptySlotText, { color: colors.outline }]}
                  >
                    Add
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        </Card>

        {errorMessage ? (
          <InlineBanner
            tone="error"
            message={errorMessage}
            actionLabel={
              errorMessage.includes("Open Settings")
                ? "Open Settings"
                : undefined
            }
            actionAccessibilityLabel="Open device settings to allow photo access"
            onAction={() => void openPhotoPermissionSettings()}
          />
        ) : null}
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
  sectionCard: {
    marginBottom: Spacing.md,
  },
  cardHeaderRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: Spacing.xs,
  },
  cardHeaderLeft: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.xs,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "600",
  },
  cardHeaderHint: {
    fontSize: 12,
  },
  cardDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: Spacing.md,
  },
  daysGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.xs,
  },
  timeWindowList: {
    gap: Spacing.xs + 2,
  },
  uploadBox: {
    alignItems: "center",
    borderRadius: BorderRadius.lg,
    borderStyle: "dashed",
    borderWidth: 1.5,
    justifyContent: "center",
    padding: Spacing.lg,
  },
  cameraBubble: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    height: 44,
    justifyContent: "center",
    marginBottom: Spacing.xs,
    width: 44,
  },
  uploadHeading: {
    fontSize: 14,
    fontWeight: "600",
  },
  uploadSub: {
    fontSize: 12,
    marginBottom: Spacing.sm,
    marginTop: 2,
  },
  uploadActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
    justifyContent: "center",
  },
  selectedImageForm: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    padding: Spacing.sm,
  },
  selectedImageFormNarrow: {
    alignItems: "flex-start",
    flexDirection: "column",
  },
  selectedImagePreview: {
    borderRadius: BorderRadius.sm,
    height: 88,
    width: 88,
  },
  selectedImageFields: {
    flex: 1,
    width: "100%",
  },
  formAction: {
    flex: 1,
    minWidth: 110,
  },
  thumbnailsSection: {
    marginTop: Spacing.md,
  },
  thumbnailsCount: {
    fontSize: 12,
    marginBottom: Spacing.xs,
  },
  thumbnailsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  thumbnailCard: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    height: 88,
    overflow: "hidden",
    position: "relative",
    width: 88,
  },
  thumbnailImg: {
    height: "100%",
    width: "100%",
  },
  removeThumbBtn: {
    alignItems: "flex-end",
    justifyContent: "flex-start",
    minHeight: TouchTarget.minSize,
    minWidth: TouchTarget.minSize,
    padding: 4,
    position: "absolute",
    right: 0,
    top: 0,
  },
  removeThumbPill: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    height: 24,
    justifyContent: "center",
    width: 24,
  },
  thumbLabelBadge: {
    borderRadius: 4,
    bottom: 3,
    left: 3,
    paddingHorizontal: 4,
    paddingVertical: 1,
    position: "absolute",
    right: 3,
  },
  thumbLabelText: {
    fontSize: 10,
    fontWeight: "600",
  },
  emptySlot: {
    alignItems: "center",
    borderRadius: BorderRadius.md,
    borderStyle: "dashed",
    borderWidth: 1,
    height: 88,
    justifyContent: "center",
    width: 88,
  },
  emptySlotText: {
    fontSize: 11,
    marginTop: 2,
  },
  footerRow: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  backButton: {
    flex: 1,
  },
  completeButton: {
    flex: 2,
  },
});
