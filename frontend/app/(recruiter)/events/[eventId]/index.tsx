import { useEffect, useState } from "react";
import {
  ActivityIndicator,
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
  Clock,
  Edit2,
  MapPin,
  Plus,
  Send,
  Trash2,
  Users,
  XCircle,
} from "lucide-react-native";
import { ConfirmActionModal } from "../../../../src/components/ConfirmActionModal";
import { EmptyState } from "../../../../src/components/EmptyState";
import { FormInput } from "../../../../src/components/FormInput";
import { StatusBadge } from "../../../../src/components/StatusBadge";
import { COLORS, SHADOWS } from "../../../../src/constants/design-tokens";
import { JobRoleBuilderModal } from "../../../../src/features/recruiter/JobRoleBuilderModal";
import {
  eventFormSchema,
  type EventFormValues,
} from "../../../../src/schemas/marketplace.schema";
import {
  addJobRoleToEvent,
  cancelRecruiterEvent,
  completeRecruiterEvent,
  deleteJobRole,
  fetchRecruiterEventDetail,
  publishRecruiterEvent,
  updateJobRole,
  updateRecruiterEvent,
} from "../../../../src/services/marketplace.service";
import type {
  CreateJobRolePayload,
  JobRoleItem,
} from "../../../../src/types/marketplace.types";
import {
  formatEventDate,
  formatInr,
  formatTimeShort,
} from "../../../../src/utils/format.utils";

