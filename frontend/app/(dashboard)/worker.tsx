import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { Redirect, useRouter } from "expo-router";
import {
  Briefcase,
  Calendar,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  IndianRupee,
  List,
  LogOut,
  Map as MapIcon,
  MapPin,
  Search,
  User as UserIcon,
  X,
} from "lucide-react-native";
import { EmptyState } from "../../src/components/EmptyState";
import { LocationPickerModal } from "../../src/components/LocationPickerModal";
import { OsmMapView } from "../../src/components/maps/OsmMapView";
import { NotificationBellButton } from "../../src/components/NotificationBellButton";
import { COLORS, SHADOWS } from "../../src/constants/design-tokens";
import { BookMyShowDateStrip } from "../../src/features/worker/BookMyShowDateStrip";
import { FilterJobsModal } from "../../src/features/worker/FilterJobsModal";
import { useAuth } from "../../src/hooks/useAuth";
import { useDebounce } from "../../src/hooks/useDebounce";
import { useLocationDetector } from "../../src/hooks/useLocationDetector";
import { getDashboardRouteForRole } from "../../src/lib/auth";
import {
  fetchPublishedEvents,
  fetchWorkerAssignments,
} from "../../src/services/marketplace.service";
import type {
  DiscoveryFilterParams,
  MarketplaceEvent,
} from "../../src/types/marketplace.types";
import {
  formatEventDate,
  formatInr,
  formatTimeShort,
} from "../../src/utils/format.utils";

