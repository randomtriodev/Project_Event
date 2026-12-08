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
import { ArrowLeft, IndianRupee } from "lucide-react-native";
import { EmptyState } from "../../../../src/components/EmptyState";
import { FormInput } from "../../../../src/components/FormInput";
import { StatusBadge } from "../../../../src/components/StatusBadge";
import { COLORS, SHADOWS } from "../../../../src/constants/design-tokens";
import {
  fetchRecruiterEventPayments,
  updatePaymentStatus,
} from "../../../../src/services/marketplace.service";
import type { PaymentStatus } from "../../../../src/types/marketplace.types";
import { formatInr } from "../../../../src/utils/format.utils";

const ALLOWED_STATUS_UPDATES: ReadonlyArray<{
  status: PaymentStatus;
  label: string;
}> = [
  { status: "pending", label: "Pending" },
  { status: "processing", label: "Processing" },
  { status: "paid", label: "Mark Paid" },
  { status: "failed", label: "Failed" },
];

export default function RecruiterEventPaymentsScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const [note, setNote] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    data: payments = [],
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ["recruiter-payments", eventId],
    queryFn: () => fetchRecruiterEventPayments(eventId!),
    enabled: Boolean(eventId),
  });

  const updateMutation = useMutation({
    mutationFn: (p: { paymentId: string; status: PaymentStatus }) =>
      updatePaymentStatus(p.paymentId, p.status, note.trim() || undefined),
    onSuccess: async () => {
      setErrorMsg(null);
      setNote("");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["recruiter-payments", eventId] }),
        qc.invalidateQueries({ queryKey: ["recruiter-events"] }),
      ]);
    },
    onError: (err) => {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update payment status."
      );
    },
  });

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
            Worker Payments
          </Text>
          <Text className="text-xs text-neutral-500">
            Track agreed shift pay & record payout statuses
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
        {errorMsg ? (
          <View className="mb-4 rounded-xl border border-red-200 bg-primary-50 p-3.5">
            <Text className="text-sm font-medium text-error">{errorMsg}</Text>
          </View>
        ) : null}

        <FormInput
          label="Payment reference note (optional)"
          required={false}
          placeholder="e.g. UPI Ref #12345 or Cash settled on-site"
          value={note}
          onChangeText={setNote}
        />

        {isLoading ? (
          <View className="py-12 items-center">
            <ActivityIndicator size="large" color={COLORS.primary[500]} />
          </View>
        ) : error ? (
          <EmptyState
            icon={<IndianRupee size={24} color={COLORS.primary[500]} />}
            title="Could not load payments"
            description={
              error instanceof Error ? error.message : "Please try again."
            }
          />
        ) : payments.length === 0 ? (
          <EmptyState
            icon={<IndianRupee size={24} color={COLORS.primary[500]} />}
            title="No payment records yet"
            description="Payment records are automatically created when workers confirm their assignments."
          />
        ) : (
          payments.map((p) => (
            <View
              key={p.id}
              className="mb-3.5 rounded-2xl bg-white border border-neutral-100 p-4"
              style={SHADOWS.sm}
            >
              <View className="flex-row items-start justify-between">
                <View className="flex-1 pr-3">
                  <Text className="text-base font-bold text-neutral-950">
                    {p.worker_name}
                  </Text>
                  <Text className="text-xs text-neutral-600 mt-0.5">
                    {p.role_title} • {p.worker_location}
                  </Text>
                  <Text className="text-base font-bold text-neutral-950 mt-1.5">
                    Agreed Snapshot: {formatInr(p.agreed_amount)}
                  </Text>
                </View>
                <StatusBadge status={p.status} />
              </View>

              {p.reference_note ? (
                <Text className="text-xs text-neutral-600 mt-2">
                  Note: {p.reference_note}
                </Text>
              ) : null}

              <View className="mt-3 flex-row flex-wrap gap-2">
                {ALLOWED_STATUS_UPDATES.map((opt) => (
                  <Pressable
                    key={opt.status}
                    disabled={updateMutation.isPending || p.status === opt.status}
                    onPress={() =>
                      updateMutation.mutate({
                        paymentId: p.id,
                        status: opt.status,
                      })
                    }
                    className={`rounded-xl border px-3 py-2 ${
                      p.status === opt.status
                        ? "border-primary-500 bg-primary-500"
                        : "border-neutral-200 bg-neutral-50"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        p.status === opt.status
                          ? "text-white"
                          : "text-neutral-800"
                      }`}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
