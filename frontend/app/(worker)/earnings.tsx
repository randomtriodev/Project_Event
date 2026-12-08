import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ArrowLeft, IndianRupee } from "lucide-react-native";
import { EmptyState } from "../../src/components/EmptyState";
import { StatusBadge } from "../../src/components/StatusBadge";
import { COLORS, SHADOWS } from "../../src/constants/design-tokens";
import { fetchWorkerEarnings } from "../../src/services/marketplace.service";
import { formatEventDate, formatInr } from "../../src/utils/format.utils";

export default function WorkerEarningsScreen() {
  const router = useRouter();
  const {
    data,
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ["worker-earnings"],
    queryFn: fetchWorkerEarnings,
  });

  const summary = data?.summary ?? {
    totalCompletedEarnings: 0,
    pendingAmount: 0,
    paidAmount: 0,
  };
  const records = data?.records ?? [];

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
            Earnings & Payouts
          </Text>
          <Text className="text-xs text-neutral-500">
            Track agreed shift pay & payment statuses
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
        <View className="flex-row gap-2.5 mb-5">
          <View
            className="flex-1 rounded-2xl bg-white border border-neutral-100 p-3.5"
            style={SHADOWS.sm}
          >
            <Text className="text-xs font-semibold text-neutral-500">
              Total Earned
            </Text>
            <Text className="text-lg font-bold text-neutral-950 mt-1">
              {formatInr(summary.totalCompletedEarnings)}
            </Text>
          </View>
          <View
            className="flex-1 rounded-2xl bg-white border border-neutral-100 p-3.5"
            style={SHADOWS.sm}
          >
            <Text className="text-xs font-semibold text-neutral-500">
              Pending
            </Text>
            <Text className="text-lg font-bold text-amber-600 mt-1">
              {formatInr(summary.pendingAmount)}
            </Text>
          </View>
          <View
            className="flex-1 rounded-2xl bg-white border border-neutral-100 p-3.5"
            style={SHADOWS.sm}
          >
            <Text className="text-xs font-semibold text-neutral-500">
              Paid
            </Text>
            <Text className="text-lg font-bold text-green-600 mt-1">
              {formatInr(summary.paidAmount)}
            </Text>
          </View>
        </View>

        <Text className="text-lg font-bold text-neutral-950 mb-3">
          Payment History
        </Text>

        {isLoading ? (
          <View className="py-12 items-center">
            <ActivityIndicator size="large" color={COLORS.primary[500]} />
          </View>
        ) : error ? (
          <EmptyState
            icon={<IndianRupee size={24} color={COLORS.primary[500]} />}
            title="Could not load earnings"
            description={
              error instanceof Error ? error.message : "Please try again."
            }
            actionLabel="Retry"
            onAction={() => {
              void refetch();
            }}
          />
        ) : records.length === 0 ? (
          <EmptyState
            icon={<IndianRupee size={24} color={COLORS.primary[500]} />}
            title="No payment records yet"
            description="Confirmed and completed shift payouts will appear here with real-time status tracking."
          />
        ) : (
          records.map((rec) => (
            <View
              key={rec.id}
              className="mb-3 rounded-2xl bg-white border border-neutral-100 p-4"
              style={SHADOWS.sm}
            >
              <View className="flex-row items-start justify-between">
                <View className="flex-1 pr-3">
                  <Text className="text-xs font-bold uppercase text-primary-500">
                    {rec.event_name}
                  </Text>
                  <Text className="text-base font-bold text-neutral-950 mt-0.5">
                    {rec.role_title}
                  </Text>
                  <Text className="text-xs text-neutral-500 mt-0.5">
                    {formatEventDate(rec.event_date)} • {rec.city}
                  </Text>
                </View>
                <View className="items-end">
                  <Text className="text-lg font-bold text-neutral-950 mb-1">
                    {formatInr(rec.agreed_amount)}
                  </Text>
                  <StatusBadge status={rec.status} />
                </View>
              </View>
              {rec.reference_note ? (
                <Text className="text-xs text-neutral-600 mt-2 pt-2 border-t border-neutral-100">
                  Note: {rec.reference_note}
                </Text>
              ) : null}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