export default function WorkerDashboardScreen() {
  const router = useRouter();
  const { session, profile, logout } = useAuth();
  const {
    isDetecting,
    detectionError,
    detectionNote,
    detectCurrentLocation,
    clearDetectionStatus,
  } = useLocationDetector();

  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [selectedMapEvent, setSelectedMapEvent] =
    useState<MarketplaceEvent | null>(null);
  const [searchText, setSearchText] = useState("");
  const debouncedSearch = useDebounce(searchText, 350);
  const [filters, setFilters] = useState<DiscoveryFilterParams>({
    page: 1,
    limit: 8,
    sortBy: "date_asc",
  });
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  const activeFilters: DiscoveryFilterParams = {
    ...filters,
    search: debouncedSearch.trim() || undefined,
  };

  const {
    data: discovery,
    isLoading: isLoadingJobs,
    isRefetching,
    error: jobsError,
    refetch: refetchJobs,
  } = useQuery({
    queryKey: ["published-events", activeFilters],
    queryFn: () => fetchPublishedEvents(activeFilters),
    enabled: Boolean(session && profile?.role === "worker"),
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ["worker-assignments"],
    queryFn: fetchWorkerAssignments,
    enabled: Boolean(session && profile?.role === "worker"),
  });

  const events = discovery?.items ?? [];
  const availableRoles = discovery?.availableRoles ?? [];
  const pagination = discovery?.pagination ?? {
    page: 1,
    limit: 8,
    total: 0,
    totalPages: 1,
  };

  const mapMarkers = useMemo(
    () =>
      events
        .filter((e) => e.latitude !== null && e.longitude !== null)
        .map((e) => ({
          id: e.id,
          title: e.event_name,
          subtitle: `${e.city} • ${formatEventDate(e.event_date)}`,
          latitude: e.latitude!,
          longitude: e.longitude!,
          isSelected: selectedMapEvent?.id === e.id,
        })),
    [events, selectedMapEvent]
  );

  if (!session || !profile) {
    return <Redirect href="/(auth)/login" />;
  }

  if (profile.role !== "worker") {
    return <Redirect href={getDashboardRouteForRole(profile.role)} />;
  }

  const awaitingConfirmationCount = assignments.filter(
    (a) => a.status === "awaiting_confirmation"
  ).length;

  return (
    <SafeAreaView className="flex-1 bg-neutral-50" edges={["top", "bottom"]}>
      {/* Red Header */}
      <View className="bg-primary-500 px-5 pt-3.5 pb-4" style={SHADOWS.md}>
        <View className="flex-row items-center justify-between mb-3">
          <View className="flex-1 pr-3">
            <Text className="text-xs font-bold uppercase tracking-wider text-primary-100">
              CrewStage Worker
            </Text>
            <Text className="text-xl font-bold text-white" numberOfLines={1}>
              Hi, {profile.full_name}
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

        {/* Search + List/Map Toggle */}
        <View className="flex-row items-center gap-2">
          <View className="flex-1 flex-row items-center min-h-[44px] rounded-xl bg-white px-3.5">
            <Search size={17} color={COLORS.neutral[500]} />
            <TextInput
              className="flex-1 ml-2 py-2 text-base text-neutral-950"
              placeholder="Search events, roles, or cities..."
              placeholderTextColor={COLORS.neutral[400]}
              value={searchText}
              onChangeText={(text) => {
                setSearchText(text);
                setFilters((prev) => ({ ...prev, page: 1 }));
              }}
            />
            {searchText.length > 0 ? (
              <Pressable onPress={() => setSearchText("")} hitSlop={8}>
                <X size={16} color={COLORS.neutral[500]} />
              </Pressable>
            ) : null}
          </View>

          <Pressable
            onPress={() =>
              setViewMode((prev) => (prev === "list" ? "map" : "list"))
            }
            className="h-[44px] px-3.5 rounded-xl bg-neutral-950 flex-row items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel="Toggle map and list view"
          >
            {viewMode === "list" ? (
              <>
                <MapIcon size={16} color={COLORS.white} />
                <Text className="ml-1.5 text-xs font-bold text-white">Map</Text>
              </>
            ) : (
              <>
                <List size={16} color={COLORS.white} />
                <Text className="ml-1.5 text-xs font-bold text-white">
                  List
                </Text>
              </>
            )}
          </Pressable>
        </View>
      </View>

      {/* BookMyShow-style Horizontal Date Selector + Filter Pills */}
      <BookMyShowDateStrip
        filters={filters}
        availableRoles={availableRoles}
        onChangeFilters={setFilters}
        onOpenCalendarModal={() => setFilterModalOpen(true)}
        onOpenFilterModal={() => setFilterModalOpen(true)}
        onOpenLocationModal={() => setLocationModalOpen(true)}
      />

      {/* Awaiting Confirmation Urgent Banner */}
      {awaitingConfirmationCount > 0 ? (
        <Pressable
          onPress={() => router.push("/(worker)/bookings" as never)}
          className="mx-5 mt-3 rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 flex-row items-center justify-between"
        >
          <View className="flex-1 pr-2">
            <Text className="text-sm font-bold text-amber-900">
              {awaitingConfirmationCount} Shift Offer(s) Awaiting Confirmation
            </Text>
            <Text className="text-xs text-amber-800 mt-0.5">
              Tap to confirm within your 5-minute hold window.
            </Text>
          </View>
          <ChevronRight size={18} color="#92400e" />
        </Pressable>
      ) : null}

      {/* Main Content */}
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 18, paddingBottom: 24 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetchJobs();
            }}
            tintColor={COLORS.primary[500]}
          />
        }
      >
        {viewMode === "map" ? (
          <View>
            {mapMarkers.length > 0 ? (
              <OsmMapView
                mode="discover"
                centerLat={filters.lat ?? mapMarkers[0].latitude}
                centerLng={filters.lng ?? mapMarkers[0].longitude}
                zoom={11}
                height={340}
                markers={mapMarkers}
                onSelectMarker={(eventId) => {
                  const found = events.find((e) => e.id === eventId) ?? null;
                  setSelectedMapEvent(found);
                }}
              />
            ) : (
              <EmptyState
                icon={<MapIcon size={24} color={COLORS.primary[500]} />}
                title="No mapped events for current filters"
                description="Published events with GPS coordinates will appear here as markers. Switch to List view or reset filters."
                actionLabel="Switch to List"
                onAction={() => setViewMode("list")}
              />
            )}

            {selectedMapEvent ? (
              <View
                className="mt-4 rounded-2xl bg-white border border-neutral-100 p-4"
                style={SHADOWS.sm}
              >
                <Text className="text-xs font-bold uppercase text-primary-500">
                  {formatEventDate(selectedMapEvent.event_date)} •{" "}
                  {selectedMapEvent.city}
                </Text>
                <Text className="text-lg font-bold text-neutral-950 mt-0.5">
                  {selectedMapEvent.event_name}
                </Text>
                <Text className="text-xs text-neutral-600 mt-0.5">
                  {selectedMapEvent.address}
                </Text>

                <View className="mt-3 gap-2">
                  {selectedMapEvent.job_roles.map((role) => (
                    <Pressable
                      key={role.id}
                      onPress={() =>
                        router.push(`/(worker)/jobs/${role.id}` as never)
                      }
                      className="flex-row items-center justify-between rounded-xl bg-neutral-50 border border-neutral-200 px-3.5 py-2.5"
                    >
                      <View>
                        <Text className="text-sm font-bold text-neutral-950">
                          {role.role_title}
                        </Text>
                        <Text className="text-xs text-neutral-600">
                          {role.remaining_vacancies} open •{" "}
                          {formatInr(role.pay_amount)}
                        </Text>
                      </View>
                      <ChevronRight size={16} color={COLORS.primary[500]} />
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        ) : isLoadingJobs ? (
          <View className="py-14 items-center">
            <ActivityIndicator size="large" color={COLORS.primary[500]} />
            <Text className="mt-3 text-sm text-neutral-600">
              Loading event shifts...
            </Text>
          </View>
        ) : jobsError ? (
          <EmptyState
            icon={<Briefcase size={24} color={COLORS.primary[500]} />}
            title="Could not load jobs"
            description={
              jobsError instanceof Error
                ? jobsError.message
                : "Make sure the backend API is running."
            }
            actionLabel="Retry"
            onAction={() => {
              void refetchJobs();
            }}
          />
        ) : events.length === 0 ? (
          <EmptyState
            icon={<Briefcase size={24} color={COLORS.primary[500]} />}
            title="No matching jobs found"
            description="Try selecting All Dates or clearing some filters to see more open event shifts."
          />
        ) : (
          <>
            {events.map((event) =>
              event.job_roles.map((role) => (
                <Pressable
                  key={role.id}
                  onPress={() =>
                    router.push(`/(worker)/jobs/${role.id}` as never)
                  }
                  className="mb-3.5 rounded-2xl bg-white border border-neutral-100 p-4"
                  style={SHADOWS.sm}
                >
                  <View className="flex-row items-start justify-between">
                    <View className="flex-1 pr-3">
                      <Text className="text-xs font-bold uppercase tracking-wider text-primary-500">
                        {event.event_name}
                      </Text>
                      <Text className="text-lg font-bold text-neutral-950 mt-0.5">
                        {role.role_title}
                      </Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-lg font-bold text-neutral-950">
                        {formatInr(role.pay_amount)}
                      </Text>
                      <Text className="text-xs text-neutral-500">per shift</Text>
                    </View>
                  </View>

                  <View className="gap-1.5 mt-2">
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

                    <View className="flex-row items-center justify-between">
                      <View className="flex-row items-center flex-1 pr-2">
                        <MapPin size={14} color={COLORS.neutral[500]} />
                        <Text
                          className="ml-2 text-sm text-neutral-600 flex-1"
                          numberOfLines={1}
                        >
                          {event.venue_name ? `${event.venue_name}, ` : ""}
                          {event.city}
                        </Text>
                      </View>
                      {event.distance_km !== null &&
                      event.distance_km !== undefined ? (
                        <Text className="text-xs font-semibold text-primary-600">
                          {event.distance_km} km
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  {role.skills_required.length > 0 ? (
                    <View className="flex-row flex-wrap gap-1.5 mt-2.5">
                      {role.skills_required.slice(0, 4).map((skill) => (
                        <View
                          key={skill}
                          className="rounded-full bg-neutral-100 px-2.5 py-1"
                        >
                          <Text className="text-xs font-medium text-neutral-700">
                            {skill}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  <View className="mt-3 pt-2.5 border-t border-neutral-100 flex-row items-center justify-between">
                    <Text
                      className={`text-xs font-bold ${
                        role.remaining_vacancies > 0
                          ? "text-green-700"
                          : "text-error"
                      }`}
                    >
                      {role.remaining_vacancies > 0
                        ? `${role.remaining_vacancies} of ${role.required_workers} spots open`
                        : "Currently reserved / full"}
                    </Text>
                    <View className="flex-row items-center">
                      <Text className="text-xs font-bold text-primary-500 mr-1">
                        Details
                      </Text>
                      <ChevronRight size={14} color={COLORS.primary[500]} />
                    </View>
                  </View>
                </Pressable>
              ))
            )}

            {pagination.totalPages > 1 ? (
              <View className="flex-row items-center justify-between mt-2">
                <Pressable
                  disabled={pagination.page <= 1}
                  onPress={() =>
                    setFilters((prev) => ({
                      ...prev,
                      page: Math.max(1, (prev.page ?? 1) - 1),
                    }))
                  }
                  className={`flex-row items-center rounded-xl border border-neutral-200 bg-white px-4 py-2 ${
                    pagination.page <= 1 ? "opacity-40" : ""
                  }`}
                >
                  <ChevronLeft size={16} color={COLORS.neutral[800]} />
                  <Text className="ml-1 text-sm font-semibold text-neutral-800">
                    Prev
                  </Text>
                </Pressable>

                <Text className="text-xs font-semibold text-neutral-600">
                  Page {pagination.page} of {pagination.totalPages}
                </Text>

                <Pressable
                  disabled={pagination.page >= pagination.totalPages}
                  onPress={() =>
                    setFilters((prev) => ({
                      ...prev,
                      page: (prev.page ?? 1) + 1,
                    }))
                  }
                  className={`flex-row items-center rounded-xl border border-neutral-200 bg-white px-4 py-2 ${
                    pagination.page >= pagination.totalPages ? "opacity-40" : ""
                  }`}
                >
                  <Text className="mr-1 text-sm font-semibold text-neutral-800">
                    Next
                  </Text>
                  <ChevronRight size={16} color={COLORS.neutral[800]} />
                </Pressable>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* Bottom Worker Tab Navigation */}
      <View className="flex-row bg-white border-t border-neutral-200 px-2 py-2">
        <Pressable className="flex-1 items-center py-1">
          <Briefcase size={18} color={COLORS.primary[500]} />
          <Text className="text-[11px] font-bold text-primary-500 mt-0.5">
            Jobs
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.push("/(worker)/bookings" as never)}
          className="flex-1 items-center py-1"
        >
          <CalendarCheck size={18} color={COLORS.neutral[600]} />
          <Text className="text-[11px] font-semibold text-neutral-700 mt-0.5">
            Bookings
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.push("/(worker)/applications" as never)}
          className="flex-1 items-center py-1"
        >
          <Search size={18} color={COLORS.neutral[600]} />
          <Text className="text-[11px] font-semibold text-neutral-700 mt-0.5">
            Applied
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.push("/(worker)/earnings" as never)}
          className="flex-1 items-center py-1"
        >
          <IndianRupee size={18} color={COLORS.neutral[600]} />
          <Text className="text-[11px] font-semibold text-neutral-700 mt-0.5">
            Earnings
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.push("/(worker)/profile" as never)}
          className="flex-1 items-center py-1"
        >
          <UserIcon size={18} color={COLORS.neutral[600]} />
          <Text className="text-[11px] font-semibold text-neutral-700 mt-0.5">
            Profile
          </Text>
        </Pressable>
      </View>

      <FilterJobsModal
        visible={filterModalOpen}
        filters={filters}
        availableRoles={availableRoles}
        onClose={() => setFilterModalOpen(false)}
        onApply={(next) => setFilters(next)}
        onReset={() =>
          setFilters({ page: 1, limit: 8, sortBy: "date_asc" })
        }
      />

      <LocationPickerModal
        visible={locationModalOpen}
        selectedLocation={filters.city ?? ""}
        isDetecting={isDetecting}
        detectionError={detectionError}
        detectionNote={detectionNote}
        onClose={() => setLocationModalOpen(false)}
        onSelectLocation={(label) => {
          clearDetectionStatus();
          const cityOnly = label.split(",")[0]?.trim() || label;
          setFilters((prev) => ({
            ...prev,
            city: cityOnly,
            lat: undefined,
            lng: undefined,
            page: 1,
          }));
        }}
        onDetectLocation={async () => {
          const detected = await detectCurrentLocation();
          if (detected) {
            const cityOnly =
              detected.city ||
              detected.locationLabel.split(",")[0]?.trim() ||
              "";
            setFilters((prev) => ({
              ...prev,
              city: cityOnly || undefined,
              lat: detected.latitude,
              lng: detected.longitude,
              sortBy: "nearest",
              page: 1,
            }));
            setLocationModalOpen(false);
          }
        }}
      />
    </SafeAreaView>
  );
}
