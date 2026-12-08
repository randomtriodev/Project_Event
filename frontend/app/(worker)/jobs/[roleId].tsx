import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  IndianRupee,
  LocateFixed,
  MapPin,
  Users,
  X,
} from "lucide-react-native";
import { EmptyState } from "../../../src/components/EmptyState";
import { FormInput } from "../../../src/components/FormInput";
import { OsmMapView } from "../../../src/components/maps/OsmMapView";
import { StatusBadge } from "../../../src/components/StatusBadge";
import { COLORS, SHADOWS } from "../../../src/constants/design-tokens";
import { useLocationDetector } from "../../../src/hooks/useLocationDetector";
import {
  applicationMessageSchema,
  type ApplicationMessageValues,
} from "../../../src/schemas/marketplace.schema";
import {
  fetchPublishedJobRoleDetail,
  fetchWorkerApplications,
  submitJobApplication,
} from "../../../src/services/marketplace.service";
import {
  buildGoogleMapsUrl,
  calculateDistanceKm,
  formatEventDate,
  formatInr,
  formatTimeShort,
} from "../../../src/utils/format.utils";

export default function JobDetailsScreen() {
  const { roleId } = useLocalSearchParams<{ roleId: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { isDetecting, detectCurrentLocation } = useLocationDetector();

  const [applyModalVisible, setApplyModalVisible] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applySuccess, setApplySuccess] = useState(false);
  const [workerCoords, setWorkerCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  const {
    data: job,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["job-detail", roleId],
    queryFn: () => fetchPublishedJobRoleDetail(roleId!),
    enabled: Boolean(roleId),
  });

  const { data: myApps = [] } = useQuery({
    queryKey: ["worker-applications"],
    queryFn: fetchWorkerApplications,
  });

  const existingApplication = myApps.find((app) => app.job_role_id === roleId);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ApplicationMessageValues>({
    resolver: zodResolver(applicationMessageSchema),
    defaultValues: { applicationMessage: "" },
  });

  const applyMutation = useMutation({
    mutationFn: (message?: string) => submitJobApplication(roleId!, message),
    onSuccess: async () => {
      setApplyModalVisible(false);
      setApplyError(null);
      setApplySuccess(true);
      reset({ applicationMessage: "" });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["worker-applications"] }),
        qc.invalidateQueries({ queryKey: ["published-events"] }),
        qc.invalidateQueries({ queryKey: ["job-detail", roleId] }),
      ]);
    },
    onError: (err) => {
      setApplyError(
        err instanceof Error ? err.message : "Failed to submit application."
      );
    },
  });

  const distanceKm =
    workerCoords &&
    job?.event.latitude !== null &&
    job?.event.latitude !== undefined &&
    job?.event.longitude !== null &&
    job?.event.longitude !== undefined
      ? calculateDistanceKm(
          workerCoords.lat,
          workerCoords.lng,
          job.event.latitude,
          job.event.longitude
        )
      : null;

  const handleMeasureDistance = async () => {
    const detected = await detectCurrentLocation();
    if (detected) {
      setWorkerCoords({ lat: detected.latitude, lng: detected.longitude });
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-neutral-50" edges={["top", "bottom"]}>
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
          <Text className="text-xl font-bold text-neutral-950" numberOfLines={1}>
            Job Details
          </Text>
          <Text className="text-xs text-neutral-500">
            Review event shift, map & staffing details
          </Text>
        </View>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={COLORS.primary[500]} />
        </View>
      ) : error || !job ? (
        <View className="p-5">
          <EmptyState
            icon={<Users size={24} color={COLORS.primary[500]} />}
            title="Job not available"
            description={
              error instanceof Error
                ? error.message
                : "This job may have been cancelled or unpublished."
            }
            actionLabel="Retry"
            onAction={() => {
              void refetch();
            }}
          />
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        >
          {applySuccess ? (
            <View className="mb-4 flex-row items-center rounded-xl border border-green-200 bg-green-50 p-3.5">
              <CheckCircle2 size={18} color="#15803d" />
              <Text className="ml-2.5 flex-1 text-sm font-semibold text-green-800">
                Application submitted! You will receive a 5-minute offer to confirm once approved.
              </Text>
            </View>
          ) : null}

          {/* Role Hero Card */}
          <View
            className="rounded-2xl bg-white border border-neutral-100 p-5 mb-4"
            style={SHADOWS.sm}
          >
            <Text className="text-xs font-bold uppercase tracking-wider text-primary-500">
              {job.event.event_name}
            </Text>
            <Text className="text-2xl font-bold text-neutral-950 mt-1">
              {job.role_title}
            </Text>

            <View className="flex-row items-center mt-3 gap-4 flex-wrap">
              <View className="flex-row items-center rounded-lg bg-primary-50 px-3 py-1.5">
                <IndianRupee size={15} color={COLORS.primary[600]} />
                <Text className="ml-1 text-base font-bold text-primary-700">
                  {formatInr(job.pay_amount)} / shift
                </Text>
              </View>

              <View className="flex-row items-center">
                <Users size={16} color={COLORS.neutral[600]} />
                <Text className="ml-1.5 text-sm font-semibold text-neutral-700">
                  {job.approved_count} reserved • {job.remaining_vacancies} of{" "}
                  {job.required_workers} open
                </Text>
              </View>
            </View>

            {job.role_description ? (
              <Text className="mt-3.5 text-sm text-neutral-700 leading-5">
                {job.role_description}
              </Text>
            ) : null}

            {job.skills_required.length > 0 ? (
              <View className="mt-4">
                <Text className="text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2">
                  Required Skills
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {job.skills_required.map((skill) => (
                    <View
                      key={skill}
                      className="rounded-full bg-neutral-100 px-3 py-1"
                    >
                      <Text className="text-xs font-semibold text-neutral-800">
                        {skill}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </View>

          {/* Schedule, Map Preview & Directions */}
          <View
            className="rounded-2xl bg-white border border-neutral-100 p-5 mb-5"
            style={SHADOWS.sm}
          >
            <Text className="text-lg font-bold text-neutral-950 mb-3">
              Event Schedule & Location
            </Text>

            <View className="gap-2.5 mb-4">
              <View className="flex-row items-center">
                <Calendar size={16} color={COLORS.primary[500]} />
                <Text className="ml-2.5 text-base font-medium text-neutral-800">
                  {formatEventDate(job.event.event_date)}
                </Text>
              </View>

              <View className="flex-row items-center">
                <Clock size={16} color={COLORS.primary[500]} />
                <Text className="ml-2.5 text-base font-medium text-neutral-800">
                  {formatTimeShort(job.event.start_time)} –{" "}
                  {formatTimeShort(job.event.end_time)}
                </Text>
              </View>

              <View className="flex-row items-start">
                <MapPin
                  size={16}
                  color={COLORS.primary[500]}
                  style={{ marginTop: 2 }}
                />
                <View className="ml-2.5 flex-1">
                  {job.event.venue_name ? (
                    <Text className="text-base font-semibold text-neutral-900">
                      {job.event.venue_name}
                    </Text>
                  ) : null}
                  <Text className="text-sm text-neutral-700">
                    {job.event.address}, {job.event.city}
                    {job.event.district ? `, ${job.event.district}` : ""}
                  </Text>
                  {distanceKm !== null ? (
                    <Text className="text-xs font-bold text-primary-600 mt-1">
                      Approx. {distanceKm} km from your current location
                    </Text>
                  ) : null}
                </View>
              </View>
            </View>

            {job.event.latitude !== null && job.event.longitude !== null ? (
              <View className="mb-3">
                <OsmMapView
                  mode="preview"
                  centerLat={job.event.latitude}
                  centerLng={job.event.longitude}
                  zoom={14}
                  height={210}
                  markers={[
                    {
                      id: job.event.id,
                      title: job.event.venue_name || job.event.event_name,
                      subtitle: job.event.address,
                      latitude: job.event.latitude,
                      longitude: job.event.longitude,
                    },
                  ]}
                />
              </View>
            ) : null}

            <View className="flex-row gap-2.5">
              {job.event.latitude !== null &&
              job.event.longitude !== null &&
              distanceKm === null ? (
                <Pressable
                  disabled={isDetecting}
                  onPress={() => {
                    void handleMeasureDistance();
                  }}
                  className="flex-1 flex-row items-center justify-center min-h-[44px] rounded-xl border border-primary-200 bg-primary-50 px-3"
                >
                  <LocateFixed size={15} color={COLORS.primary[500]} />
                  <Text className="ml-1.5 text-xs font-bold text-primary-600">
                    {isDetecting ? "Locating..." : "Check Distance"}
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => {
                  const url = buildGoogleMapsUrl({
                    latitude: job.event.latitude,
                    longitude: job.event.longitude,
                    address: job.event.address,
                    city: job.event.city,
                  });
                  void Linking.openURL(url);
                }}
                className="flex-1 flex-row items-center justify-center min-h-[44px] rounded-xl border border-neutral-200 bg-neutral-50 px-3"
              >
                <ExternalLink size={15} color={COLORS.primary[500]} />
                <Text className="ml-1.5 text-xs font-bold text-neutral-800">
                  Get Directions
                </Text>
              </Pressable>
            </View>
          </View>

          {existingApplication ? (
            <View
              className="rounded-2xl bg-white border border-neutral-200 p-4 flex-row items-center justify-between"
              style={SHADOWS.sm}
            >
              <View className="flex-1 pr-3">
                <Text className="text-sm font-bold text-neutral-950">
                  Application Submitted
                </Text>
                <Text className="text-xs text-neutral-500 mt-0.5">
                  Applied on{" "}
                  {new Date(existingApplication.applied_at).toLocaleDateString(
                    "en-IN"
                  )}
                </Text>
              </View>
              <StatusBadge status={existingApplication.status} />
            </View>
          ) : (
            <Pressable
              disabled={job.remaining_vacancies <= 0}
              onPress={() => {
                setApplyError(null);
                setApplyModalVisible(true);
              }}
              className={`items-center justify-center min-h-[52px] rounded-xl bg-primary-500 px-5 ${
                job.remaining_vacancies <= 0 ? "opacity-50" : ""
              }`}
              style={SHADOWS.sm}
            >
              <Text className="text-base font-bold text-white">
                {job.remaining_vacancies > 0 ? "Apply Now" : "Positions Filled"}
              </Text>
            </Pressable>
          )}
        </ScrollView>
      )}

      <Modal
        visible={applyModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!applyMutation.isPending) setApplyModalVisible(false);
        }}
      >
        <KeyboardAvoidingView
          className="flex-1 justify-end bg-black/50"
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View
            className="rounded-t-3xl bg-white px-5 pt-4 pb-6"
            style={SHADOWS.lg}
          >
            <View className="flex-row items-center justify-between pb-3 border-b border-neutral-100">
              <Text className="text-xl font-bold text-neutral-950">
                Confirm Application
              </Text>
              <Pressable
                disabled={applyMutation.isPending}
                onPress={() => setApplyModalVisible(false)}
                className="w-9 h-9 rounded-full bg-neutral-100 items-center justify-center"
              >
                <X size={18} color={COLORS.neutral[700]} />
              </Pressable>
            </View>

            <Text className="text-sm text-neutral-600 mt-3 mb-3">
              Applying for <Text className="font-bold">{job?.role_title}</Text>{" "}
              at <Text className="font-bold">{job?.event.event_name}</Text>.
            </Text>

            {applyError ? (
              <View className="mb-3 rounded-lg border border-red-200 bg-primary-50 p-3">
                <Text className="text-sm font-medium text-error">
                  {applyError}
                </Text>
              </View>
            ) : null}

            <Controller
              control={control}
              name="applicationMessage"
              render={({ field: { onChange, onBlur, value } }) => (
                <FormInput
                  label="Short message (optional)"
                  required={false}
                  placeholder="Mention relevant event experience..."
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  multiline
                  numberOfLines={3}
                  error={errors.applicationMessage?.message}
                  editable={!applyMutation.isPending}
                />
              )}
            />

            <Pressable
              disabled={applyMutation.isPending}
              onPress={() => {
                void handleSubmit((v) =>
                  applyMutation.mutate(v.applicationMessage)
                )();
              }}
              className={`mt-2 flex-row items-center justify-center min-h-[48px] rounded-xl bg-primary-500 px-5 ${
                applyMutation.isPending ? "opacity-75" : ""
              }`}
            >
              {applyMutation.isPending ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : null}
              <Text
                className={`text-base font-bold text-white ${
                  applyMutation.isPending ? "ml-2" : ""
                }`}
              >
                {applyMutation.isPending
                  ? "Submitting..."
                  : "Submit Application"}
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
