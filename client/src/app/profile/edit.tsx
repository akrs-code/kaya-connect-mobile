/**
 * @file edit.tsx
 * @description Screen 2.2: Profile & Portfolio Edit.
 * Enables updating biography, campus service area, skills matrix, weekly schedule availability,
 * and managing portfolio work sample items with direct backend synchronization.
 */

import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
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
import { AvailabilitySlot, DayOfWeek, UpdateProfileDto } from "@/api/types";
import {
  AppShell,
  Avatar,
  Button,
  Card,
  Chip,
  ConfirmSheet,
  Icon,
  InlineBanner,
  Input,
  SelectionRow,
  Textarea,
} from "@/components/ui";
import {
  CAMPUS_ZONES,
  CUSTOM_CAMPUS_ZONE,
  normalizeCampusZone,
} from "@/constants/campus-zones";
import { BorderRadius, Layout, Spacing, TouchTarget } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";
import { openPhotoPermissionSettings } from "@/utils/photo-permission";
import {
  MAX_PORTFOLIO_ITEMS,
  pickPortfolioImage,
  PortfolioImageSource,
  SelectedPortfolioImage,
} from "@/utils/portfolio-image";

const SERVICE_AREAS = [...CAMPUS_ZONES, CUSTOM_CAMPUS_ZONE];

const DAYS: { key: DayOfWeek; label: string; sub: string }[] = [
  { key: "mon", label: "Mon", sub: "M" },
  { key: "tue", label: "Tue", sub: "T" },
  { key: "wed", label: "Wed", sub: "W" },
  { key: "thu", label: "Thu", sub: "Th" },
  { key: "fri", label: "Fri", sub: "F" },
  { key: "sat", label: "Sat", sub: "Sa" },
  { key: "sun", label: "Sun", sub: "Su" },
];

const titleFromFileName = (fileName: string) =>
  fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .trim();

const resolveServiceAreaState = (rawArea?: string) => {
  const trimmed = rawArea?.trim();
  if (!trimmed) {
    return {
      zone: CAMPUS_ZONES[0],
      custom: "",
    };
  }
  const canonical = CAMPUS_ZONES.find(
    (candidate) => normalizeCampusZone(candidate) === normalizeCampusZone(trimmed),
  );
  if (canonical) {
    return { zone: canonical, custom: "" };
  }
  return { zone: CUSTOM_CAMPUS_ZONE, custom: trimmed };
};

const hasAvailabilityWindow = (
  slots: AvailabilitySlot[] | undefined,
  startHour: string,
  fallback: boolean,
) => {
  if (!slots || slots.length === 0) return fallback;
  return slots.some((slot) => slot.from === startHour);
};

/**
 * ProfileEditScreen Component
 *
 * Provides an interactive interface for authenticated users to update their bio,
 * campus service areas, expertise tags, weekly availability schedule, and portfolio items.
 * Synchronizes directly with NestJS users API endpoints (`PUT /users/me/profile`,
 * `DELETE /users/me/portfolio/:id`).
 */
export default function ProfileEditScreen() {
  const router = useRouter();
  const { user, profile } = useAuth();

  useEffect(() => {
    if (user?.role === "admin") router.replace("/admin");
  }, [router, user?.role]);

  if (user?.role === "admin") return null;

  return <ProfileEditForm key={profile ? "loaded" : "initial"} />;
}

