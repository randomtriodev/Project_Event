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
import { Redirect, useRouter } from "expo-router";
import {
  Briefcase,
  Calendar,
  ChevronRight,
  Clock,
  LogOut,
  MapPin,
  Plus,
  Users,
} from "lucide-react-native";
import { EmptyState } from "../../src/components/EmptyState";
import { NotificationBellButton } from "../../src/components/NotificationBellButton";
import { StatusBadge } from "../../src/components/StatusBadge";
import { COLORS, SHADOWS } from "../../src/constants/design-tokens";
import { useAuth } from "../../src/hooks/useAuth";
import { getDashboardRouteForRole } from "../../src/lib/auth";
import { fetchRecruiterEvents } from "../../src/services/marketplace.service";
import { formatEventDate, formatTimeShort } from "../../src/utils/format.utils";

export default function RecruiterDashboardScreen() {
  const router = useRouter();
  const { session, profile, logout } = useAuth();

  const {
    data,
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ["recruiter-events", profile?.id],
    queryFn: fetchRecruiterEvents,
    enabled: Boolean(session && profile?.role === "recruiter"),
  });

  if (!session || !profile) {
    return <Redirect href="/(auth)/login" />;
  }

  if (profile.role !== "recruiter") {
    return <Redirect href={getDashboardRouteForRole(profile.role)} />;
  }

  const summary = data?.summary ?? {
    totalEventsCount: 0,
    publishedEventsCount: 0,
    draftEventsCount: 0,
    upcomingEventsCount: 0,
    totalJobRolesCount: 0,
    totalApplicationsCount: 0,
    pendingApplicationsCount: 0,
    approvedWorkersCount: 0,
    confirmedWorkersCount: 0,
    checkedInCount: 0,
    pendingPaymentsCount: 0,
  };
  const events = data?.items ?? [];

  return (
    <SafeAreaView className="flex-1 bg-neutral-50" edges={["top", "bottom"]}>
      {/* Brand Header */}
      <View
        className="bg-primary-500 px-5 pt-4 pb-5 rounded-b-3xl"
        style={SHADOWS.md}
      >
        <View className="flex-row items-center justify-between mb-4">
          <View className="flex-1 pr-3">
            <Text className="text-xs font-bold uppercase tracking-wider text-primary-100">
              Recruiter Workspace
            </Text>
            <Text className="text-2xl font-bold text-white mt-0.5">
              Welcome, {profile.full_name}
            </Text>
            <Text className="text-xs text-primary-100 mt-0.5">
              {profile.location}
            </Text>
          </View>

          <View className="flex-row items-center gap-2">
            <NotificationBellButton
              onPress={() => router.push("/(shared)/notifications" as never)}
            />
            <Pressable
              onPress={() => {
                void logout();
              }}
              className="flex-row items-center rounded-full bg-white/20 px-3 py-2"
              accessibilityRole="button"
              accessibilityLabel="Logout"
            >
              <LogOut size={14} color={COLORS.white} />
              <Text className="ml-1 text-xs font-bold text-white">Logout</Text>
            </Pressable>
          </View>
        </View>

        {/* Live DB Metrics Grid */}
        <View className="flex-row flex-wrap gap-2">
          <View className="w-[31.5%] rounded-xl bg-white p-2.5" style={SHADOWS.sm}>
            <Text className="text-[11px] font-semibold text-neutral-500">
              Total Events
            </Text>
            <Text className="text-xl font-bold text-neutral-950 mt-0.5">
              {summary.totalEventsCount}
            </Text>
          </View>
          <View className="w-[31.5%] rounded-xl bg-white p-2.5" style={SHADOWS.sm}>
            <Text className="text-[11px] font-semibold text-neutral-500">
              Published
            </Text>
            <Text className="text-xl font-bold text-green-700 mt-0.5">
              {summary.publishedEventsCount}
            </Text>
          </View>
          <View className="w-[31.5%] rounded-xl bg-white p-2.5" style={SHADOWS.sm}>
            <Text className="text-[11px] font-semibold text-neutral-500">
              Drafts
            </Text>
            <Text className="text-xl font-bold text-neutral-700 mt-0.5">
              {summary.draftEventsCount}
            </Text>
          </View>

          <View className="w-[31.5%] rounded-xl bg-white p-2.5" style={SHADOWS.sm}>
            <Text className="text-[11px] font-semibold text-neutral-500">
              Pending Apps
            </Text>
            <Text className="text-xl font-bold text-primary-500 mt-0.5">
              {summary.pendingApplicationsCount}
            </Text>
          </View>
          <View className="w-[31.5%] rounded-xl bg-white p-2.5" style={SHADOWS.sm}>
            <Text className="text-[11px] font-semibold text-neutral-500">
              Confirmed
            </Text>
            <Text className="text-xl font-bold text-green-700 mt-0.5">
              {summary.confirmedWorkersCount}
            </Text>
          </View>
          <View className="w-[31.5%] rounded-xl bg-white p-2.5" style={SHADOWS.sm}>
            <Text className="text-[11px] font-semibold text-neutral-500">
              Pending Pay
            </Text>
            <Text className="text-xl font-bold text-amber-600 mt-0.5">
              {summary.pendingPaymentsCount}
            </Text>
          </View>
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
        <View className="flex-row gap-3 mb-5">
          <Pressable
            onPress={() => router.push("/(recruiter)/events/create")}
            className="flex-1 flex-row items-center justify-center min-h-[48px] rounded-xl bg-primary-500 px-4"
            style={SHADOWS.sm}
          >
            <Plus size={18} color={COLORS.white} />
            <Text className="ml-2 text-sm font-bold text-white">
              Create Event
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/(recruiter)/applications")}
            className="flex-1 flex-row items-center justify-center min-h-[48px] rounded-xl border border-primary-200 bg-white px-4"
            style={SHADOWS.sm}
          >
            <Users size={18} color={COLORS.primary[500]} />
            <Text className="ml-2 text-sm font-bold text-primary-600">
              Applications ({summary.totalApplicationsCount})
            </Text>
          </Pressable>
        </View>

        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-xl font-bold text-neutral-950">
            Event Management
          </Text>
          <Text className="text-xs font-semibold text-neutral-500">
            {summary.upcomingEventsCount} upcoming • {summary.checkedInCount}{" "}
            checked in
          </Text>
        </View>

        {isLoading ? (
          <View className="py-14 items-center">
            <ActivityIndicator size="large" color={COLORS.primary[500]} />
          </View>
        ) : error ? (
          <EmptyState
            icon={<Briefcase size={24} color={COLORS.primary[500]} />}
            title="Could not load events"
            description={
              error instanceof Error
                ? error.message
                : "Make sure the backend API is running."
            }
            actionLabel="Retry"
            onAction={() => {
              void refetch();
            }}
          />
        ) : events.length === 0 ? (
          <EmptyState
            icon={<Calendar size={24} color={COLORS.primary[500]} />}
            title="No events posted yet"
            description="Create your first event, pin its location on the map, add staffing roles, and publish."
            actionLabel="Create Event"
            onAction={() => router.push("/(recruiter)/events/create")}
          />
        ) : (
          events.map((event) => {
            const totalRequired = event.job_roles.reduce(
              (sum, r) => sum + r.required_workers,
              0
            );
            const totalReserved = event.job_roles.reduce(
              (sum, r) => sum + r.approved_count,
              0
            );
            const remaining = Math.max(0, totalRequired - totalReserved);

            return (
              <Pressable
                key={event.id}
                onPress={() =>
                  router.push(`/(recruiter)/events/${event.id}` as never)
                }
                className="mb-3.5 rounded-2xl bg-white border border-neutral-100 p-4"
                style={SHADOWS.sm}
              >
                <View className="flex-row items-start justify-between mb-2">
                  <View className="flex-1 pr-3">
                    <Text className="text-lg font-bold text-neutral-950">
                      {event.event_name}
                    </Text>
                    {event.event_category ? (
                      <Text className="text-xs font-semibold text-primary-500 mt-0.5">
                        {event.event_category}
                      </Text>
                    ) : null}
                  </View>
                  <StatusBadge status={event.status} />
                </View>

                <View className="gap-1.5 mt-1">
                  <View className="flex-row items-center">
                    <Calendar size={14} color={COLORS.neutral[500]} />
                    <Text className="ml-2 text-sm text-neutral-700">
                      {formatEventDate(event.event_date)}
                    </Text>
                    <Clock
                      size={14}
                      color={COLORS.neutral[500]}
                      style={{ marginLeft: 12 }}
                    />
                    <Text className="ml-1.5 text-sm text-neutral-700">
                      {formatTimeShort(event.start_time)} –{" "}
                      {formatTimeShort(event.end_time)}
                    </Text>
                  </View>

                  <View className="flex-row items-center">
                    <MapPin size={14} color={COLORS.neutral[500]} />
                    <Text className="ml-2 text-sm text-neutral-600 flex-1">
                      {event.venue_name ? `${event.venue_name}, ` : ""}
                      {event.city}
                    </Text>
                  </View>
                </View>

                <View className="mt-3 pt-3 border-t border-neutral-100 flex-row items-center justify-between flex-wrap gap-1">
                  <Text className="text-xs font-semibold text-neutral-600">
                    Apps: {event.metrics?.applicationsCount ?? 0} • Confirmed:{" "}
                    {event.metrics?.confirmedCount ?? 0} • Open: {remaining}
                  </Text>
                  <View className="flex-row items-center">
                    <Text className="text-xs font-bold text-primary-500 mr-1">
                      Manage
                    </Text>
                    <ChevronRight size={15} color={COLORS.primary[500]} />
                  </View>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
