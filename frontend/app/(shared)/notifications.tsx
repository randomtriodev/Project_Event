import { useEffect } from "react";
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
import { ArrowLeft, Bell, CheckCheck } from "lucide-react-native";
import { EmptyState } from "../../src/components/EmptyState";
import { COLORS, SHADOWS } from "../../src/constants/design-tokens";
import { useAuth } from "../../src/hooks/useAuth";
import { supabase } from "../../src/lib/supabase";
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../src/services/marketplace.service";

export default function NotificationsScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { profile } = useAuth();

  const {
    data,
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ["notifications"],
    queryFn: fetchNotifications,
  });

  // Subscribe to Supabase Realtime inserts for this user's notifications
  useEffect(() => {
    if (!supabase || !profile?.id) return;

    const channel = supabase
      .channel(`notifications:${profile.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `recipient_id=eq.${profile.id}`,
        },
        () => {
          void qc.invalidateQueries({ queryKey: ["notifications"] });
        }
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [profile?.id, qc]);

  const markReadMutation = useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const items = data?.items ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  return (
    <SafeAreaView className="flex-1 bg-neutral-50" edges={["top", "bottom"]}>
      <View className="bg-white border-b border-neutral-100 px-5 py-3.5 flex-row items-center justify-between">
        <View className="flex-row items-center flex-1">
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-neutral-100 items-center justify-center mr-3"
          >
            <ArrowLeft size={20} color={COLORS.neutral[800]} />
          </Pressable>
          <View>
            <Text className="text-xl font-bold text-neutral-950">
              Notifications
            </Text>
            <Text className="text-xs text-neutral-500">
              {unreadCount} unread update(s)
            </Text>
          </View>
        </View>

        {unreadCount > 0 ? (
          <Pressable
            onPress={() => markAllMutation.mutate()}
            className="flex-row items-center rounded-lg bg-primary-50 px-3 py-1.5"
          >
            <CheckCheck size={14} color={COLORS.primary[500]} />
            <Text className="ml-1 text-xs font-bold text-primary-600">
              Mark all read
            </Text>
          </Pressable>
        ) : null}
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
        {isLoading ? (
          <View className="py-16 items-center">
            <ActivityIndicator size="large" color={COLORS.primary[500]} />
          </View>
        ) : error ? (
          <EmptyState
            icon={<Bell size={24} color={COLORS.primary[500]} />}
            title="Could not load notifications"
            description={
              error instanceof Error ? error.message : "Please try again."
            }
            actionLabel="Retry"
            onAction={() => {
              void refetch();
            }}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Bell size={24} color={COLORS.primary[500]} />}
            title="No notifications yet"
            description="Shift offers, approvals, attendance updates, and payout changes will appear here."
          />
        ) : (
          items.map((n) => (
            <Pressable
              key={n.id}
              onPress={() => {
                if (!n.is_read) markReadMutation.mutate(n.id);
              }}
              className={`mb-3 rounded-2xl border p-4 ${
                n.is_read
                  ? "bg-white border-neutral-100"
                  : "bg-primary-50/70 border-primary-200"
              }`}
              style={SHADOWS.sm}
            >
              <View className="flex-row items-start justify-between">
                <Text className="text-base font-bold text-neutral-950 flex-1 pr-2">
                  {n.title}
                </Text>
                {!n.is_read ? (
                  <View className="w-2.5 h-2.5 rounded-full bg-primary-500 mt-1.5" />
                ) : null}
              </View>
              <Text className="text-sm text-neutral-700 mt-1 leading-5">
                {n.body}
              </Text>
              <Text className="text-xs text-neutral-400 mt-2">
                {new Date(n.created_at).toLocaleString("en-IN")}
              </Text>
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