function ProfileEditForm() {
  const router = useRouter();
  const colors = useTheme();
  const { width } = useWindowDimensions();
  const isNarrow = width <= Layout.narrowBreakpoint;
  const { user, profile, refreshProfile } = useAuth();

  const initialArea = resolveServiceAreaState(profile?.serviceArea?.[0]);
  const [serviceArea, setServiceArea] = useState<string>(initialArea.zone);
  const [customServiceArea, setCustomServiceArea] = useState(initialArea.custom);
  const [bio, setBio] = useState(profile?.biography || "");
  const [skills, setSkills] = useState<string[]>(profile?.skills || []);
  const [newSkillInput, setNewSkillInput] = useState("");

  const initialDays = Array.from(
    new Set(profile?.availability?.map((a) => a.day) || ["mon", "wed", "fri"]),
  ) as DayOfWeek[];
  const [activeDays, setActiveDays] = useState<DayOfWeek[]>(initialDays);

  const [hasMorning, setHasMorning] = useState(() =>
    hasAvailabilityWindow(profile?.availability, "08:00", true),
  );
  const [hasAfternoon, setHasAfternoon] = useState(() =>
    hasAvailabilityWindow(profile?.availability, "12:00", true),
  );
  const [hasEvening, setHasEvening] = useState(() =>
    hasAvailabilityWindow(profile?.availability, "17:00", false),
  );
  const [availabilityFlexible, setAvailabilityFlexible] = useState(
    profile?.availabilityFlexible ?? false,
  );

  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [portfolio, setPortfolio] = useState(profile?.portfolio || []);
  const [selectedImage, setSelectedImage] =
    useState<SelectedPortfolioImage | null>(null);
  const [portfolioTitle, setPortfolioTitle] = useState("");
  const [portfolioDescription, setPortfolioDescription] = useState("");
  const [portfolioLink, setPortfolioLink] = useState("");
  const [addingPortfolioLink, setAddingPortfolioLink] = useState(false);
  const [uploadingPortfolio, setUploadingPortfolio] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [pendingAvatarUri, setPendingAvatarUri] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [deletingPortfolio, setDeletingPortfolio] = useState(false);
  const avatarPreview = pendingAvatarUri ?? user?.avatarUrl;

  const choosePortfolioImage = async (source: PortfolioImageSource) => {
    if (portfolio.length >= MAX_PORTFOLIO_ITEMS) {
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
      setPortfolioTitle(titleFromFileName(image.fileName));
      setPortfolioDescription("");
    } catch (err: any) {
      setErrorMessage(err.message || "Unable to select this image.");
    }
  };

  const uploadAvatar = async (source: PortfolioImageSource) => {
    if (uploadingAvatar) return;
    try {
      setErrorMessage("");
      const image = await pickPortfolioImage(source, isCloudinaryPublicUploadConfigured());
      if (!image) return;
      setPendingAvatarUri(image.uri);
      setUploadingAvatar(true);
      let uploaded: { avatarUrl: string };
      if (isCloudinaryPublicUploadConfigured()) {
        const cloudinaryImage = await uploadImageToCloudinary(
          image,
          "kayaconnect/avatars",
        );
        uploaded = await usersService.saveCloudinaryAvatar({
          url: cloudinaryImage.secure_url,
          publicId: cloudinaryImage.public_id,
          size: cloudinaryImage.bytes,
        });
      } else {
        uploaded = await usersService.uploadAvatar(image);
      }
      setPendingAvatarUri(uploaded.avatarUrl);
      await refreshProfile();
      setPendingAvatarUri(null);
    } catch (err: any) {
      setPendingAvatarUri(null);
      setErrorMessage(err.message || "Unable to upload your profile photo.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const uploadPortfolioImage = async () => {
    if (uploadingPortfolio) return;
    if (!selectedImage || !portfolioTitle.trim()) {
      setErrorMessage("Add a title before uploading this portfolio sample.");
      return;
    }
    setUploadingPortfolio(true);
    setErrorMessage("");
    try {
      let item;
      if (isCloudinaryPublicUploadConfigured()) {
        const cloudinaryImage = await uploadImageToCloudinary(
          selectedImage,
          "kayaconnect/portfolio",
        );
        item = await usersService.saveCloudinaryPortfolio({
          url: cloudinaryImage.secure_url,
          publicId: cloudinaryImage.public_id,
          size: cloudinaryImage.bytes,
          title: portfolioTitle.trim(),
          description: portfolioDescription.trim() || undefined,
        });
      } else {
        item = await usersService.addPortfolio(
          selectedImage,
          portfolioTitle.trim(),
          portfolioDescription.trim() || undefined,
        );
      }
      setPortfolio((current) => [...current, item]);
      setSelectedImage(null);
      setPortfolioTitle("");
      setPortfolioDescription("");
      await refreshProfile();
    } catch (err: any) {
      setErrorMessage(
        err.message || "Failed to upload portfolio sample. Please try again.",
      );
    } finally {
      setUploadingPortfolio(false);
    }
  };

  const addPortfolioLink = async () => {
    if (addingPortfolioLink || portfolio.length >= MAX_PORTFOLIO_ITEMS) return;
    const link = portfolioLink.trim();
    if (!portfolioTitle.trim()) {
      setErrorMessage("Add a title before saving this portfolio link.");
      return;
    }
    if (!link.startsWith("https://")) {
      setErrorMessage("Portfolio links must start with https://");
      return;
    }
    try {
      setAddingPortfolioLink(true);
      const item = await usersService.addPortfolioLink({
        title: portfolioTitle.trim(),
        description: portfolioDescription.trim() || undefined,
        linkUrl: link,
      });
      setPortfolio((current) => [...current, item]);
      setPortfolioLink("");
      setPortfolioTitle("");
      setPortfolioDescription("");
      await refreshProfile();
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to save portfolio link.");
    } finally {
      setAddingPortfolioLink(false);
    }
  };

  const handleAddSkill = () => {
    const trimmed = newSkillInput.trim().toLowerCase();
    if (!trimmed) return;
    if (!skills.includes(trimmed)) {
      setSkills([...skills, trimmed]);
    }
    setNewSkillInput("");
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills(skills.filter((s) => s !== skillToRemove));
  };

  const toggleDay = (day: DayOfWeek) => {
    setActiveDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  };

  const handleDeletePortfolio = (id?: string, title = "this sample") => {
    if (!id) return;
    setErrorMessage("");
    setDeleteTarget({ id, title });
  };

  const confirmDeletePortfolio = async () => {
    if (!deleteTarget || deletingPortfolio) return;
    try {
      setDeletingPortfolio(true);
      await usersService.removePortfolio(deleteTarget.id);
      setPortfolio((current) =>
        current.filter((item) => item._id !== deleteTarget.id),
      );
      setDeleteTarget(null);
      await refreshProfile();
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to remove portfolio sample");
      setDeleteTarget(null);
    } finally {
      setDeletingPortfolio(false);
    }
  };

  const handleSaveChanges = async () => {
    if (saving) return;
    setErrorMessage("");
    if (
      serviceArea === CUSTOM_CAMPUS_ZONE &&
      customServiceArea.trim().length < 2
    ) {
      setErrorMessage("Enter a custom campus zone (at least 2 characters).");
      return;
    }
    setSaving(true);
    try {
      const availabilitySlots: AvailabilitySlot[] = [];
      const windowTimes: Record<string, { from: string; to: string }> = {
        morning: { from: "08:00", to: "12:00" },
        afternoon: { from: "12:00", to: "17:00" },
        evening: { from: "17:00", to: "21:00" },
      };

      const selectedWindows = [
        ...(hasMorning ? ["morning"] : []),
        ...(hasAfternoon ? ["afternoon"] : []),
        ...(hasEvening ? ["evening"] : []),
      ];

      for (const day of activeDays) {
        for (const win of selectedWindows) {
          if (availabilitySlots.length < 14) {
            availabilitySlots.push({
              day,
              from: windowTimes[win].from,
              to: windowTimes[win].to,
            });
          }
        }
      }

      const payload: UpdateProfileDto = {
        biography: bio.trim(),
        skills: skills.map((s) => s.trim().toLowerCase()),
        serviceArea: [
          normalizeCampusZone(
            serviceArea === CUSTOM_CAMPUS_ZONE
              ? customServiceArea
              : serviceArea,
          ),
        ],
        availability: availabilitySlots,
        availabilityFlexible,
        visibility: {
          experience: true,
          availability: true,
          portfolio: true,
        },
      };

      await usersService.upsertProfile(payload);
      await refreshProfile();
      if (router.canGoBack()) router.back();
      else router.replace("/profile");
    } catch (err: any) {
      setErrorMessage(
        err.message || "Failed to save changes. Please check inputs.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (user?.role === "admin") return null;

  return (
    <AppShell
      keyboardAvoiding
      header={{
        title: "Edit Profile",
        showBack: true,
        hideProfileAvatar: true,
        onBack: () =>
          router.canGoBack() ? router.back() : router.replace("/profile"),
      }}
      footer={
        <Button
          title="Save Changes"
          rightIcon="check"
          loading={saving}
          onPress={handleSaveChanges}
        />
      }
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Card style={styles.avatarCard}>
          <View style={styles.avatarCenterCol}>
            <View style={styles.avatarWrap}>
              <Avatar name={user?.fullName} uri={avatarPreview} size={96} />
            </View>
            <Text style={[styles.avatarName, { color: colors.onSurface }]}>
              {user?.fullName}
            </Text>
            <Text style={[styles.avatarRole, { color: colors.secondary }]}>
              {user?.email || "Verified Account"}
            </Text>
            <View style={styles.avatarActions}>
              <Button
                title="Choose photo"
                size="sm"
                variant="outline"
                loading={uploadingAvatar}
                onPress={() => uploadAvatar("library")}
              />
              <Button
                title="Take photo"
                size="sm"
                variant="outline"
                disabled={uploadingAvatar}
                onPress={() => uploadAvatar("camera")}
              />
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
            style={{ marginBottom: 12 }}
          />
        ) : null}

        <Card style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <Icon name="badge" size={18} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.onSurface }]}>
              Basic Details
            </Text>
          </View>

          <Input
            label="Name"
            value={user?.fullName || ""}
            editable={false}
            leftIcon="lock"
          />

          <View style={styles.areaPickerBlock}>
            <Text style={[styles.fieldLabel, { color: colors.onSurface }]}>
              Campus Service Area
            </Text>
            <View style={styles.areaOptionsWrap}>
              {SERVICE_AREAS.map((area) => (
                <SelectionRow
                  key={area}
                  mode="radio"
                  title={area}
                  selected={serviceArea === area}
                  onPress={() => setServiceArea(area)}
                />
              ))}
              {serviceArea === CUSTOM_CAMPUS_ZONE ||
              !CAMPUS_ZONES.includes(serviceArea as any) ? (
                <Input
                  label="Area"
                  value={customServiceArea}
                  onChangeText={setCustomServiceArea}
                  placeholder="Enter campus zone"
                />
              ) : null}
            </View>
          </View>

          <Textarea
            label="Bio"
            placeholder="Brief overview of how you assist peers and local campus community..."
            maxLength={250}
            rows={3}
            value={bio}
            onChangeText={setBio}
          />
        </Card>

        <Card style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <Icon name="auto_awesome" size={18} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.onSurface }]}>
              Skills & Expertise
            </Text>
          </View>

          <View style={styles.skillInputRow}>
            <View style={styles.skillInputCol}>
              <Input
                placeholder="e.g., Python, Electronics Repair"
                leftIcon="sell"
                value={newSkillInput}
                onChangeText={setNewSkillInput}
                onSubmitEditing={handleAddSkill}
              />
            </View>
            <Button
              title="Add"
              leftIcon="add"
              size="md"
              accessibilityLabel="Add skill"
              onPress={handleAddSkill}
              style={styles.addSkillBtn}
            />
          </View>

          <View style={styles.skillsCloud}>
            {skills.map((skill) => (
              <Chip
                key={skill}
                label={skill}
                variant="tag"
                onRemove={() => handleRemoveSkill(skill)}
              />
            ))}
          </View>
        </Card>

        <Card style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <Icon name="calendar_month" size={18} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.onSurface }]}>
              Weekly Availability
            </Text>
          </View>

          <Text style={[styles.fieldLabel, { color: colors.onSurface }]}>
            Active Working Days
          </Text>
          <View style={styles.daysGrid}>
            {DAYS.map((d) => (
              <Chip
                key={d.key}
                label={d.label}
                subLabel={d.sub}
                variant="day"
                selected={activeDays.includes(d.key)}
                onPress={() => toggleDay(d.key)}
              />
            ))}
          </View>

          <Text
            style={[
              styles.fieldLabel,
              { color: colors.onSurface, marginTop: Spacing.sm },
            ]}
          >
            Time Slots Available
          </Text>
          <View style={styles.timeSlotsCol}>
            <SelectionRow
              mode="checkbox"
              title="Flexible hours"
              description="My available times can vary weekly"
              selected={availabilityFlexible}
              onPress={() =>
                setAvailabilityFlexible((previous) => !previous)
              }
            />
            <SelectionRow
              mode="checkbox"
              title="Mornings"
              description="8:00 AM – 12:00 PM"
              selected={hasMorning}
              onPress={() => setHasMorning((prev) => !prev)}
            />
            <SelectionRow
              mode="checkbox"
              title="Afternoons"
              description="12:00 PM – 5:00 PM"
              selected={hasAfternoon}
              onPress={() => setHasAfternoon((prev) => !prev)}
            />
            <SelectionRow
              mode="checkbox"
              title="Evenings"
              description="5:00 PM – 9:00 PM"
              selected={hasEvening}
              onPress={() => setHasEvening((prev) => !prev)}
            />
          </View>
        </Card>

        <Card style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <Icon name="collections" size={18} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.onSurface }]}>
              Portfolio Samples
            </Text>
          </View>

          {portfolio.length > 0 ? (
            <View style={styles.portfolioGrid}>
              {portfolio.map((item) => (
                <View
                  key={item._id}
                  style={[styles.portfolioCard, { borderColor: colors.border }]}
                >
                  {item.imageUrl ? (
                    <Image
                      source={{ uri: item.imageUrl }}
                      style={styles.portfolioImage}
                    />
                  ) : (
                    <View style={[styles.portfolioImage, styles.linkPreview]}>
                      <Icon name="link" size={24} color={colors.primary} />
                    </View>
                  )}
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${item.title}`}
                    onPress={() => handleDeletePortfolio(item._id, item.title)}
                    style={[
                      styles.deleteBtn,
                      { backgroundColor: colors.alertBg },
                    ]}
                  >
                    <Icon name="delete" size={16} color={colors.alertText} />
                  </TouchableOpacity>
                  <View style={styles.portfolioCardFooter}>
                    <Text
                      style={[
                        styles.portfolioCardTitle,
                        { color: colors.onSurface },
                      ]}
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          {portfolio.length < MAX_PORTFOLIO_ITEMS && !selectedImage ? (
            <View style={styles.portfolioActions}>
              <Button
                title="Browse Photos"
                variant="outline"
                size="sm"
                leftIcon="add_photo_alternate"
                onPress={() => choosePortfolioImage("library")}
                style={styles.portfolioAction}
              />
              <Button
                title="Use Camera"
                variant="outline"
                size="sm"
                leftIcon="photo_camera"
                onPress={() => choosePortfolioImage("camera")}
                style={styles.portfolioAction}
              />
            </View>
          ) : null}

          {portfolio.length < MAX_PORTFOLIO_ITEMS && !selectedImage ? (
            <View style={styles.linkForm}>
              <Input
                label="Title"
                value={portfolioTitle}
                onChangeText={setPortfolioTitle}
                maxLength={100}
              />
              <Input
                label="HTTPS link"
                value={portfolioLink}
                onChangeText={setPortfolioLink}
                autoCapitalize="none"
                keyboardType="url"
                placeholder="https://example.com/work"
              />
              <Textarea
                label="Description"
                value={portfolioDescription}
                onChangeText={setPortfolioDescription}
                maxLength={300}
                rows={2}
              />
              <Button
                title="Save link"
                variant="outline"
                loading={addingPortfolioLink}
                onPress={() => void addPortfolioLink()}
              />
            </View>
          ) : null}

          {selectedImage ? (
            <View
              style={[
                styles.selectedPortfolioForm,
                isNarrow && styles.selectedPortfolioFormNarrow,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.canvas,
                },
              ]}
            >
              <Image
                source={{ uri: selectedImage.uri }}
                style={styles.selectedPortfolioPreview}
              />
              <View style={styles.selectedPortfolioFields}>
                <Input
                  label="Title"
                  value={portfolioTitle}
                  onChangeText={setPortfolioTitle}
                  maxLength={100}
                />
                <Textarea
                  label="Description"
                  value={portfolioDescription}
                  onChangeText={setPortfolioDescription}
                  maxLength={300}
                  rows={2}
                />
                <View style={styles.portfolioActions}>
                  <Button
                    title="Cancel"
                    variant="outline"
                    size="sm"
                    onPress={() => setSelectedImage(null)}
                    disabled={uploadingPortfolio}
                    style={styles.portfolioAction}
                  />
                  <Button
                    title="Upload sample"
                    size="sm"
                    loading={uploadingPortfolio}
                    onPress={uploadPortfolioImage}
                    style={styles.portfolioAction}
                  />
                </View>
              </View>
            </View>
          ) : null}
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

      <ConfirmSheet
        visible={Boolean(deleteTarget)}
        title="Remove portfolio sample?"
        message={`"${deleteTarget?.title || "This photo"}" will be permanently removed from your profile.`}
        confirmLabel="Remove"
        tone="danger"
        loading={deletingPortfolio}
        onConfirm={confirmDeletePortfolio}
        onClose={() => !deletingPortfolio && setDeleteTarget(null)}
      />
    </AppShell>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.md,
  },
  avatarCard: {
    marginBottom: Spacing.md,
    paddingVertical: Spacing.md,
  },
  avatarCenterCol: {
    alignItems: "center",
  },
  avatarWrap: {
    marginBottom: Spacing.xs,
  },
  avatarActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
    justifyContent: "center",
    marginTop: Spacing.sm,
  },
  avatarName: {
    fontSize: 16,
    fontWeight: "700",
  },
  avatarRole: {
    fontSize: 13,
    marginTop: 2,
  },
  sectionCard: {
    marginBottom: Spacing.md,
  },
  cardHeaderRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: Spacing.xs,
  },
  areaPickerBlock: {
    marginBottom: Spacing.md,
  },
  areaOptionsWrap: {
    gap: Spacing.xs,
  },
  skillInputRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: Spacing.sm,
  },
  skillInputCol: {
    flex: 1,
  },
  addSkillBtn: {
    minHeight: TouchTarget.controlHeight,
  },
  skillsCloud: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: Spacing.xs,
  },
  daysGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  timeSlotsCol: {
    gap: Spacing.xs,
  },
  portfolioGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  portfolioActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  portfolioAction: {
    flex: 1,
    minWidth: 120,
  },
  selectedPortfolioForm: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    padding: Spacing.sm,
  },
  selectedPortfolioFormNarrow: {
    alignItems: "flex-start",
    flexDirection: "column",
  },
  selectedPortfolioPreview: {
    borderRadius: BorderRadius.sm,
    height: 88,
    width: 88,
  },
  selectedPortfolioFields: {
    flex: 1,
    width: "100%",
  },
  portfolioCard: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flexBasis: "47%",
    flexGrow: 1,
    overflow: "hidden",
    position: "relative",
  },
  portfolioImage: {
    height: 96,
    width: "100%",
  },
  deleteBtn: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    height: TouchTarget.minSize,
    justifyContent: "center",
    position: "absolute",
    right: 4,
    top: 4,
    width: TouchTarget.minSize,
  },
  portfolioCardFooter: {
    padding: Spacing.xs + 2,
  },
  portfolioCardTitle: {
    fontSize: 12,
    fontWeight: "600",
  },
  linkPreview: { alignItems: "center", justifyContent: "center" },
  linkForm: { gap: Spacing.sm, marginTop: Spacing.md },
});
