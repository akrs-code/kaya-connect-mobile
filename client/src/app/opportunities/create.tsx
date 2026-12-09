/**
 * @file create.tsx
 * @description Screen 4.1: Create & Edit Opportunity Form.
 * Allows campus requesters to author or edit student gigs and mutual aid drives with taxonomy classification,
 * schedule timing, compensation parameters, and skill requirements, synchronizing with `POST /opportunities`
 * and `PATCH /opportunities/:id`.
 */

import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { categoriesService, Category } from "@/api/services/categories.service";
import { opportunitiesService } from "@/api/services/opportunities.service";
import {
  Opportunity,
  OpportunityAttachment,
  OpportunityType,
} from "@/api/types";
import {
  AppShell,
  Button,
  Card,
  Chip,
  DatePickerField,
  FilterPills,
  Icon,
  InlineBanner,
  Input,
  LoadingState,
  SelectionRow,
  Textarea,
} from "@/components/ui";
import {
  CAMPUS_ZONES as STANDARD_CAMPUS_ZONES,
  CUSTOM_CAMPUS_ZONE,
  normalizeCampusZone,
} from "@/constants/campus-zones";
import { BorderRadius, Layout, Spacing, TouchTarget } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";
import {
  MAX_OPPORTUNITY_ATTACHMENTS,
  OpportunityAttachmentDraft,
  pickOpportunityAttachments,
} from "@/utils/opportunity-attachment";

const CAMPUS_ZONES = [...STANDARD_CAMPUS_ZONES, CUSTOM_CAMPUS_ZONE];

const COMMON_REQUIREMENTS = [
  "Heavy Lifting",
  "Dorm Resident",
  "Punctual",
  "Valid MSU ID",
  "Bring Tools",
  "Academic Tutor",
];

