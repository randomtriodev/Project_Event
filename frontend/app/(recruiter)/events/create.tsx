import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Edit2,
  Image as ImageIcon,
  LocateFixed,
  MapPin,
  Plus,
  Trash2,
  Users,
} from "lucide-react-native";
import { FormInput } from "../../../src/components/FormInput";
import { LocationPickerModal } from "../../../src/components/LocationPickerModal";
import { OsmMapView } from "../../../src/components/maps/OsmMapView";
import { COLORS, SHADOWS } from "../../../src/constants/design-tokens";
import { JobRoleBuilderModal } from "../../../src/features/recruiter/JobRoleBuilderModal";
import { useLocationDetector } from "../../../src/hooks/useLocationDetector";
import {
  eventFormSchema,
  type EventFormValues,
} from "../../../src/schemas/marketplace.schema";
import { createRecruiterEvent } from "../../../src/services/marketplace.service";
import type { CreateJobRolePayload } from "../../../src/types/marketplace.types";
import { formatInr } from "../../../src/utils/format.utils";

const CATEGORY_SUGGESTIONS = [
  "Wedding",
  "Corporate",
  "Concert",
  "Exhibition",
  "Festival",
  "Private Party",
];

export default function CreateEventScreen() {
  const router = useRouter();
  const qc = useQueryClient();

  const {
    isDetecting,
    detectionError,
    detectionNote,
    detectCurrentLocation,
    clearDetectionStatus,
  } = useLocationDetector();

  const [roles, setRoles] = useState<CreateJobRolePayload[]>([]);
  const [roleModalVisible, setRoleModalVisible] = useState(false);
  const [editingRoleIdx, setEditingRoleIdx] = useState<number | null>(null);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [coordinates, setCoordinates] = useState<{
    latitude: number | null;
    longitude: number | null;
  }>({ latitude: null, longitude: null });
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      eventName: "",
      description: "",
      eventCategory: "Wedding",
      venueName: "",
      address: "",
      city: "",
      district: "",
      eventDate: "",
      startTime: "09:00",
      endTime: "18:00",
      eventImagePath: "",
    },
  });

  const selectedCity = watch("city");
  const selectedCategory = watch("eventCategory");

  const totalRequiredWorkers = roles.reduce(
    (sum, role) => sum + role.requiredWorkers,
    0
  );

  const createMutation = useMutation({
    mutationFn: createRecruiterEvent,
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["recruiter-events"] }),
        qc.invalidateQueries({ queryKey: ["published-events"] }),
      ]);
      router.replace("/(dashboard)/recruiter");
    },
    onError: (err) => {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to save event."
      );
    },
  });

  const handleDetectLocation = async (closeModalOnSuccess = false) => {
    const detected = await detectCurrentLocation();
    if (!detected) return;

    setCoordinates({
      latitude: detected.latitude,
      longitude: detected.longitude,
    });
    if (detected.city) {
      setValue("city", detected.city, { shouldValidate: true });
    } else {
      setValue("city", detected.locationLabel.split(",")[0]?.trim() || "", {
        shouldValidate: true,
      });
    }
    if (detected.district) {
      setValue("district", detected.district);
    }
    if (!watch("address")) {
      setValue("address", detected.addressLine, { shouldValidate: true });
    }
    if (closeModalOnSuccess) {
      setLocationModalOpen(false);
    }
  };

  const handleSubmitEvent = (publishImmediately: boolean) => {
    void handleSubmit((values) => {
      if (createMutation.isPending) return;
      setSubmitError(null);

      if (publishImmediately && roles.length === 0) {
        setSubmitError(
          "Add at least one job role before publishing this event, or save it as a Draft first."
        );
        return;
      }

      createMutation.mutate({
        eventName: values.eventName.trim(),
        description: values.description?.trim() || null,
        eventCategory: values.eventCategory?.trim() || null,
        venueName: values.venueName?.trim() || null,
        address: values.address.trim(),
        city: values.city.trim(),
        district: values.district?.trim() || null,
        state: "Tamil Nadu",
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        eventDate: values.eventDate.trim(),
        startTime: values.startTime.trim(),
        endTime: values.endTime.trim(),
        eventImagePath: values.eventImagePath?.trim() || null,
        publishImmediately,
        roles,
      });
    })();
  };

  return (
    <SafeAreaView className="flex-1 bg-neutral-50" edges={["top", "bottom"]}>
      {/* Top Bar */}
      <View className="bg-white border-b border-neutral-100 px-5 py-3.5 flex-row items-center">
        <Pressable
          onPress={() => router.back()}
          className="w-10 h-10 rounded-full bg-neutral-100 items-center justify-center mr-3"
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={20} color={COLORS.neutral[800]} />
        </Pressable>
        <View className="flex-1">
          <Text className="text-xl font-bold text-neutral-950">
            Create Event
          </Text>
          <Text className="text-xs text-neutral-500">
            Add event details and staffing requirements
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          {submitError ? (
            <View className="mb-4 rounded-xl border border-red-200 bg-primary-50 p-3.5">
              <Text className="text-sm font-medium text-error">
                {submitError}
              </Text>
            </View>
          ) : null}

          {/* Event Info Card */}
          <View
            className="rounded-2xl bg-white border border-neutral-100 p-5 mb-4"
            style={SHADOWS.sm}
          >
            <Text className="text-lg font-bold text-neutral-950 mb-3">
              Event Details
            </Text>

            <Controller
              control={control}
              name="eventName"
              render={({ field: { onChange, onBlur, value } }) => (
                <FormInput
                  label="Event name"
                  placeholder="e.g. Grand Wedding Reception"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.eventName?.message}
                />
              )}
            />

            <Text className="text-sm font-semibold text-neutral-800 mb-2">
              Category
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mb-3.5"
            >
              <View className="flex-row gap-2">
                {CATEGORY_SUGGESTIONS.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => setValue("eventCategory", cat)}
                      className={`rounded-full border px-3.5 py-1.5 ${
                        active
                          ? "border-primary-500 bg-primary-500"
                          : "border-neutral-200 bg-neutral-50"
                      }`}
                    >
                      <Text
                        className={`text-sm font-medium ${
                          active ? "text-white" : "text-neutral-700"
                        }`}
                      >
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <Controller
              control={control}
              name="venueName"
              render={({ field: { onChange, onBlur, value } }) => (
                <FormInput
                  label="Venue name"
                  required={false}
                  placeholder="e.g. Raja Muthiah Hall"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.venueName?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="description"
              render={({ field: { onChange, onBlur, value } }) => (
                <FormInput
                  label="Event description"
                  required={false}
                  placeholder="Brief overview of event schedule and worker instructions"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  multiline
                  numberOfLines={3}
                  error={errors.description?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="eventImagePath"
              render={({ field: { onChange, onBlur, value } }) => (
                <FormInput
                  label="Optional event image URL"
                  required={false}
                  placeholder="https://... (optional)"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  autoCapitalize="none"
                  leftIcon={<ImageIcon size={18} color={COLORS.neutral[500]} />}
                  error={errors.eventImagePath?.message}
                />
              )}
            />
          </View>

          {/* Location & Schedule Card */}
          <View
            className="rounded-2xl bg-white border border-neutral-100 p-5 mb-4"
            style={SHADOWS.sm}
          >
            <Text className="text-lg font-bold text-neutral-950 mb-3">
              Location & Schedule
            </Text>

            <View className="flex-row gap-2.5 mb-3.5">
              <Pressable
                disabled={isDetecting}
                onPress={() => {
                  void handleDetectLocation(false);
                }}
                className="flex-1 flex-row items-center justify-center min-h-[42px] rounded-lg border border-primary-200 bg-primary-50 px-3"
              >
                {isDetecting ? (
                  <ActivityIndicator size="small" color={COLORS.primary[500]} />
                ) : (
                  <LocateFixed size={15} color={COLORS.primary[500]} />
                )}
                <Text className="ml-1.5 text-xs font-bold text-primary-600">
                  {isDetecting ? "Detecting..." : "Detect Location"}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setLocationModalOpen(true)}
                className="flex-1 flex-row items-center justify-center min-h-[42px] rounded-lg border border-neutral-200 bg-neutral-50 px-3"
              >
                <MapPin size={15} color={COLORS.neutral[700]} />
                <Text className="ml-1.5 text-xs font-bold text-neutral-800">
                  Select TN City
                </Text>
              </Pressable>
            </View>

            {detectionError ? (
              <Text className="text-xs font-medium text-error mb-2">
                {detectionError}
              </Text>
            ) : detectionNote ? (
              <Text className="text-xs text-neutral-600 mb-2">
                {detectionNote}
              </Text>
            ) : null}

            <Controller
              control={control}
              name="address"
              render={({ field: { onChange, onBlur, value } }) => (
                <FormInput
                  label="Full address"
                  placeholder="Street, area, landmark"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.address?.message}
                />
              )}
            />

            <View className="flex-row gap-3">
              <View className="flex-1">
                <Controller
                  control={control}
                  name="city"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormInput
                      label="City"
                      placeholder="e.g. Madurai"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      error={errors.city?.message}
                    />
                  )}
                />
              </View>
              <View className="flex-1">
                <Controller
                  control={control}
                  name="district"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormInput
                      label="District"
                      required={false}
                      placeholder="e.g. Virudhunagar"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      error={errors.district?.message}
                    />
                  )}
                />
              </View>
            </View>

            <View className="mb-3.5">
              <Text className="text-xs font-semibold text-neutral-600 mb-2">
                Pin or drag marker on OpenStreetMap to adjust venue coordinates
                {coordinates.latitude !== null && coordinates.longitude !== null
                  ? ` (${coordinates.latitude.toFixed(4)}, ${coordinates.longitude.toFixed(4)})`
                  : ""}
              </Text>
              <OsmMapView
                mode="picker"
                centerLat={coordinates.latitude ?? 9.9252}
                centerLng={coordinates.longitude ?? 78.1198}
                zoom={coordinates.latitude ? 14 : 7}
                height={200}
                onPickCoordinate={(lat, lng) =>
                  setCoordinates({ latitude: lat, longitude: lng })
                }
              />
            </View>

            <Controller
              control={control}
              name="eventDate"
              render={({ field: { onChange, onBlur, value } }) => (
                <FormInput
                  label="Event date"
                  placeholder="YYYY-MM-DD (e.g. 2027-02-20)"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.eventDate?.message}
                  leftIcon={<Calendar size={18} color={COLORS.neutral[500]} />}
                />
              )}
            />

            <View className="flex-row gap-3">
              <View className="flex-1">
                <Controller
                  control={control}
                  name="startTime"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormInput
                      label="Start time"
                      placeholder="09:00"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      error={errors.startTime?.message}
                      leftIcon={<Clock size={18} color={COLORS.neutral[500]} />}
                    />
                  )}
                />
              </View>
              <View className="flex-1">
                <Controller
                  control={control}
                  name="endTime"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormInput
                      label="End time"
                      placeholder="18:00"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      error={errors.endTime?.message}
                      leftIcon={<Clock size={18} color={COLORS.neutral[500]} />}
                    />
                  )}
                />
              </View>
            </View>
          </View>

          {/* Staffing Roles Builder */}
          <View
            className="rounded-2xl bg-white border border-neutral-100 p-5 mb-5"
            style={SHADOWS.sm}
          >
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-1 pr-3">
                <Text className="text-lg font-bold text-neutral-950">
                  Staffing Requirements
                </Text>
                <Text className="text-xs text-neutral-500 mt-0.5">
                  Total required workers: {totalRequiredWorkers}
                </Text>
              </View>

              <Pressable
                onPress={() => {
                  setEditingRoleIdx(null);
                  setRoleModalVisible(true);
                }}
                className="flex-row items-center rounded-xl bg-primary-50 border border-primary-200 px-3.5 py-2"
              >
                <Plus size={16} color={COLORS.primary[500]} />
                <Text className="ml-1 text-sm font-bold text-primary-600">
                  Add Role
                </Text>
              </Pressable>
            </View>

            {roles.length === 0 ? (
              <View className="rounded-xl bg-neutral-50 border border-dashed border-neutral-200 p-4 items-center">
                <Users size={22} color={COLORS.neutral[400]} />
                <Text className="text-sm font-semibold text-neutral-700 mt-2">
                  No job roles added yet
                </Text>
                <Text className="text-xs text-neutral-500 mt-0.5 text-center">
                  Add roles like Serving Staff or Decoration Workers before publishing.
                </Text>
              </View>
            ) : (
              roles.map((role, idx) => (
                <View
                  key={`${role.roleTitle}-${idx}`}
                  className="mb-2.5 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5"
                >
                  <View className="flex-row items-start justify-between">
                    <View className="flex-1 pr-3">
                      <Text className="text-base font-bold text-neutral-950">
                        {role.roleTitle}
                      </Text>
                      <Text className="text-sm text-neutral-700 mt-0.5">
                        {role.requiredWorkers} workers •{" "}
                        {formatInr(role.payAmount)} / worker
                      </Text>
                      {role.skillsRequired && role.skillsRequired.length > 0 ? (
                        <Text className="text-xs text-neutral-500 mt-1">
                          Skills: {role.skillsRequired.join(", ")}
                        </Text>
                      ) : null}
                    </View>

                    <View className="flex-row gap-2">
                      <Pressable
                        onPress={() => {
                          setEditingRoleIdx(idx);
                          setRoleModalVisible(true);
                        }}
                        className="w-8 h-8 rounded-lg bg-white border border-neutral-200 items-center justify-center"
                        accessibilityLabel={`Edit ${role.roleTitle}`}
                      >
                        <Edit2 size={14} color={COLORS.neutral[700]} />
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          setRoles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="w-8 h-8 rounded-lg bg-white border border-red-200 items-center justify-center"
                        accessibilityLabel={`Remove ${role.roleTitle}`}
                      >
                        <Trash2 size={14} color={COLORS.error} />
                      </Pressable>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>

          {/* Draft & Publish Buttons */}
          <View className="flex-row gap-3">
            <Pressable
              disabled={createMutation.isPending}
              onPress={() => handleSubmitEvent(false)}
              className="flex-1 items-center justify-center min-h-[50px] rounded-xl border border-neutral-300 bg-white px-4"
            >
              <Text className="text-base font-bold text-neutral-800">
                Save Draft
              </Text>
            </Pressable>

            <Pressable
              disabled={createMutation.isPending}
              onPress={() => handleSubmitEvent(true)}
              className={`flex-[1.3] flex-row items-center justify-center min-h-[50px] rounded-xl bg-primary-500 px-4 ${
                createMutation.isPending ? "opacity-75" : ""
              }`}
              style={SHADOWS.sm}
            >
              {createMutation.isPending ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : null}
              <Text
                className={`text-base font-bold text-white ${
                  createMutation.isPending ? "ml-2" : ""
                }`}
              >
                {createMutation.isPending ? "Saving..." : "Publish Event"}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <JobRoleBuilderModal
        visible={roleModalVisible}
        title={editingRoleIdx !== null ? "Edit Staffing Role" : "Add Staffing Role"}
        initialValues={editingRoleIdx !== null ? roles[editingRoleIdx] : null}
        onClose={() => {
          setRoleModalVisible(false);
          setEditingRoleIdx(null);
        }}
        onSave={(payload) => {
          if (editingRoleIdx !== null) {
            setRoles((prev) =>
              prev.map((item, i) => (i === editingRoleIdx ? payload : item))
            );
          } else {
            setRoles((prev) => [...prev, payload]);
          }
          setRoleModalVisible(false);
          setEditingRoleIdx(null);
        }}
      />

      <LocationPickerModal
        visible={locationModalOpen}
        selectedLocation={selectedCity}
        isDetecting={isDetecting}
        detectionError={detectionError}
        detectionNote={detectionNote}
        onClose={() => setLocationModalOpen(false)}
        onSelectLocation={(label) => {
          clearDetectionStatus();
          const [cityPart, districtPart] = label.split(",").map((s) => s.trim());
          setValue("city", cityPart || label, { shouldValidate: true });
          setValue("district", districtPart || cityPart || "");
        }}
        onDetectLocation={async () => {
          await handleDetectLocation(true);
        }}
      />
    </SafeAreaView>
  );
}
