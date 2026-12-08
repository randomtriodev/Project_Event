import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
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
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CalendarCheck,
  Clock,
  ExternalLink,
  MapPin,
  QrCode,
  Star,
} from "lucide-react-native";
import { ConfirmActionModal } from "../../src/components/ConfirmActionModal";
import { EmptyState } from "../../src/components/EmptyState";
import { ReviewModal } from "../../src/components/ReviewModal";
import { StatusBadge } from "../../src/components/StatusBadge";
import { COLORS, SHADOWS } from "../../src/constants/design-tokens";
import {
  acceptAssignmentOffer,
  acknowledgeEventChange,
  declineAssignmentOffer,
  fetchMyReviews,
  fetchWorkerAssignments,
  submitAssignmentReview,
  workerCheckOutShift,
} from "../../src/services/marketplace.service";
import type { WorkerAssignmentItem } from "../../src/types/marketplace.types";
import {
  buildGoogleMapsUrl,
  formatEventDate,
  formatHoldCountdown,
  formatInr,
  formatTimeShort,
} from "../../src/utils/format.utils";

type BookingTab =
  | "upcoming"
  | "awaiting_confirmation"
  | "completed"
  | "cancelled";

const TABS: ReadonlyArray<{ key: BookingTab; label: string }> = [
  { key: "awaiting_confirmation", label: "Awaiting" },
  { key: "upcoming", label: "Upcoming" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

export default function WorkerBookingsScreen() {
  const router = useRouter();
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<BookingTab>("awaiting_confirmation");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [actionError, setActionError] = useState<string | null>(null);
  const [decliningItem, setDecliningItem] =
    useState<WorkerAssignmentItem | null>(null);
  const [reviewingItem, setReviewingItem] =
    useState<WorkerAssignmentItem | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const {
    data: assignments = [],
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ["worker-assignments"],
    queryFn: fetchWorkerAssignments,
  });

  const { data: myReviews } = useQuery({
    queryKey: ["my-reviews"],
    queryFn: fetchMyReviews,
  });

  useEffect(() => {
    const hasPendingHolds = assignments.some(
      (a) => a.status === "awaiting_confirmation"
    );
    if (!hasPendingHolds) return;

    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [assignments]);

  const invalidateAll = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["worker-assignments"] }),
      qc.invalidateQueries({ queryKey: ["published-events"] }),
      qc.invalidateQueries({ queryKey: ["notifications"] }),
      qc.invalidateQueries({ queryKey: ["worker-earnings"] }),
    ]);
  };

  const acceptMutation = useMutation({
    mutationFn: (id: string) => acceptAssignmentOffer(id),
    onSuccess: async () => {
      setActionError(null);
      await invalidateAll();
      setActiveTab("upcoming");
    },
    onError: (err) => {
      setActionError(
        err instanceof Error ? err.message : "Could not confirm assignment."
      );
      void refetch();
    },
  });

  const declineMutation = useMutation({
    mutationFn: (id: string) => declineAssignmentOffer(id),
    onSuccess: async () => {
      setDecliningItem(null);
      setActionError(null);
      await invalidateAll();
    },
    onError: (err) => {
      setDecliningItem(null);
      setActionError(
        err instanceof Error ? err.message : "Could not decline offer."
      );
    },
  });

  const ackMutation = useMutation({
    mutationFn: (id: string) => acknowledgeEventChange(id),
    onSuccess: async () => {
      await invalidateAll();
    },
  });

  const checkoutMutation = useMutation({
    mutationFn: (id: string) => workerCheckOutShift(id),
    onSuccess: async () => {
      setActionError(null);
      await invalidateAll();
    },
    onError: (err) => {
      setActionError(
        err instanceof Error ? err.message : "Check-out failed."
      );
    },
  });

  const reviewMutation = useMutation({
    mutationFn: (payload: {
      assignmentId: string;
      rating: number;
      comment?: string;
    }) => submitAssignmentReview(payload),
    onSuccess: async () => {
      setReviewingItem(null);
      setReviewError(null);
      await qc.invalidateQueries({ queryKey: ["my-reviews"] });
    },
    onError: (err) => {
      setReviewError(
        err instanceof Error ? err.message : "Failed to submit review."
      );
    },
  });

  const filtered = assignments.filter((a) => {
    if (activeTab === "awaiting_confirmation") {
      return a.status === "awaiting_confirmation";
    }
    if (activeTab === "upcoming") {
      return a.status === "confirmed";
    }
    if (activeTab === "completed") {
      return a.status === "completed";
    }
    return (
      a.status === "cancelled" ||
      a.status === "declined" ||
      a.status === "expired" ||
      a.status === "no_show"
    );
  });

  const reviewedAssignmentIds = new Set(
    (myReviews?.written ?? []).map((r) => r.assignment_id)
  );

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
            My Bookings & Shifts
          </Text>
          <Text className="text-xs text-neutral-500">
            Confirm offers, check in & track attendance
          </Text>
        </View>
      </View>

      {/* Tabs */}
      <View className="bg-white border-b border-neutral-100 px-4 py-2.5">
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-2">
            {TABS.map((t) => {
              const active = activeTab === t.key;
              const count = assignments.filter((a) => {
                if (t.key === "awaiting_confirmation")
                  return a.status === "awaiting_confirmation";
                if (t.key === "upcoming") return a.status === "confirmed";
                if (t.key === "completed") return a.status === "completed";
                return ["cancelled", "declined", "expired", "no_show"].includes(
                  a.status
                );
              }).length;

              return (
                <Pressable
                  key={t.key}
                  onPress={() => setActiveTab(t.key)}
                  className={`rounded-full border px-3.5 py-1.5 ${
                    active
                      ? "border-primary-500 bg-primary-500"
                      : "border-neutral-200 bg-neutral-50"
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      active ? "text-white" : "text-neutral-700"
                    }`}
                  >
                    {t.label} ({count})
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 18, paddingBottom: 36 }}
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
        {actionError ? (
          <View className="mb-4 rounded-xl border border-red-200 bg-primary-50 p-3.5">
            <Text className="text-sm font-medium text-error">
              {actionError}
            </Text>
          </View>
        ) : null}

        {isLoading ? (
          <View className="py-16 items-center">
            <ActivityIndicator size="large" color={COLORS.primary[500]} />
          </View>
        ) : error ? (
          <EmptyState
            icon={<CalendarCheck size={24} color={COLORS.primary[500]} />}
            title="Could not load bookings"
            description={
              error instanceof Error ? error.message : "Please try again."
            }
            actionLabel="Retry"
            onAction={() => {
              void refetch();
            }}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<CalendarCheck size={24} color={COLORS.primary[500]} />}
            title="No shifts in this tab"
            description="When recruiters approve your applications, offers appear under Awaiting for 5 minutes before locking into Upcoming."
          />
        ) : (
          filtered.map((item) => {
            const countdown = formatHoldCountdown(item.hold_expires_at, nowMs);
            const alreadyReviewed = reviewedAssignmentIds.has(item.id);
            const canCheckIn =
              item.status === "confirmed" && !item.attendance?.checked_in_at;
            const canCheckOut =
              item.status === "confirmed" &&
              Boolean(item.attendance?.checked_in_at) &&
              !item.attendance?.checked_out_at;

            return (
              <View
                key={item.id}
                className="mb-4 rounded-2xl bg-white border border-neutral-100 p-4"
                style={SHADOWS.sm}
              >
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-xs font-bold uppercase tracking-wider text-primary-500">
                      {item.event.event_name}
                    </Text>
                    <Text className="text-lg font-bold text-neutral-950 mt-0.5">
                      {item.role_title}
                    </Text>
                  </View>
                  <StatusBadge status={item.status} />
                </View>

                {/* 5-Minute Hold Countdown */}
                {item.status === "awaiting_confirmation" ? (
                  <View
                    className={`mt-3 rounded-xl border p-3 ${
                      countdown.isExpired
                        ? "border-red-200 bg-primary-50"
                        : "border-amber-300 bg-amber-50"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold uppercase ${
                        countdown.isExpired ? "text-error" : "text-amber-900"
                      }`}
                    >
                      {countdown.isExpired
                        ? "Hold Expired — Offer Timed Out"
                        : `5-Minute Hold Active • ${countdown.label} remaining`}
                    </Text>
                    {!countdown.isExpired ? (
                      <Text className="text-xs text-amber-800 mt-0.5">
                        Confirm before timer ends to lock your shift.
                      </Text>
                    ) : null}
                  </View>
                ) : null}

                {/* Change Acknowledgement Warning */}
                {item.requires_change_acknowledgement &&
                item.status === "confirmed" ? (
                  <View className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3">
                    <View className="flex-row items-center">
                      <AlertTriangle size={15} color="#92400e" />
                      <Text className="ml-2 text-xs font-bold text-amber-900 flex-1">
                        {item.event.last_change_summary ||
                          "Recruiter updated event schedule or venue."}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => ackMutation.mutate(item.id)}
                      className="mt-2 self-start rounded-lg bg-amber-800 px-3 py-1.5"
                    >
                      <Text className="text-xs font-bold text-white">
                        Acknowledge Update
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                <View className="gap-1.5 mt-3">
                  <View className="flex-row items-center">
                    <Calendar size={14} color={COLORS.neutral[500]} />
                    <Text className="ml-2 text-sm text-neutral-800">
                      {formatEventDate(item.event.event_date)}
                    </Text>
                    <Clock
                      size={14}
                      color={COLORS.neutral[500]}
                      style={{ marginLeft: 12 }}
                    />
                    <Text className="ml-1.5 text-sm text-neutral-800">
                      {formatTimeShort(item.event.start_time)} –{" "}
                      {formatTimeShort(item.event.end_time)}
                    </Text>
                  </View>
                  <View className="flex-row items-center">
                    <MapPin size={14} color={COLORS.neutral[500]} />
                    <Text className="ml-2 text-sm text-neutral-600 flex-1">
                      {item.event.venue_name ? `${item.event.venue_name}, ` : ""}
                      {item.event.address}, {item.event.city}
                    </Text>
                  </View>
                </View>

                <View className="mt-3 flex-row items-center justify-between pt-3 border-t border-neutral-100">
                  <Text className="text-base font-bold text-neutral-950">
                    Agreed Pay: {formatInr(item.agreed_pay)}
                  </Text>
                  <View className="flex-row gap-1.5">
                    {item.attendance ? (
                      <StatusBadge status={item.attendance.status} />
                    ) : null}
                    {item.payment ? (
                      <StatusBadge status={item.payment.status} />
                    ) : null}
                  </View>
                </View>

                {/* Valid Actions Per Status */}
                {item.status === "awaiting_confirmation" &&
                !countdown.isExpired ? (
                  <View className="mt-3.5 flex-row gap-2.5">
                    <Pressable
                      disabled={acceptMutation.isPending}
                      onPress={() => setDecliningItem(item)}
                      className="flex-1 items-center justify-center min-h-[42px] rounded-xl border border-neutral-200 bg-neutral-50"
                    >
                      <Text className="text-sm font-bold text-neutral-800">
                        Decline
                      </Text>
                    </Pressable>
                    <Pressable
                      disabled={acceptMutation.isPending}
                      onPress={() => acceptMutation.mutate(item.id)}
                      className="flex-[1.5] items-center justify-center min-h-[42px] rounded-xl bg-primary-500"
                    >
                      <Text className="text-sm font-bold text-white">
                        {acceptMutation.isPending
                          ? "Confirming..."
                          : "Confirm Shift"}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                {item.status === "confirmed" ? (
                  <View className="mt-3.5 flex-row flex-wrap gap-2">
                    <Pressable
                      onPress={() => {
                        const url = buildGoogleMapsUrl({
                          latitude: item.event.latitude,
                          longitude: item.event.longitude,
                          address: item.event.address,
                          city: item.event.city,
                        });
                        void Linking.openURL(url);
                      }}
                      className="flex-row items-center rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5"
                    >
                      <ExternalLink size={14} color={COLORS.primary[500]} />
                      <Text className="ml-1.5 text-xs font-bold text-neutral-800">
                        Directions
                      </Text>
                    </Pressable>

                    {canCheckIn ? (
                      <Pressable
                        onPress={() =>
                          router.push(
                            `/(worker)/checkin/${item.event_id}` as never
                          )
                        }
                        className="flex-1 flex-row items-center justify-center rounded-xl bg-primary-500 px-3.5 py-2.5"
                      >
                        <QrCode size={15} color={COLORS.white} />
                        <Text className="ml-1.5 text-xs font-bold text-white">
                          QR / Code Check-In
                        </Text>
                      </Pressable>
                    ) : null}

                    {canCheckOut ? (
                      <Pressable
                        disabled={checkoutMutation.isPending}
                        onPress={() => checkoutMutation.mutate(item.id)}
                        className="flex-1 items-center justify-center rounded-xl bg-green-600 px-3.5 py-2.5"
                      >
                        <Text className="text-xs font-bold text-white">
                          {checkoutMutation.isPending
                            ? "Checking out..."
                            : "Check Out"}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}

                {item.status === "completed" && !alreadyReviewed ? (
                  <Pressable
                    onPress={() => {
                      setReviewError(null);
                      setReviewingItem(item);
                    }}
                    className="mt-3.5 flex-row items-center justify-center min-h-[42px] rounded-xl border border-primary-200 bg-primary-50 px-4"
                  >
                    <Star size={15} color={COLORS.primary[500]} />
                    <Text className="ml-1.5 text-sm font-bold text-primary-600">
                      Rate Recruiter & Event
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>

      <ConfirmActionModal
        visible={Boolean(decliningItem)}
        title="Decline Offer?"
        message={`Decline ${decliningItem?.role_title} at ${decliningItem?.event.event_name}? This immediately releases the vacancy.`}
        confirmLabel="Decline"
        destructive
        isLoading={declineMutation.isPending}
        onCancel={() => setDecliningItem(null)}
        onConfirm={() => {
          if (decliningItem) declineMutation.mutate(decliningItem.id);
        }}
      />

      <ReviewModal
        visible={Boolean(reviewingItem)}
        title="Rate Your Event Experience"
        subtitle={reviewingItem?.event.event_name}
        isSubmitting={reviewMutation.isPending}
        error={reviewError}
        onClose={() => setReviewingItem(null)}
        onSubmit={(rating, comment) => {
          if (!reviewingItem) return;
          reviewMutation.mutate({
            assignmentId: reviewingItem.id,
            rating,
            comment: comment || undefined,
          });
        }}
      />
    </SafeAreaView>
  );
}