function formatFileSize(size?: number) {
  if (!size) return "Size unavailable";
  return size < 1024 * 1024
    ? `${Math.ceil(size / 1024)} KB`
    : `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function formatLocalDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

type Meridiem = "AM" | "PM";

function formatLocalTime(date: Date) {
  const hours = date.getHours();
  return {
    time: `${hours % 12 || 12}:${String(date.getMinutes()).padStart(2, "0")}`,
    period: (hours >= 12 ? "PM" : "AM") as Meridiem,
  };
}

function parseScheduleValue(
  dateValue: string,
  timeValue: string,
  period: Meridiem,
) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(dateValue) ||
    !/^(0?[1-9]|1[0-2]):[0-5]\d$/.test(timeValue)
  ) {
    return null;
  }
  const [year, month, day] = dateValue.split("-").map(Number);
  const [twelveHour, minute] = timeValue.split(":").map(Number);
  const hour = (twelveHour % 12) + (period === "PM" ? 12 : 0);
  const parsed = new Date(year, month - 1, day, hour, minute, 0, 0);
  return Number.isNaN(parsed.valueOf()) ||
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
    ? null
    : parsed;
}

function isWholeDaySchedule(start: Date, end: Date) {
  if (Number.isNaN(start.valueOf()) || Number.isNaN(end.valueOf())) return false;
  if (
    start.getHours() ||
    start.getMinutes() ||
    end.getHours() ||
    end.getMinutes()
  ) {
    return false;
  }
  const nextDay = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate() + 1,
  );
  return end.valueOf() === nextDay.valueOf();
}

/**
 * CreateOpportunityScreen Component
 *
 * Provides an authoritative creation and editing workflow for campus tasks (Screen 4.1).
 * Validates strict business rules (volunteer unpaid constraint, minimum description length,
 * schedule constraints) and synchronizes with the NestJS backend endpoints.
 */
export default function CreateOpportunityScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const colors = useTheme();
  const { width } = useWindowDimensions();
  const isNarrow = width <= Layout.narrowBreakpoint;
  const { isAuthenticated, profile } = useAuth();

  const isEditing = Boolean(id);

  const [opportunityType, setOpportunityType] =
    useState<OpportunityType>("gig");
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [customCategory, setCustomCategory] = useState("");
  const [description, setDescription] = useState("");
  const [campusZone, setCampusZone] = useState(CAMPUS_ZONES[0]);
  const [customCampusZone, setCustomCampusZone] = useState("");
  const [specificAddress, setSpecificAddress] = useState("");
  const [compensationAmount, setCompensationAmount] = useState("500");
  const [compensationUnit, setCompensationUnit] = useState<
    "per_task" | "per_hour"
  >("per_task");
  const [qualifications, setQualifications] = useState<string[]>([
    "Heavy Lifting",
  ]);
  const [newRequirement, setNewRequirement] = useState("");
  const [scheduleDate, setScheduleDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    return formatLocalDate(date);
  });
  const [endDate, setEndDate] = useState(scheduleDate);
  const [startTime, setStartTime] = useState("2:00");
  const [startPeriod, setStartPeriod] = useState<Meridiem>("PM");
  const [endTime, setEndTime] = useState("5:00");
  const [endPeriod, setEndPeriod] = useState<Meridiem>("PM");
  const [isWholeDay, setIsWholeDay] = useState(false);
  const [attachments, setAttachments] = useState<OpportunityAttachmentDraft[]>(
    [],
  );
  const [existingAttachments, setExistingAttachments] = useState<
    OpportunityAttachment[]
  >([]);
  const [createdDraftId, setCreatedDraftId] = useState<string | null>(null);
  const [isPublishedListing, setIsPublishedListing] = useState(false);

  const [loadingInitial, setLoadingInitial] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [uploadingTotal, setUploadingTotal] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/auth/login");
      return;
    }
    if (profile?.intent === "provider") {
      router.replace("/");
      return;
    }

    const loadData = async () => {
      try {
        const cats = await categoriesService.list();
        if (cats && cats.length > 0) {
          setCategories(cats);
          setCategoryId(cats[0]._id);
        }

        if (id) {
          const existing = await opportunitiesService.getOne(id);
          if (existing) {
            setIsPublishedListing(existing.status === "published");
            setExistingAttachments(existing.attachments ?? []);
            setTitle(existing.title || "");
            setDescription(existing.description || "");
            setOpportunityType(existing.opportunityType || "gig");
            if (
              typeof existing.category === "object" &&
              existing.category?._id
            ) {
              setCategoryId(existing.category._id);
            } else if (typeof existing.category === "string") {
              setCategoryId(existing.category);
            }
            setCustomCategory(existing.customCategory || "");
            if (
              typeof existing.location === "object" &&
              existing.location?.area
            ) {
              const matchedZone = STANDARD_CAMPUS_ZONES.find(
                (zone) =>
                  normalizeCampusZone(zone) ===
                  normalizeCampusZone(existing.location && typeof existing.location === "object" ? existing.location.area : ""),
              );
              if (matchedZone) {
                setCampusZone(matchedZone);
                setCustomCampusZone("");
              } else {
                setCampusZone(CUSTOM_CAMPUS_ZONE);
                setCustomCampusZone(existing.location.area);
              }
              setSpecificAddress(existing.location.address || "");
            }
            if (
              typeof existing.schedule === "object" &&
              existing.schedule?.start &&
              existing.schedule?.end
            ) {
              const start = new Date(existing.schedule.start);
              const end = new Date(existing.schedule.end);
              setScheduleDate(formatLocalDate(start));
              const wholeDay = isWholeDaySchedule(start, end);
              const inclusiveEnd = new Date(end);
              if (wholeDay) inclusiveEnd.setDate(inclusiveEnd.getDate() - 1);
              setEndDate(formatLocalDate(inclusiveEnd));
              setIsWholeDay(isWholeDaySchedule(start, end));
              const startTimeParts = formatLocalTime(start);
              const endTimeParts = formatLocalTime(end);
              setStartTime(startTimeParts.time);
              setStartPeriod(startTimeParts.period);
              setEndTime(endTimeParts.time);
              setEndPeriod(endTimeParts.period);
            }
            if (existing.compensationAmount) {
              setCompensationAmount(String(existing.compensationAmount));
            }
            if (existing.compensationUnit) {
              setCompensationUnit(existing.compensationUnit);
            }
            if (existing.qualifications && existing.qualifications.length > 0) {
              setQualifications(existing.qualifications);
            }
          }
        }
      } catch (err: any) {
        setErrorMessage(err.message || "Failed to load form data");
      } finally {
        setLoadingInitial(false);
      }
    };

    loadData();
  }, [id, isAuthenticated, profile?.intent, router]);

  const handleAddRequirement = () => {
    const trimmed = newRequirement.trim();
    if (!trimmed) return;
    if (!qualifications.includes(trimmed)) {
      setQualifications([...qualifications, trimmed]);
    }
    setNewRequirement("");
  };

  const handleRemoveRequirement = (tag: string) => {
    setQualifications(qualifications.filter((q) => q !== tag));
  };

  const handleCategoryChange = (nextCategoryId: string) => {
    setCategoryId(nextCategoryId);
    if (categories.find((category) => category._id === nextCategoryId)?.name !== "Other")
      setCustomCategory("");
  };

  const handleToggleCommonRequirement = (req: string) => {
    if (qualifications.includes(req)) {
      handleRemoveRequirement(req);
    } else {
      setQualifications([...qualifications, req]);
    }
  };

  const chooseAttachments = async () => {
    if (submitting) return;
    try {
      setErrorMessage("");
      const picked = await pickOpportunityAttachments();
      const uniquePicked = picked.filter(
        (candidate, idx, list) =>
          list.findIndex((item) => item.uri === candidate.uri) === idx &&
          !attachments.some((existing) => existing.uri === candidate.uri),
      );
      const available =
        MAX_OPPORTUNITY_ATTACHMENTS -
        attachments.length -
        existingAttachments.length;
      if (uniquePicked.length > available) {
        setErrorMessage(
          `You can attach up to ${MAX_OPPORTUNITY_ATTACHMENTS} files per listing.`,
        );
      }
      setAttachments((current) => [
        ...current,
        ...uniquePicked.slice(0, Math.max(available, 0)),
      ]);
    } catch (err: any) {
      setErrorMessage(err.message || "Unable to choose attachments.");
    }
  };

  const removeExistingAttachment = async (attachmentId?: string) => {
    const opportunityId = id ?? createdDraftId;
    if (!opportunityId || !attachmentId || submitting) return;
    try {
      await opportunitiesService.removeAttachment(opportunityId, attachmentId);
      setExistingAttachments((current) =>
        current.filter((item) => item._id !== attachmentId),
      );
    } catch (err: any) {
      setErrorMessage(err?.message || "Could not remove attachment.");
    }
  };

  const handleSave = async (publish: boolean) => {
    if (submitting || loadingInitial) return;
    setErrorMessage("");

    if (title.trim().length < 5) {
      setErrorMessage("Opportunity title must be at least 5 characters long.");
      return;
    }
    if (description.trim().length < 20) {
      setErrorMessage(
        "Description must be at least 20 characters explaining task scope.",
      );
      return;
    }
    if (!categoryId) {
      setErrorMessage("Please select a campus taxonomy category.");
      return;
    }
    const selectedCategory = categories.find(
      (category) => category._id === categoryId,
    );
    if (selectedCategory?.name === "Other" && customCategory.trim().length < 2) {
      setErrorMessage("Specify a category when selecting Other.");
      return;
    }
    if (
      campusZone === CUSTOM_CAMPUS_ZONE &&
      customCampusZone.trim().length < 2
    ) {
      setErrorMessage("Enter a custom campus zone (at least 2 characters).");
      return;
    }

    const scheduleStart = parseScheduleValue(
      scheduleDate,
      isWholeDay ? "12:00" : startTime,
      isWholeDay ? "AM" : startPeriod,
    );
    const scheduleEnd =
      isWholeDay && scheduleStart
        ? new Date(
            scheduleStart.getFullYear(),
            scheduleStart.getMonth(),
            scheduleStart.getDate() + 1,
          )
        : parseScheduleValue(endDate, endTime, endPeriod);
    if (!scheduleStart || !scheduleEnd) {
      setErrorMessage(
        "Use a valid service date and time (for example, 2026-12-01 at 2:00 PM).",
      );
      return;
    }
    if (scheduleStart <= new Date()) {
      setErrorMessage("The service start time must be in the future.");
      return;
    }
    if (scheduleEnd <= scheduleStart) {
      setErrorMessage("The service end time must be after the start time.");
      return;
    }

    const isVolunteer = opportunityType === "volunteer";
    const amountNum = parseFloat(compensationAmount) || 0;

    if (!isVolunteer && amountNum <= 0) {
      setErrorMessage(
        "Paid opportunities require an offered compensation amount.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const schedule = {
        start: scheduleStart.toISOString(),
        end: scheduleEnd.toISOString(),
      };

      const payload: any = {
        title: title.trim(),
        description: description.trim(),
        category: categoryId,
        customCategory:
          selectedCategory?.name === "Other"
            ? customCategory.trim()
            : undefined,
        opportunityType,
        location: {
          area: normalizeCampusZone(
            campusZone === CUSTOM_CAMPUS_ZONE ? customCampusZone : campusZone,
          ),
          address: specificAddress.trim() || undefined,
        },
        schedule,
        compensationType: isVolunteer ? "unpaid" : "paid",
        compensationAmount: isVolunteer ? 0 : amountNum,
        compensationUnit: isVolunteer ? undefined : compensationUnit,
        qualifications: qualifications.map((q) => q.trim().toLowerCase()),
        publish: false,
      };

      const opportunityId = id ?? createdDraftId;
      let opportunity: Opportunity;
      if (opportunityId) {
        opportunity = await opportunitiesService.update(opportunityId, payload);
      } else {
        opportunity = await opportunitiesService.create(payload);
        setCreatedDraftId(opportunity._id);
      }

      setUploadingTotal(attachments.length);
      for (let index = 0; index < attachments.length; index += 1) {
        const attachment = attachments[index];
        setUploadingCount(index + 1);
        const uploadedAttachment = await opportunitiesService.uploadAttachment(
          opportunity._id,
          attachment,
        );
        setAttachments((current) =>
          current.filter((item) => item !== attachment),
        );
        setExistingAttachments((current) => [...current, uploadedAttachment]);
      }
      if (publish) {
        await opportunitiesService.publish(opportunity._id);
      }

      router.replace("/opportunities/mine");
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to save opportunity listing.");
    } finally {
      setSubmitting(false);
      setUploadingCount(0);
      setUploadingTotal(0);
    }
  };

  const TYPE_OPTIONS: {
    type: OpportunityType;
    badge: string;
    title: string;
    desc: string;
    icon: string;
    isCivic?: boolean;
  }[] = [
    {
      type: "gig",
      badge: "Earn Cash",
      title: "Paid Gig",
      desc: "Campus labor & quick tasks",
      icon: "payments",
    },
    {
      type: "volunteer",
      badge: "Civic Aid",
      title: "Volunteer",
      desc: "Civic outreach & MSU relief",
      icon: "handshake",
      isCivic: true,
    },
    {
      type: "freelance",
      badge: "Project",
      title: "Freelance",
      desc: "Design, code & media",
      icon: "laptop_mac",
    },
    {
      type: "part_time",
      badge: "Study",
      title: "Peer Study",
      desc: "Review sessions & tutoring",
      icon: "school",
    },
  ];

  return (
    <AppShell
      keyboardAvoiding
      header={{
        title: isEditing ? "Edit Opportunity" : "Create Opportunity",
        showBack: true,
        onBack: () =>
          router.canGoBack()
            ? router.back()
            : router.replace("/opportunities/mine"),
        rightAction: (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={isPublishedListing ? "Save Changes" : "Save Draft"}
            onPress={() => handleSave(false)}
            disabled={submitting || loadingInitial}
            style={styles.draftBtn}
          >
            <Text
              style={[styles.draftBtnText, { color: colors.primaryContainer }]}
            >
              {isPublishedListing ? "Save Changes" : "Save Draft"}
            </Text>
          </TouchableOpacity>
        ),
      }}
      footer={
        <View style={styles.publishActions}>
          <Button
            title="Discard & Exit"
            variant="outline"
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.replace("/opportunities/mine")
            }
            style={styles.publishAction}
          />
          <Button
            title={isEditing ? "Update & Publish" : "Publish Listing"}
            rightIcon="arrow_forward"
            loading={submitting}
            disabled={loadingInitial}
            onPress={() => handleSave(true)}
            style={styles.publishAction}
          />
        </View>
      }
    >
      {loadingInitial ? (
        <LoadingState label="Loading task details…" mode="screen" />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.typeSection}>
            <View style={styles.typeGrid}>
              {TYPE_OPTIONS.map((item) => {
                const selected = opportunityType === item.type;
                const activeColor = item.isCivic
                  ? colors.secondary
                  : colors.primaryContainer;
                const badgeBg = item.isCivic
                  ? colors.volunteerBg
                  : item.type === "gig"
                    ? colors.paidBg
                    : colors.surfaceSecondary;
                const badgeText = item.isCivic
                  ? colors.secondary
                  : item.type === "gig"
                    ? colors.paidText
                    : colors.onSurfaceVariant;
                return (
                  <TouchableOpacity
                    key={item.type}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    activeOpacity={0.8}
                    onPress={() => setOpportunityType(item.type)}
                    style={[
                      styles.typeCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: selected ? activeColor : colors.border,
                        borderWidth: selected ? 2 : 1,
                      },
                    ]}
                  >
                    <View style={styles.typeCardTop}>
                      <View
                        style={[styles.typeBadge, { backgroundColor: badgeBg }]}
                      >
                        <Text
                          style={[styles.typeBadgeText, { color: badgeText }]}
                        >
                          {item.badge}
                        </Text>
                      </View>
                      {selected ? (
                        <Icon
                          name="check_circle"
                          size={18}
                          color={activeColor}
                          filled
                        />
                      ) : null}
                    </View>
                    <View style={styles.typeCardBottom}>
                      <View style={styles.typeLabelRow}>
                        <Icon
                          name={item.icon}
                          size={18}
                          color={
                            item.type === "gig" || item.isCivic
                              ? activeColor
                              : colors.outline
                          }
                        />
                        <Text
                          style={[styles.typeTitle, { color: colors.onSurface }]}
                        >
                          {item.title}
                        </Text>
                      </View>
                      <Text style={[styles.typeDesc, { color: colors.outline }]}>
                        {item.desc}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <Card style={styles.cardSection}>
            <View style={styles.cardHeaderRow}>
              <Text style={[styles.cardTitle, { color: colors.onSurface }]}>
                Opportunity details
              </Text>
            </View>

            <Input
              label="Title *"
              placeholder="e.g., Assistance transporting lab supplies..."
              maxLength={80}
              value={title}
              onChangeText={setTitle}
            />

            <View style={styles.fieldBlock}>
              <Text style={[styles.fieldLabel, { color: colors.onSurface }]}>
                Category Taxonomy *
              </Text>
              <FilterPills
                accessibilityLabel="Opportunity category"
                pills={categories.map((cat) => ({
                  label: cat.name,
                  value: cat._id,
                }))}
                value={categoryId}
                onChange={handleCategoryChange}
                scrollable
              />
              {categories.find((category) => category._id === categoryId)?.name ===
              "Other" ? (
                <Input
                  label="Category *"
                  subLabel="Title case"
                  placeholder="e.g., Pet Care"
                  maxLength={60}
                  value={customCategory}
                  onChangeText={setCustomCategory}
                  style={styles.customCategoryInput}
                />
              ) : null}
            </View>

            <Textarea
              label="Description *"
              placeholder="Describe what needs to be accomplished, logistics, and requirements..."
              maxLength={1000}
              rows={4}
              value={description}
              onChangeText={setDescription}
            />

            <View style={styles.attachmentBlock}>
              <View style={styles.attachmentHeader}>
                <Text style={[styles.fieldLabel, { color: colors.onSurface }]}>
                  Attachments (optional)
                </Text>
                <Text
                  style={[styles.attachmentCount, { color: colors.primary }]}
                >
                  {attachments.length + existingAttachments.length}/
                  {MAX_OPPORTUNITY_ATTACHMENTS}
                </Text>
              </View>
              <View
                style={[
                  styles.attachmentPicker,
                  {
                    backgroundColor: colors.surfaceSecondary,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.attachmentPickerCopy}>
                  <View
                    style={[
                      styles.attachmentIcon,
                      { backgroundColor: colors.backgroundSelected },
                    ]}
                  >
                    <Icon
                      name="attach_file"
                      size={18}
                      color={colors.primary}
                    />
                  </View>
                  <View style={styles.attachmentCopyText}>
                    <Text
                      style={[
                        styles.attachmentTitle,
                        { color: colors.onSurface },
                      ]}
                    >
                      Supporting files
                    </Text>
                    <Text
                      style={[
                        styles.attachmentHint,
                        { color: colors.onSurfaceVariant },
                      ]}
                    >
                      JPEG, PNG, WebP, or PDF · up to 10 MB each
                    </Text>
                  </View>
                </View>
                <Button
                  title="Choose files"
                  size="sm"
                  variant="outline"
                  leftIcon="upload_file"
                  disabled={
                    submitting ||
                    attachments.length + existingAttachments.length >=
                      MAX_OPPORTUNITY_ATTACHMENTS
                  }
                  onPress={chooseAttachments}
                />
              </View>
              {uploadingCount ? (
                <Text style={[styles.uploadProgress, { color: colors.primary }]}>
                  Uploading file {uploadingCount} of {uploadingTotal}…
                </Text>
              ) : null}
              {existingAttachments.map((attachment) => (
                <View
                  key={attachment._id ?? attachment.url}
                  style={[
                    styles.attachmentRow,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Icon
                    name={
                      attachment.mimeType === "application/pdf"
                        ? "picture_as_pdf"
                        : "image"
                    }
                    size={18}
                    color={colors.primary}
                  />
                  <View style={styles.attachmentFileCopy}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.attachmentName,
                        { color: colors.onSurface },
                      ]}
                    >
                      {attachment.fileName}
                    </Text>
                    <Text
                      style={[styles.attachmentMeta, { color: colors.outline }]}
                    >
                      {formatFileSize(attachment.size)} · uploaded
                    </Text>
                  </View>
                  <TouchableOpacity
                    disabled={submitting}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${attachment.fileName}`}
                    onPress={() => removeExistingAttachment(attachment._id)}
                    style={styles.removeAttachmentBtn}
                  >
                    <Icon name="close" size={18} color={colors.outline} />
                  </TouchableOpacity>
                </View>
              ))}
              {attachments.map((attachment, index) => (
                <View
                  key={`${attachment.uri}-${index}`}
                  style={[
                    styles.attachmentRow,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Icon
                    name={
                      attachment.mimeType === "application/pdf"
                        ? "picture_as_pdf"
                        : "image"
                    }
                    size={18}
                    color={colors.primary}
                  />
                  <View style={styles.attachmentFileCopy}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.attachmentName,
                        { color: colors.onSurface },
                      ]}
                    >
                      {attachment.name}
                    </Text>
                    <Text
                      style={[styles.attachmentMeta, { color: colors.outline }]}
                    >
                      {formatFileSize(attachment.size)} · ready to upload
                    </Text>
                  </View>
                  <TouchableOpacity
                    disabled={submitting}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${attachment.name}`}
                    onPress={() =>
                      setAttachments((current) =>
                        current.filter((_, fileIndex) => fileIndex !== index),
                      )
                    }
                    style={styles.removeAttachmentBtn}
                  >
                    <Icon name="close" size={18} color={colors.outline} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </Card>

          <Card style={styles.cardSection}>
            <View style={styles.cardHeaderRow}>
              <Text style={[styles.cardTitle, { color: colors.onSurface }]}>
                Schedule
              </Text>
            </View>
            <DatePickerField
              label="Start date *"
              value={scheduleDate}
              onChange={setScheduleDate}
              minimumDate={new Date()}
            />
            <DatePickerField
              label="End date *"
              value={endDate}
              onChange={setEndDate}
              minimumDate={new Date(scheduleDate)}
            />
            <SelectionRow
              mode="checkbox"
              title="Whole day"
              description="No specific start or end time"
              selected={isWholeDay}
              onPress={() => setIsWholeDay((current) => !current)}
              style={styles.wholeDayOption}
            />
            {!isWholeDay ? (
              <View
                style={[
                  styles.scheduleTimes,
                  isNarrow && styles.scheduleTimesNarrow,
                ]}
              >
                <View style={styles.scheduleTimeField}>
                  <Input
                    label="Start *"
                    placeholder="2:00"
                    value={startTime}
                    onChangeText={setStartTime}
                    maxLength={5}
                    keyboardType="numbers-and-punctuation"
                  />
                  <View style={styles.meridiemToggle}>
                    {(["AM", "PM"] as Meridiem[]).map((period) => (
                      <TouchableOpacity
                        key={period}
                        accessibilityRole="radio"
                        accessibilityState={{
                          selected: startPeriod === period,
                        }}
                        onPress={() => setStartPeriod(period)}
                        style={[
                          styles.meridiemButton,
                          {
                            backgroundColor:
                              startPeriod === period
                                ? colors.primaryContainer
                                : colors.surfaceSecondary,
                            borderColor:
                              startPeriod === period
                                ? colors.primaryContainer
                                : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.meridiemText,
                            {
                              color:
                                startPeriod === period
                                  ? colors.onPrimary
                                  : colors.onSurface,
                            },
                          ]}
                        >
                          {period}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                <View style={styles.scheduleTimeField}>
                  <Input
                    label="End *"
                    placeholder="5:00"
                    value={endTime}
                    onChangeText={setEndTime}
                    maxLength={5}
                    keyboardType="numbers-and-punctuation"
                  />
                  <View style={styles.meridiemToggle}>
                    {(["AM", "PM"] as Meridiem[]).map((period) => (
                      <TouchableOpacity
                        key={period}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: endPeriod === period }}
                        onPress={() => setEndPeriod(period)}
                        style={[
                          styles.meridiemButton,
                          {
                            backgroundColor:
                              endPeriod === period
                                ? colors.primaryContainer
                                : colors.surfaceSecondary,
                            borderColor:
                              endPeriod === period
                                ? colors.primaryContainer
                                : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.meridiemText,
                            {
                              color:
                                endPeriod === period
                                  ? colors.onPrimary
                                  : colors.onSurface,
                            },
                          ]}
                        >
                          {period}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            ) : null}
          </Card>

          <Card style={styles.cardSection}>
            <View style={styles.cardHeaderRow}>
              <Text style={[styles.cardTitle, { color: colors.onSurface }]}>
                Location
              </Text>
            </View>

            <View style={styles.fieldBlock}>
              <Text style={[styles.fieldLabel, { color: colors.onSurface }]}>
                Campus Service Zone *
              </Text>
              <View style={styles.zoneOptionsCol}>
                {CAMPUS_ZONES.map((zone) => (
                  <SelectionRow
                    key={zone}
                    mode="radio"
                    title={zone}
                    selected={campusZone === zone}
                    onPress={() => setCampusZone(zone)}
                  />
                ))}
                {campusZone === CUSTOM_CAMPUS_ZONE ? (
                  <Input
                    label="Area"
                    value={customCampusZone}
                    onChangeText={setCustomCampusZone}
                    placeholder="Enter campus zone"
                  />
                ) : null}
              </View>
            </View>

            <Input
              label="Landmark"
              placeholder="e.g., Boys Dorm Hall 2, 2nd Floor Room 214"
              value={specificAddress}
              onChangeText={setSpecificAddress}
            />
          </Card>

          <Card style={styles.cardSection}>
            <View style={styles.cardHeaderRow}>
              <Text style={[styles.cardTitle, { color: colors.onSurface }]}>
                Compensation
              </Text>
            </View>

            {opportunityType === "volunteer" ? (
              <InlineBanner
                tone="success"
                icon="volunteer_activism"
                message="This is a volunteer opportunity and does not include payment."
              />
            ) : (
              <View
                style={[
                  styles.compensationRow,
                  isNarrow && styles.compensationRowNarrow,
                ]}
              >
                <View style={styles.compAmountCol}>
                  <Input
                    label="Amount (₱) *"
                    placeholder="500"
                    keyboardType="numeric"
                    value={compensationAmount}
                    onChangeText={setCompensationAmount}
                  />
                </View>

                <View style={styles.compUnitCol}>
                  <Text
                    style={[styles.fieldLabel, { color: colors.onSurface }]}
                  >
                    Rate Unit
                  </Text>
                  <View style={styles.unitButtonsRow}>
                    <TouchableOpacity
                      accessibilityRole="radio"
                      accessibilityState={{
                        selected: compensationUnit === "per_task",
                      }}
                      onPress={() => setCompensationUnit("per_task")}
                      style={[
                        styles.unitBtn,
                        {
                          backgroundColor:
                            compensationUnit === "per_task"
                              ? colors.primaryContainer
                              : colors.surfaceSecondary,
                          borderColor:
                            compensationUnit === "per_task"
                              ? colors.primaryContainer
                              : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.unitBtnText,
                          {
                            color:
                              compensationUnit === "per_task"
                                ? colors.onPrimary
                                : colors.onSurface,
                          },
                        ]}
                      >
                        Per Task
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      accessibilityRole="radio"
                      accessibilityState={{
                        selected: compensationUnit === "per_hour",
                      }}
                      onPress={() => setCompensationUnit("per_hour")}
                      style={[
                        styles.unitBtn,
                        {
                          backgroundColor:
                            compensationUnit === "per_hour"
                              ? colors.primaryContainer
                              : colors.surfaceSecondary,
                          borderColor:
                            compensationUnit === "per_hour"
                              ? colors.primaryContainer
                              : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.unitBtnText,
                          {
                            color:
                              compensationUnit === "per_hour"
                                ? colors.onPrimary
                                : colors.onSurface,
                          },
                        ]}
                      >
                        Per Hour
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}
          </Card>

          <Card style={styles.cardSection}>
            <View style={styles.cardHeaderRow}>
              <Text style={[styles.cardTitle, { color: colors.onSurface }]}>
                Skills needed
              </Text>
            </View>

            <View style={styles.addTagRow}>
              <View style={styles.addTagInput}>
                <Input
                  placeholder="e.g., Heavy Lifting, Circuit Wiring"
                  value={newRequirement}
                  onChangeText={setNewRequirement}
                  onSubmitEditing={handleAddRequirement}
                />
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Add skill requirement"
                onPress={handleAddRequirement}
                style={[
                  styles.addTagBtn,
                  { backgroundColor: colors.primaryContainer },
                ]}
              >
                <Icon name="add" size={20} color={colors.onPrimary} />
              </TouchableOpacity>
            </View>

            <View style={styles.activeTagsWrap}>
              {qualifications.map((tag) => (
                <Chip
                  key={tag}
                  label={tag}
                  variant="tag"
                  onRemove={() => handleRemoveRequirement(tag)}
                />
              ))}
            </View>

            <Text style={[styles.suggestionTitle, { color: colors.outline }]}>
              Common campus criteria:
            </Text>
            <View style={styles.suggestionsWrap}>
              {COMMON_REQUIREMENTS.map((req) => (
                <Chip
                  key={req}
                  label={req}
                  selected={qualifications.includes(req)}
                  onPress={() => handleToggleCommonRequirement(req)}
                />
              ))}
            </View>
          </Card>

          {errorMessage ? (
            <InlineBanner
              tone="error"
              message={errorMessage}
              style={styles.errorBanner}
            />
          ) : null}

          <InlineBanner
            tone="success"
            icon="verified"
            title="MSU Marawi Student Honor Code"
            message="By publishing, you agree to fair peer compensation and safe campus conduct."
          />
        </ScrollView>
      )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  draftBtn: {
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
    minWidth: TouchTarget.minSize,
    paddingHorizontal: Spacing.sm,
  },
  draftBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  scrollContent: {
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.lg,
  },
  typeSection: { marginBottom: Spacing.md },
  cardHeaderRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: Spacing.sm,
  },
  typeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.xs,
  },
  typeCard: {
    borderRadius: BorderRadius.lg,
    flexBasis: "48%",
    flexGrow: 1,
    justifyContent: "space-between",
    minHeight: 104,
    padding: Spacing.sm + 2,
  },
  typeCardTop: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  typeBadge: {
    borderRadius: BorderRadius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: "700",
  },
  typeCardBottom: {
    marginTop: Spacing.xs,
  },
  typeLabelRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
  },
  typeTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  typeDesc: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  cardSection: {
    marginBottom: Spacing.md,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  fieldBlock: {
    marginBottom: Spacing.sm,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 6,
  },
  customCategoryInput: { marginTop: Spacing.sm },
  attachmentBlock: { gap: Spacing.xs, marginTop: Spacing.sm },
  attachmentHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  attachmentCount: {
    fontSize: 12,
    fontVariant: ["tabular-nums"],
    fontWeight: "700",
  },
  attachmentPicker: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    gap: Spacing.sm,
    padding: Spacing.sm,
  },
  attachmentPickerCopy: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.sm,
  },
  attachmentIcon: {
    alignItems: "center",
    borderRadius: BorderRadius.full,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  attachmentCopyText: { flex: 1, gap: 1, minWidth: 0 },
  attachmentTitle: { fontSize: 13, fontWeight: "700" },
  attachmentHint: { fontSize: 12, lineHeight: 17 },
  uploadProgress: { fontSize: 12, fontWeight: "600" },
  attachmentRow: {
    alignItems: "center",
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: Spacing.xs,
    minHeight: TouchTarget.comfortable,
    paddingLeft: Spacing.sm,
    paddingRight: Spacing.xs,
  },
  attachmentFileCopy: { flex: 1, gap: 1, minWidth: 0 },
  attachmentName: { fontSize: 13, fontWeight: "600" },
  attachmentMeta: { fontSize: 11 },
  removeAttachmentBtn: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
    minWidth: TouchTarget.minSize,
  },
  scheduleTimes: { flexDirection: "row", gap: Spacing.sm },
  scheduleTimesNarrow: { flexDirection: "column" },
  scheduleTimeField: { flex: 1 },
  wholeDayOption: { marginBottom: Spacing.sm },
  meridiemToggle: {
    flexDirection: "row",
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
    marginTop: -Spacing.xs,
  },
  meridiemButton: {
    alignItems: "center",
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: TouchTarget.minSize,
  },
  meridiemText: { fontSize: 13, fontWeight: "700" },
  zoneOptionsCol: {
    gap: Spacing.xs,
  },
  compensationRow: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  compensationRowNarrow: {
    flexDirection: "column",
  },
  compAmountCol: {
    flex: 1.2,
  },
  compUnitCol: {
    flex: 1,
  },
  unitButtonsRow: {
    flexDirection: "row",
    gap: Spacing.xs,
  },
  unitBtn: {
    alignItems: "center",
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flex: 1,
    height: TouchTarget.controlHeight,
    justifyContent: "center",
    paddingHorizontal: Spacing.xs,
  },
  unitBtnText: {
    fontSize: 12,
    fontWeight: "600",
  },
  addTagRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: Spacing.xs,
  },
  addTagInput: {
    flex: 1,
  },
  addTagBtn: {
    alignItems: "center",
    borderRadius: BorderRadius.md,
    height: TouchTarget.controlHeight,
    justifyContent: "center",
    width: TouchTarget.controlHeight,
  },
  activeTagsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    marginBottom: Spacing.sm,
    marginTop: 4,
  },
  suggestionTitle: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: Spacing.xs,
  },
  suggestionsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  errorBanner: {
    marginBottom: Spacing.sm,
  },
  publishActions: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  publishAction: {
    flex: 1,
  },
});