export default function ManageRecruiterEventScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const [isEditingEvent, setIsEditingEvent] = useState(false);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<JobRoleItem | null>(null);
  const [deletingRole, setDeletingRole] = useState<JobRoleItem | null>(null);
  const [confirmCancelEvent, setConfirmCancelEvent] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);

  const {
    data: event,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["recruiter-event", eventId],
    queryFn: () => fetchRecruiterEventDetail(eventId!),
    enabled: Boolean(eventId),
  });

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
  });

  useEffect(() => {
    if (!event) return;
    reset({
      eventName: event.event_name,
      description: event.description ?? "",
      eventCategory: event.event_category ?? "",
      venueName: event.venue_name ?? "",
      address: event.address,
      city: event.city,
      district: event.district ?? "",
      eventDate: event.event_date,
      startTime: event.start_time.slice(0, 5),
      endTime: event.end_time.slice(0, 5),
      eventImagePath: event.event_image_path ?? "",
    });
  }, [event, reset]);

  const invalidateAll = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["recruiter-event", eventId] }),
      qc.invalidateQueries({ queryKey: ["recruiter-events"] }),
      qc.invalidateQueries({ queryKey: ["published-events"] }),
    ]);
  };

  const updateEventMutation = useMutation({
    mutationFn: (values: EventFormValues) =>
      updateRecruiterEvent(eventId!, {
        eventName: values.eventName.trim(),
        description: values.description?.trim() || null,
        eventCategory: values.eventCategory?.trim() || null,
        venueName: values.venueName?.trim() || null,
        address: values.address.trim(),
        city: values.city.trim(),
        district: values.district?.trim() || null,
        eventDate: values.eventDate.trim(),
        startTime: values.startTime.trim(),
        endTime: values.endTime.trim(),
        eventImagePath: values.eventImagePath?.trim() || null,
      }),
    onSuccess: async () => {
      setIsEditingEvent(false);
      setActionError(null);
      await invalidateAll();
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : "Update failed.");
    },
  });

  const publishMutation = useMutation({
    mutationFn: () => publishRecruiterEvent(eventId!),
    onSuccess: async () => {
      setActionError(null);
      await invalidateAll();
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : "Publish failed.");
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelRecruiterEvent(eventId!),
    onSuccess: async () => {
      setConfirmCancelEvent(false);
      setActionError(null);
      await invalidateAll();
    },
    onError: (err) => {
      setConfirmCancelEvent(false);
      setActionError(err instanceof Error ? err.message : "Cancel failed.");
    },
  });

  const completeMutation = useMutation({
    mutationFn: () => completeRecruiterEvent(eventId!),
    onSuccess: async () => {
      setActionError(null);
      await invalidateAll();
    },
    onError: (err) => {
      setActionError(
        err instanceof Error ? err.message : "Could not complete event."
      );
    },
  });

  const saveRoleMutation = useMutation({
    mutationFn: (payload: CreateJobRolePayload) => {
      if (editingRole) {
        return updateJobRole(editingRole.id, payload);
      }
      return addJobRoleToEvent(eventId!, payload);
    },
    onSuccess: async () => {
      setRoleModalOpen(false);
      setEditingRole(null);
      setRoleError(null);
      await invalidateAll();
    },
    onError: (err) => {
      setRoleError(err instanceof Error ? err.message : "Failed to save role.");
    },
  });

  const deleteRoleMutation = useMutation({
    mutationFn: (roleId: string) => deleteJobRole(roleId),
    onSuccess: async () => {
      setDeletingRole(null);
      setActionError(null);
      await invalidateAll();
    },
    onError: (err) => {
      setDeletingRole(null);
      setActionError(
        err instanceof Error ? err.message : "Failed to delete role."
      );
    },
  });

  const canModify =
    event?.status === "draft" || event?.status === "published";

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
        <View className="flex-1 pr-2">
          <Text className="text-xl font-bold text-neutral-950" numberOfLines={1}>
            {event?.event_name ?? "Manage Event"}
          </Text>
          <Text className="text-xs text-neutral-500">
            Edit details, staffing roles & applicants
          </Text>
        </View>
        {event ? <StatusBadge status={event.status} /> : null}
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={COLORS.primary[500]} />
        </View>
      ) : error || !event ? (
        <View className="p-5">
          <EmptyState
            icon={<Calendar size={24} color={COLORS.primary[500]} />}
            title="Unable to load event"
            description={
              error instanceof Error ? error.message : "Event not found."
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
          {actionError ? (
            <View className="mb-4 rounded-xl border border-red-200 bg-primary-50 p-3.5">
              <Text className="text-sm font-medium text-error">
                {actionError}
              </Text>
            </View>
          ) : null}

          {/* Quick Action Buttons */}
          <View className="flex-row flex-wrap gap-2 mb-4">
            <Pressable
              onPress={() =>
                router.push(
                  `/(recruiter)/events/${event.id}/applications` as never
                )
              }
              className="flex-1 min-w-[45%] flex-row items-center justify-center min-h-[44px] rounded-xl bg-primary-500 px-3"
              style={SHADOWS.sm}
            >
              <Users size={15} color={COLORS.white} />
              <Text className="ml-1.5 text-xs font-bold text-white">
                Applicants
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                router.push(
                  `/(recruiter)/events/${event.id}/attendance` as never
                )
              }
              className="flex-1 min-w-[45%] flex-row items-center justify-center min-h-[44px] rounded-xl border border-primary-200 bg-white px-3"
            >
              <Text className="text-xs font-bold text-primary-600">
                Attendance & QR
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                router.push(
                  `/(recruiter)/events/${event.id}/payments` as never
                )
              }
              className="flex-1 min-w-[45%] flex-row items-center justify-center min-h-[44px] rounded-xl border border-neutral-200 bg-white px-3"
            >
              <Text className="text-xs font-bold text-neutral-800">
                Payments
              </Text>
            </Pressable>

            {event.status === "draft" ? (
              <Pressable
                disabled={publishMutation.isPending}
                onPress={() => publishMutation.mutate()}
                className="flex-1 min-w-[45%] flex-row items-center justify-center min-h-[44px] rounded-xl bg-green-600 px-3"
              >
                <Send size={15} color={COLORS.white} />
                <Text className="ml-1.5 text-xs font-bold text-white">
                  {publishMutation.isPending ? "Publishing..." : "Publish"}
                </Text>
              </Pressable>
            ) : event.status === "published" ? (
              <>
                <Pressable
                  disabled={completeMutation.isPending}
                  onPress={() => completeMutation.mutate()}
                  className="flex-1 min-w-[45%] flex-row items-center justify-center min-h-[44px] rounded-xl bg-neutral-900 px-3"
                >
                  <Text className="text-xs font-bold text-white">
                    {completeMutation.isPending
                      ? "Completing..."
                      : "Mark Completed"}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setConfirmCancelEvent(true)}
                  className="flex-1 min-w-[45%] flex-row items-center justify-center min-h-[44px] rounded-xl border border-red-200 bg-white px-3"
                >
                  <XCircle size={15} color={COLORS.error} />
                  <Text className="ml-1.5 text-xs font-bold text-error">
                    Cancel Event
                  </Text>
                </Pressable>
              </>
            ) : null}
          </View>

          {/* Event Summary / Edit Form */}
          <View
            className="rounded-2xl bg-white border border-neutral-100 p-5 mb-4"
            style={SHADOWS.sm}
          >
            <View className="flex-row items-center justify-between mb-3">
              <Text className="text-lg font-bold text-neutral-950">
                Event Overview
              </Text>
              {canModify ? (
                <Pressable
                  onPress={() => setIsEditingEvent((prev) => !prev)}
                  className="flex-row items-center rounded-lg bg-neutral-100 px-3 py-1.5"
                >
                  <Edit2 size={14} color={COLORS.neutral[700]} />
                  <Text className="ml-1.5 text-xs font-bold text-neutral-800">
                    {isEditingEvent ? "Close Edit" : "Edit"}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {isEditingEvent ? (
              <View>
                <Controller
                  control={control}
                  name="eventName"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormInput
                      label="Event name"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      error={errors.eventName?.message}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="venueName"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormInput
                      label="Venue name"
                      required={false}
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      error={errors.venueName?.message}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="address"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormInput
                      label="Address"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      error={errors.address?.message}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="city"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormInput
                      label="City"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      error={errors.city?.message}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="eventDate"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormInput
                      label="Event date (YYYY-MM-DD)"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      error={errors.eventDate?.message}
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
                          value={value}
                          onChangeText={onChange}
                          onBlur={onBlur}
                          error={errors.startTime?.message}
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
                          value={value}
                          onChangeText={onChange}
                          onBlur={onBlur}
                          error={errors.endTime?.message}
                        />
                      )}
                    />
                  </View>
                </View>

                <Pressable
                  disabled={updateEventMutation.isPending}
                  onPress={() => {
                    void handleSubmit((v) => updateEventMutation.mutate(v))();
                  }}
                  className="mt-1 items-center justify-center min-h-[46px] rounded-xl bg-primary-500 px-4"
                >
                  <Text className="text-base font-bold text-white">
                    {updateEventMutation.isPending
                      ? "Saving..."
                      : "Save Changes"}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View className="gap-2">
                <View className="flex-row items-center">
                  <Calendar size={15} color={COLORS.primary[500]} />
                  <Text className="ml-2 text-sm font-medium text-neutral-800">
                    {formatEventDate(event.event_date)}
                  </Text>
                  <Clock
                    size={15}
                    color={COLORS.primary[500]}
                    style={{ marginLeft: 14 }}
                  />
                  <Text className="ml-1.5 text-sm font-medium text-neutral-800">
                    {formatTimeShort(event.start_time)} –{" "}
                    {formatTimeShort(event.end_time)}
                  </Text>
                </View>
                <View className="flex-row items-start">
                  <MapPin
                    size={15}
                    color={COLORS.primary[500]}
                    style={{ marginTop: 2 }}
                  />
                  <Text className="ml-2 flex-1 text-sm text-neutral-700">
                    {event.venue_name ? `${event.venue_name}, ` : ""}
                    {event.address}, {event.city}
                  </Text>
                </View>
                {event.description ? (
                  <Text className="text-sm text-neutral-600 mt-1 leading-5">
                    {event.description}
                  </Text>
                ) : null}
              </View>
            )}
          </View>

          {/* Job Roles Section */}
          <View
            className="rounded-2xl bg-white border border-neutral-100 p-5"
            style={SHADOWS.sm}
          >
            <View className="flex-row items-center justify-between mb-3">
              <View>
                <Text className="text-lg font-bold text-neutral-950">
                  Job Roles ({event.job_roles.length})
                </Text>
                <Text className="text-xs text-neutral-500">
                  Total required:{" "}
                  {event.job_roles.reduce(
                    (s, r) => s + r.required_workers,
                    0
                  )}{" "}
                  workers
                </Text>
              </View>

              {canModify ? (
                <Pressable
                  onPress={() => {
                    setEditingRole(null);
                    setRoleError(null);
                    setRoleModalOpen(true);
                  }}
                  className="flex-row items-center rounded-xl bg-primary-50 border border-primary-200 px-3 py-2"
                >
                  <Plus size={15} color={COLORS.primary[500]} />
                  <Text className="ml-1 text-xs font-bold text-primary-600">
                    Add Role
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {event.job_roles.map((role) => (
              <View
                key={role.id}
                className="mb-2.5 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5"
              >
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-base font-bold text-neutral-950">
                      {role.role_title}
                    </Text>
                    <Text className="text-sm text-neutral-700 mt-0.5">
                      {formatInr(role.pay_amount)} • {role.approved_count} /{" "}
                      {role.required_workers} approved
                    </Text>
                    {role.skills_required.length > 0 ? (
                      <Text className="text-xs text-neutral-500 mt-1">
                        Skills: {role.skills_required.join(", ")}
                      </Text>
                    ) : null}
                  </View>

                  {canModify ? (
                    <View className="flex-row gap-2">
                      <Pressable
                        onPress={() => {
                          setEditingRole(role);
                          setRoleError(null);
                          setRoleModalOpen(true);
                        }}
                        className="w-8 h-8 rounded-lg bg-white border border-neutral-200 items-center justify-center"
                      >
                        <Edit2 size={14} color={COLORS.neutral[700]} />
                      </Pressable>
                      <Pressable
                        onPress={() => setDeletingRole(role)}
                        className="w-8 h-8 rounded-lg bg-white border border-red-200 items-center justify-center"
                      >
                        <Trash2 size={14} color={COLORS.error} />
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      )}

      <JobRoleBuilderModal
        visible={roleModalOpen}
        title={editingRole ? "Edit Job Role" : "Add Job Role"}
        initialValues={
          editingRole
            ? {
                roleTitle: editingRole.role_title,
                roleDescription: editingRole.role_description,
                requiredWorkers: editingRole.required_workers,
                payAmount: editingRole.pay_amount,
                skillsRequired: editingRole.skills_required,
              }
            : null
        }
        isSaving={saveRoleMutation.isPending}
        serverError={roleError}
        onClose={() => {
          setRoleModalOpen(false);
          setEditingRole(null);
        }}
        onSave={async (payload) => {
          await saveRoleMutation.mutateAsync(payload);
        }}
      />

      <ConfirmActionModal
        visible={Boolean(deletingRole)}
        title="Delete Job Role?"
        message={`Remove "${deletingRole?.role_title}" from this event? Roles with existing applications cannot be deleted.`}
        confirmLabel="Delete"
        destructive
        isLoading={deleteRoleMutation.isPending}
        onCancel={() => setDeletingRole(null)}
        onConfirm={() => {
          if (deletingRole) deleteRoleMutation.mutate(deletingRole.id);
        }}
      />

      <ConfirmActionModal
        visible={confirmCancelEvent}
        title="Cancel Published Event?"
        message="This will stop new worker applications while preserving existing application history."
        confirmLabel="Cancel Event"
        destructive
        isLoading={cancelMutation.isPending}
        onCancel={() => setConfirmCancelEvent(false)}
        onConfirm={() => cancelMutation.mutate()}
      />
    </SafeAreaView>
  );
}
