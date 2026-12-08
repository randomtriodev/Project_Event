import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import {
  ArrowLeft,
  Check,
  MapPin,
  MessageSquare,
  User,
  Users,
  X,
} from "lucide-react-native";
import { ConfirmActionModal } from "../../components/ConfirmActionModal";
import { EmptyState } from "../../components/EmptyState";
import { StatusBadge } from "../../components/StatusBadge";
import { COLORS, SHADOWS } from "../../constants/design-tokens";
import {
  approveApplication,
  fetchRecruiterApplications,
  rejectApplication,
} from "../../services/marketplace.service";
import type { RecruiterApplicantItem } from "../../types/marketplace.types";
import { formatEventDate, formatInr } from "../../utils/format.utils";

interface RecruiterApplicationsViewProps {
  eventId?: string;
}

const STATUS_FILTERS: ReadonlyArray<{
  key: "all" | "pending" | "approved" | "rejected";
  label: string;
}> = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

export function RecruiterApplicationsView({
  eventId,
}: RecruiterApplicationsViewProps) {
  const router = useRouter();
  const qc = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "approved" | "rejected"
  >("all");
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [pendingDecision, setPendingDecision] = useState<{
    applicant: RecruiterApplicantItem;
    roleTitle: string;
    action: "approve" | "reject";
  } | null>(null);

  const queryKey = ["recruiter-applications", eventId ?? "all", statusFilter];
  const {
    data: groups = [],
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useQuery({
    queryKey,
    queryFn: () =>
      fetchRecruiterApplications({
        eventId,
        status: statusFilter === "all" ? undefined : statusFilter,
      }),
  });

  const decisionMutation = useMutation({
    mutationFn: async (params: {
      applicationId: string;
      action: "approve" | "reject";
    }) => {
      if (params.action === "approve") {
        return approveApplication(params.applicationId);
      }
      return rejectApplication(params.applicationId);
    },
    onSuccess: async () => {
      setPendingDecision(null);
      setDecisionError(null);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["recruiter-applications"] }),
        qc.invalidateQueries({ queryKey: ["recruiter-events"] }),
        qc.invalidateQueries({ queryKey: ["published-events"] }),
      ]);
    },
    onError: (err) => {
      setPendingDecision(null);
      setDecisionError(
        err instanceof Error
          ? err.message
          : "Unable to process application decision."
      );
    },
  });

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
            Applications Review
          </Text>
          <Text className="text-xs text-neutral-500">
            {eventId
              ? "Applicants grouped by role for this event"
              : "All applicants across your events"}
          </Text>
        </View>
      </View>

      {/* Filter Pills */}
      <View className="bg-white border-b border-neutral-100 px-5 py-3">
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-2">
            {STATUS_FILTERS.map((f) => {
              const active = statusFilter === f.key;
              return (
                <Pressable
                  key={f.key}
                  onPress={() => setStatusFilter(f.key)}
                  className={`rounded-full border px-4 py-1.5 ${
                    active
                      ? "border-primary-500 bg-primary-500"
                      : "border-neutral-200 bg-neutral-50"
                  }`}
                >
                  <Text
                    className={`text-sm font-semibold ${
                      active ? "text-white" : "text-neutral-700"
                    }`}
                  >
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 20, paddingBottom: 36 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            tintColor={COLORS.primary[500]}
          />
        }
      >
        {decisionError ? (
          <View className="mb-4 rounded-xl border border-red-200 bg-primary-50 p-3.5">
            <Text className="text-sm font-medium text-error">
              {decisionError}
            </Text>
          </View>
        ) : null}

        {isLoading ? (
          <View className="py-16 items-center">
            <ActivityIndicator size="large" color={COLORS.primary[500]} />
            <Text className="mt-3 text-sm text-neutral-600">
              Loading applicants...
            </Text>
          </View>
        ) : error ? (
          <EmptyState
            icon={<Users size={24} color={COLORS.primary[500]} />}
            title="Could not load applications"
            description={
              error instanceof Error ? error.message : "Please try again."
            }
            actionLabel="Retry"
            onAction={() => {
              void refetch();
            }}
          />
        ) : groups.length === 0 ? (
          <EmptyState
            icon={<Users size={24} color={COLORS.primary[500]} />}
            title="No applications yet"
            description="Workers who apply to your published job roles will appear here grouped by role."
          />
        ) : (
          groups.map((group) => (
            <View key={group.job_role_id} className="mb-6">
              {/* Role Group Header */}
              <View
                className="rounded-xl bg-white border border-neutral-100 p-4 mb-3"
                style={SHADOWS.sm}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-xs font-bold uppercase tracking-wider text-primary-500">
                      {group.event_name} • {formatEventDate(group.event_date)}
                    </Text>
                    <Text className="text-lg font-bold text-neutral-950 mt-0.5">
                      {group.role_title}
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-base font-bold text-neutral-950">
                      {formatInr(group.pay_amount)}
                    </Text>
                    <Text className="text-xs font-semibold text-neutral-600">
                      {group.approved_count} / {group.required_workers} approved
                    </Text>
                  </View>
                </View>
              </View>

              {/* Applicants inside this role */}
              {group.applicants.map((applicant) => {
                const isPending = applicant.status === "pending";
                const isFull = group.approved_count >= group.required_workers;

                return (
                  <View
                    key={applicant.application_id}
                    className="rounded-xl bg-white border border-neutral-100 p-4 mb-2.5"
                    style={SHADOWS.sm}
                  >
                    <View className="flex-row items-start justify-between">
                      <View className="flex-row items-center flex-1 pr-3">
                        <View className="w-10 h-10 rounded-full bg-primary-50 items-center justify-center mr-3">
                          <User size={18} color={COLORS.primary[500]} />
                        </View>
                        <View className="flex-1">
                          <Text className="text-base font-bold text-neutral-950">
                            {applicant.worker_name}
                          </Text>
                          <View className="flex-row items-center mt-0.5 flex-wrap gap-2">
                            <View className="flex-row items-center">
                              <MapPin size={13} color={COLORS.neutral[500]} />
                              <Text className="ml-1 text-xs text-neutral-600">
                                {applicant.worker_location}
                              </Text>
                            </View>
                            <Text className="text-xs text-neutral-500">
                              • Age {applicant.worker_age}
                            </Text>
                          </View>
                        </View>
                      </View>

                      <StatusBadge status={applicant.status} />
                    </View>

                    <Text className="text-xs text-neutral-500 mt-2.5">
                      Applied on{" "}
                      {new Date(applicant.applied_at).toLocaleDateString(
                        "en-IN",
                        {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        }
                      )}
                    </Text>

                    {applicant.application_message ? (
                      <View className="mt-2.5 flex-row items-start rounded-lg bg-neutral-50 p-3">
                        <MessageSquare
                          size={14}
                          color={COLORS.neutral[500]}
                          style={{ marginTop: 2 }}
                        />
                        <Text className="ml-2 flex-1 text-sm text-neutral-700 leading-5">
                          {applicant.application_message}
                        </Text>
                      </View>
                    ) : null}

                    {isPending ? (
                      <View className="mt-3.5 flex-row gap-2.5">
                        <Pressable
                          disabled={decisionMutation.isPending}
                          onPress={() =>
                            setPendingDecision({
                              applicant,
                              roleTitle: group.role_title,
                              action: "reject",
                            })
                          }
                          className="flex-1 flex-row items-center justify-center min-h-[42px] rounded-xl border border-neutral-200 bg-neutral-50 px-3"
                          accessibilityRole="button"
                          accessibilityLabel={`Reject ${applicant.worker_name}`}
                        >
                          <X size={16} color={COLORS.neutral[700]} />
                          <Text className="ml-1.5 text-sm font-bold text-neutral-800">
                            Reject
                          </Text>
                        </Pressable>

                        <Pressable
                          disabled={decisionMutation.isPending || isFull}
                          onPress={() =>
                            setPendingDecision({
                              applicant,
                              roleTitle: group.role_title,
                              action: "approve",
                            })
                          }
                          className={`flex-1 flex-row items-center justify-center min-h-[42px] rounded-xl bg-primary-500 px-3 ${
                            isFull ? "opacity-50" : ""
                          }`}
                          accessibilityRole="button"
                          accessibilityLabel={`Approve ${applicant.worker_name}`}
                        >
                          <Check size={16} color={COLORS.white} />
                          <Text className="ml-1.5 text-sm font-bold text-white">
                            {isFull ? "Role Full" : "Approve"}
                          </Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>

      <ConfirmActionModal
        visible={Boolean(pendingDecision)}
        title={
          pendingDecision?.action === "approve"
            ? "Approve Applicant?"
            : "Reject Applicant?"
        }
        message={
          pendingDecision
            ? pendingDecision.action === "approve"
              ? `Confirm approving ${pendingDecision.applicant.worker_name} for ${pendingDecision.roleTitle}? This occupies 1 vacancy.`
              : `Confirm rejecting ${pendingDecision.applicant.worker_name} for ${pendingDecision.roleTitle}?`
            : ""
        }
        confirmLabel={
          pendingDecision?.action === "approve" ? "Approve" : "Reject"
        }
        destructive={pendingDecision?.action === "reject"}
        isLoading={decisionMutation.isPending}
        onCancel={() => setPendingDecision(null)}
        onConfirm={() => {
          if (!pendingDecision) return;
          decisionMutation.mutate({
            applicationId: pendingDecision.applicant.application_id,
            action: pendingDecision.action,
          });
        }}
      />
    </SafeAreaView>
  );
}
