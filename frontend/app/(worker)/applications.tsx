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
  Calendar,
  ClipboardList,
  IndianRupee,
  MapPin,
} from "lucide-react-native";
import { ConfirmActionModal } from "../../src/components/ConfirmActionModal";
import { EmptyState } from "../../src/components/EmptyState";
import { StatusBadge } from "../../src/components/StatusBadge";
import { COLORS, SHADOWS } from "../../src/constants/design-tokens";
import {
  fetchWorkerApplications,
  withdrawWorkerApplication,
} from "../../src/services/marketplace.service";
import type { WorkerApplicationItem } from "../../src/types/marketplace.types";
import { formatEventDate, formatInr } from "../../src/utils/format.utils";

export default function WorkerApplicationsScreen() {
  const router = useRouter();
  const qc = useQueryClient();

  const [withdrawingApp, setWithdrawingApp] =
    useState<WorkerApplicationItem | null>(null);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  const {
    data: applications = [],
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ["worker-applications"],
    queryFn: fetchWorkerApplications,
  });

  const withdrawMutation = useMutation({
    mutationFn: (applicationId: string) =>
      withdrawWorkerApplication(applicationId),
    onSuccess: async () => {
      setWithdrawingApp(null);
      setWithdrawError(null);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["worker-applications"] }),
        qc.invalidateQueries({ queryKey: ["published-events"] }),
      ]);
    },
    onError: (err) => {
      setWithdrawingApp(null);
      setWithdrawError(
        err instanceof Error ? err.message : "Unable to withdraw application."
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
            My Applications
          </Text>
          <Text className="text-xs text-neutral-500">
            Track your pending, approved & past job applications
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
        {withdrawError ? (
          <View className="mb-4 rounded-xl border border-red-200 bg-primary-50 p-3.5">
            <Text className="text-sm font-medium text-error">
              {withdrawError}
            </Text>
          </View>
        ) : null}

        {isLoading ? (
          <View className="py-16 items-center">
            <ActivityIndicator size="large" color={COLORS.primary[500]} />
            <Text className="mt-3 text-sm text-neutral-600">
              Loading your applications...
            </Text>
          </View>
        ) : error ? (
          <EmptyState
            icon={<ClipboardList size={24} color={COLORS.primary[500]} />}
            title="Could not load applications"
            description={
              error instanceof Error ? error.message : "Please try again."
            }
            actionLabel="Retry"
            onAction={() => {
              void refetch();
            }}
          />
        ) : applications.length === 0 ? (
          <EmptyState
            icon={<ClipboardList size={24} color={COLORS.primary[500]} />}
            title="No applications yet"
            description="Browse published event jobs on your dashboard and apply for shifts that match your schedule."
            actionLabel="Browse Jobs"
            onAction={() => router.replace("/(dashboard)/worker")}
          />
        ) : (
          applications.map((app) => (
            <View
              key={app.id}
              className="mb-3.5 rounded-2xl bg-white border border-neutral-100 p-4"
              style={SHADOWS.sm}
            >
              <View className="flex-row items-start justify-between">
                <View className="flex-1 pr-3">
                  <Text className="text-xs font-bold uppercase tracking-wider text-primary-500">
                    {app.event_name}
                  </Text>
                  <Text className="text-lg font-bold text-neutral-950 mt-0.5">
                    {app.role_title}
                  </Text>
                </View>
                <StatusBadge status={app.status} />
              </View>

              <View className="gap-1.5 mt-2.5">
                <View className="flex-row items-center">
                  <Calendar size={14} color={COLORS.neutral[500]} />
                  <Text className="ml-2 text-sm text-neutral-700">
                    Event date: {formatEventDate(app.event_date)}
                  </Text>
                </View>
                <View className="flex-row items-center">
                  <MapPin size={14} color={COLORS.neutral[500]} />
                  <Text className="ml-2 text-sm text-neutral-600">
                    {app.venue_name ? `${app.venue_name}, ` : ""}
                    {app.city}
                  </Text>
                </View>
                <View className="flex-row items-center">
                  <IndianRupee size={14} color={COLORS.neutral[500]} />
                  <Text className="ml-2 text-sm font-semibold text-neutral-800">
                    {formatInr(app.pay_amount)}
                  </Text>
                  <Text className="ml-2 text-xs text-neutral-500">
                    • Applied{" "}
                    {new Date(app.applied_at).toLocaleDateString("en-IN")}
                  </Text>
                </View>
              </View>

              {app.status === "pending" ? (
                <Pressable
                  onPress={() => setWithdrawingApp(app)}
                  className="mt-3.5 items-center justify-center min-h-[42px] rounded-xl border border-neutral-200 bg-neutral-50 px-4"
                  accessibilityRole="button"
                  accessibilityLabel={`Withdraw application for ${app.role_title}`}
                >
                  <Text className="text-sm font-bold text-neutral-800">
                    Withdraw Application
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ))
        )}
      </ScrollView>

      <ConfirmActionModal
        visible={Boolean(withdrawingApp)}
        title="Withdraw Application?"
        message={`Withdraw your pending application for ${withdrawingApp?.role_title} at ${withdrawingApp?.event_name}?`}
        confirmLabel="Withdraw"
        destructive
        isLoading={withdrawMutation.isPending}
        onCancel={() => setWithdrawingApp(null)}
        onConfirm={() => {
          if (withdrawingApp) withdrawMutation.mutate(withdrawingApp.id);
        }}
      />
    </SafeAreaView>
  );
}
