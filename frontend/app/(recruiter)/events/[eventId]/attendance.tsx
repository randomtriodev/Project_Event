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
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, CheckCircle2, QrCode, Star, User, XCircle } from "lucide-react-native";
import { EmptyState } from "../../../../src/components/EmptyState";
import { FormInput } from "../../../../src/components/FormInput";
import { QrCodeSvg } from "../../../../src/components/QrCodeSvg";
import { ReviewModal } from "../../../../src/components/ReviewModal";
import { StatusBadge } from "../../../../src/components/StatusBadge";
import { COLORS, SHADOWS } from "../../../../src/constants/design-tokens";
import {
  fetchRecruiterEventAttendance,
  generateEventCheckinToken,
  markRecruiterAttendance,
  submitAssignmentReview,
} from "../../../../src/services/marketplace.service";

export default function RecruiterEventAttendanceScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const [qrData, setQrData] = useState<{
    qrPayload: string;
    shortCode: string;
    expiresAt: string;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [correctionReason, setCorrectionReason] = useState("");
  const [reviewingWorker, setReviewingWorker] = useState<{
    assignmentId: string;
    workerName: string;
  } | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const {
    data,
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ["recruiter-attendance", eventId],
    queryFn: () => fetchRecruiterEventAttendance(eventId!),
    enabled: Boolean(eventId),
  });

  const qrMutation = useMutation({
    mutationFn: () => generateEventCheckinToken(eventId!),
    onSuccess: (res) => {
      setActionError(null);
      setQrData({
        qrPayload: res.qrPayload,
        shortCode: res.shortCode,
        expiresAt: res.expiresAt,
      });
    },
    onError: (err) => {
      setActionError(
        err instanceof Error ? err.message : "Failed to generate QR code."
      );
    },
  });

  const markMutation = useMutation({
    mutationFn: (p: {
      assignmentId: string;
      status: "present" | "absent" | "completed";
    }) =>
      markRecruiterAttendance(
        p.assignmentId,
        p.status,
        correctionReason.trim() || undefined
      ),
    onSuccess: async () => {
      setActionError(null);
      setCorrectionReason("");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["recruiter-attendance", eventId] }),
        qc.invalidateQueries({ queryKey: ["recruiter-events"] }),
      ]);
    },
    onError: (err) => {
      setActionError(
        err instanceof Error ? err.message : "Failed to update attendance."
      );
    },
  });

  const reviewMutation = useMutation({
    mutationFn: (p: { assignmentId: string; rating: number; comment?: string }) =>
      submitAssignmentReview(p),
    onSuccess: () => {
      setReviewingWorker(null);
      setReviewError(null);
    },
    onError: (err) => {
      setReviewError(
        err instanceof Error ? err.message : "Failed to submit review."
      );
    },
  });

  const summary = data?.summary ?? {
    totalWorkers: 0,
    pending: 0,
    checkedIn: 0,
    completed: 0,
    absent: 0,
  };
  const items = data?.items ?? [];

  return (
    <SafeAreaView className="flex-1 bg-neutral-50" edges={["top", "bottom"]}>
      <View className="bg-white border-b border-neutral-100 px-5 py-3.5 flex-row items-center">
        <Pressable
          onPress={() => router.back()}
          className="w-10 h-10 rounded-full bg-neutral-100 items-center justify-center mr-3"
        >
          <ArrowLeft size={20} color={COLORS.neutral[800]} />
        </Pressable>
        <View className="flex-1">
          <Text className="text-xl font-bold text-neutral-950">
            Attendance & QR Check-In
          </Text>
          <Text className="text-xs text-neutral-500">
            Generate check-in QR or mark worker attendance manually
          </Text>
        </View>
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
        {/* Summary Strip */}
        <View className="flex-row gap-2 mb-4">
          <View className="flex-1 rounded-xl bg-white border border-neutral-100 p-3">
            <Text className="text-[11px] font-semibold text-neutral-500">
              Confirmed
            </Text>
            <Text className="text-lg font-bold text-neutral-950">
              {summary.totalWorkers}
            </Text>
          </View>
          <View className="flex-1 rounded-xl bg-white border border-neutral-100 p-3">
            <Text className="text-[11px] font-semibold text-neutral-500">
              Checked In
            </Text>
            <Text className="text-lg font-bold text-green-700">
              {summary.checkedIn}
            </Text>
          </View>
          <View className="flex-1 rounded-xl bg-white border border-neutral-100 p-3">
            <Text className="text-[11px] font-semibold text-neutral-500">
              Completed
            </Text>
            <Text className="text-lg font-bold text-blue-700">
              {summary.completed}
            </Text>
          </View>
          <View className="flex-1 rounded-xl bg-white border border-neutral-100 p-3">
            <Text className="text-[11px] font-semibold text-neutral-500">
              Absent
            </Text>
            <Text className="text-lg font-bold text-error">
              {summary.absent}
            </Text>
          </View>
        </View>

        {/* Live QR Code Generator */}
        <View
          className="rounded-2xl bg-white border border-neutral-100 p-5 mb-4 items-center"
          style={SHADOWS.sm}
        >
          <Pressable
            disabled={qrMutation.isPending}
            onPress={() => qrMutation.mutate()}
            className="w-full flex-row items-center justify-center min-h-[46px] rounded-xl bg-primary-500 px-4"
          >
            <QrCode size={17} color={COLORS.white} />
            <Text className="ml-2 text-sm font-bold text-white">
              {qrMutation.isPending
                ? "Generating..."
                : qrData
                  ? "Refresh Check-In QR (15 Min)"
                  : "Generate Event Check-In QR"}
            </Text>
          </Pressable>

          {qrData ? (
            <View className="mt-4 items-center">
              <QrCodeSvg value={qrData.qrPayload} size={180} />
              <Text className="mt-3 text-xs font-bold uppercase text-neutral-500">
                Manual Fallback Code
              </Text>
              <Text className="text-2xl font-bold tracking-widest text-neutral-950 mt-0.5">
                {qrData.shortCode}
              </Text>
              <Text className="text-xs text-neutral-500 mt-1">
                Expires at{" "}
                {new Date(qrData.expiresAt).toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
            </View>
          ) : null}
        </View>

        {actionError ? (
          <View className="mb-4 rounded-xl border border-red-200 bg-primary-50 p-3.5">
            <Text className="text-sm font-medium text-error">
              {actionError}
            </Text>
          </View>
        ) : null}

        <FormInput
          label="Correction reason (required when editing already-marked status)"
          required={false}
          placeholder="e.g. Worker arrived late and verified manually"
          value={correctionReason}
          onChangeText={setCorrectionReason}
        />

        {isLoading ? (
          <View className="py-12 items-center">
            <ActivityIndicator size="large" color={COLORS.primary[500]} />
          </View>
        ) : error ? (
          <EmptyState
            icon={<User size={24} color={COLORS.primary[500]} />}
            title="Could not load attendance"
            description={
              error instanceof Error ? error.message : "Please try again."
            }
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<User size={24} color={COLORS.primary[500]} />}
            title="No confirmed workers yet"
            description="Workers who accept your shift offers will appear here for check-in and attendance tracking."
          />
        ) : (
          items.map((w) => (
            <View
              key={w.assignment_id}
              className="mb-3 rounded-2xl bg-white border border-neutral-100 p-4"
              style={SHADOWS.sm}
            >
              <View className="flex-row items-start justify-between">
                <View className="flex-1 pr-3">
                  <Text className="text-base font-bold text-neutral-950">
                    {w.worker_name}
                  </Text>
                  <Text className="text-xs text-neutral-600 mt-0.5">
                    {w.role_title} • {w.worker_location}
                  </Text>
                  {w.checked_in_at ? (
                    <Text className="text-xs text-neutral-500 mt-1">
                      In: {new Date(w.checked_in_at).toLocaleTimeString("en-IN")}
                      {w.checked_out_at
                        ? ` • Out: ${new Date(w.checked_out_at).toLocaleTimeString("en-IN")}`
                        : ""}
                    </Text>
                  ) : null}
                </View>
                <StatusBadge status={w.attendance_status} />
              </View>

              <View className="mt-3 flex-row flex-wrap gap-2">
                <Pressable
                  disabled={markMutation.isPending}
                  onPress={() =>
                    markMutation.mutate({
                      assignmentId: w.assignment_id,
                      status: "present",
                    })
                  }
                  className="flex-1 flex-row items-center justify-center min-h-[38px] rounded-xl bg-green-600 px-3"
                >
                  <CheckCircle2 size={14} color={COLORS.white} />
                  <Text className="ml-1 text-xs font-bold text-white">
                    Present
                  </Text>
                </Pressable>

                <Pressable
                  disabled={markMutation.isPending}
                  onPress={() =>
                    markMutation.mutate({
                      assignmentId: w.assignment_id,
                      status: "completed",
                    })
                  }
                  className="flex-1 items-center justify-center min-h-[38px] rounded-xl bg-neutral-900 px-3"
                >
                  <Text className="text-xs font-bold text-white">Complete</Text>
                </Pressable>

                <Pressable
                  disabled={markMutation.isPending}
                  onPress={() =>
                    markMutation.mutate({
                      assignmentId: w.assignment_id,
                      status: "absent",
                    })
                  }
                  className="flex-1 flex-row items-center justify-center min-h-[38px] rounded-xl border border-red-200 bg-primary-50 px-3"
                >
                  <XCircle size={14} color={COLORS.error} />
                  <Text className="ml-1 text-xs font-bold text-error">
                    Absent
                  </Text>
                </Pressable>
              </View>

              {w.assignment_status === "completed" ? (
                <Pressable
                  onPress={() => {
                    setReviewError(null);
                    setReviewingWorker({
                      assignmentId: w.assignment_id,
                      workerName: w.worker_name,
                    });
                  }}
                  className="mt-2.5 flex-row items-center justify-center min-h-[38px] rounded-xl border border-primary-200 bg-primary-50"
                >
                  <Star size={14} color={COLORS.primary[500]} />
                  <Text className="ml-1.5 text-xs font-bold text-primary-600">
                    Rate Worker
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ))
        )}
      </ScrollView>

      <ReviewModal
        visible={Boolean(reviewingWorker)}
        title={`Rate ${reviewingWorker?.workerName ?? "Worker"}`}
        isSubmitting={reviewMutation.isPending}
        error={reviewError}
        onClose={() => setReviewingWorker(null)}
        onSubmit={(rating, comment) => {
          if (!reviewingWorker) return;
          reviewMutation.mutate({
            assignmentId: reviewingWorker.assignmentId,
            rating,
            comment: comment || undefined,
          });
        }}
      />
    </SafeAreaView>
  );
}
