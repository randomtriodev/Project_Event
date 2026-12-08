import { useMemo } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { CalendarDays, MapPin, RotateCcw, SlidersHorizontal } from "lucide-react-native";
import { COLORS, SHADOWS } from "../../constants/design-tokens";
import type { DiscoveryFilterParams } from "../../types/marketplace.types";
import { getKolkataDateChips } from "../../utils/format.utils";

interface BookMyShowDateStripProps {
  filters: DiscoveryFilterParams;
  availableRoles: string[];
  onChangeFilters: (updater: (prev: DiscoveryFilterParams) => DiscoveryFilterParams) => void;
  onOpenCalendarModal: () => void;
  onOpenFilterModal: () => void;
  onOpenLocationModal: () => void;
}

const STANDARD_ROLES = [
  "Waiter",
  "Server",
  "Receptionist",
  "Security",
  "Event Helper",
  "Cleaner",
  "Bartender",
  "Cook",
];

export function BookMyShowDateStrip({
  filters,
  availableRoles,
  onChangeFilters,
  onOpenCalendarModal,
  onOpenFilterModal,
  onOpenLocationModal,
}: BookMyShowDateStripProps) {
  const dateChips = useMemo(() => getKolkataDateChips(7), []);

  const mergedRoles = useMemo(() => {
    const set = new Set([...STANDARD_ROLES, ...availableRoles]);
    return Array.from(set);
  }, [availableRoles]);

  const hasAnyFilter = Boolean(
    filters.eventDate ||
      filters.startDate ||
      filters.endDate ||
      filters.city ||
      filters.district ||
      filters.radiusKm ||
      filters.roleTitle ||
      filters.eventCategory ||
      filters.minPay !== undefined ||
      filters.maxPay !== undefined ||
      filters.preferredTime ||
      (filters.sortBy && filters.sortBy !== "date_asc")
  );

  const isAllDates = !filters.eventDate && !filters.startDate && !filters.endDate;

  return (
    <View className="bg-white border-b border-neutral-100 pb-3 pt-2.5">
      {/* Row 1: BookMyShow-style Horizontal Date Selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
      >
        <Pressable
          onPress={() =>
            onChangeFilters((prev) => ({
              ...prev,
              eventDate: undefined,
              startDate: undefined,
              endDate: undefined,
              page: 1,
            }))
          }
          className={`items-center justify-center rounded-xl border px-3.5 py-2 min-w-[66px] ${
            isAllDates
              ? "border-primary-500 bg-primary-500"
              : "border-neutral-200 bg-white"
          }`}
          style={isAllDates ? SHADOWS.sm : undefined}
        >
          <Text
            className={`text-[11px] font-bold uppercase ${
              isAllDates ? "text-primary-100" : "text-neutral-500"
            }`}
          >
            ALL
          </Text>
          <Text
            className={`text-sm font-bold mt-0.5 ${
              isAllDates ? "text-white" : "text-neutral-900"
            }`}
          >
            Dates
          </Text>
        </Pressable>

        {dateChips.map((chip) => {
          const isSelected = filters.eventDate === chip.isoDate;
          return (
            <Pressable
              key={chip.isoDate}
              onPress={() =>
                onChangeFilters((prev) => ({
                  ...prev,
                  eventDate:
                    prev.eventDate === chip.isoDate ? undefined : chip.isoDate,
                  startDate: undefined,
                  endDate: undefined,
                  page: 1,
                }))
              }
              className={`items-center justify-center rounded-xl border px-3 py-1.5 min-w-[62px] ${
                isSelected
                  ? "border-primary-500 bg-primary-500"
                  : "border-neutral-200 bg-white"
              }`}
              style={isSelected ? SHADOWS.sm : undefined}
            >
              <Text
                className={`text-[10px] font-bold uppercase ${
                  isSelected ? "text-primary-100" : "text-neutral-500"
                }`}
              >
                {chip.weekday}
              </Text>
              <Text
                className={`text-lg font-bold leading-5 ${
                  isSelected ? "text-white" : "text-neutral-950"
                }`}
              >
                {chip.dayNum}
              </Text>
              <Text
                className={`text-[10px] font-bold uppercase ${
                  isSelected ? "text-primary-100" : "text-neutral-500"
                }`}
              >
                {chip.month}
              </Text>
            </Pressable>
          );
        })}

        <Pressable
          onPress={onOpenCalendarModal}
          className={`items-center justify-center rounded-xl border px-3.5 py-2 ${
            filters.startDate || (filters.eventDate && !dateChips.some((c) => c.isoDate === filters.eventDate))
              ? "border-primary-500 bg-primary-50"
              : "border-neutral-200 bg-neutral-50"
          }`}
          accessibilityRole="button"
          accessibilityLabel="Pick custom date or range"
        >
          <CalendarDays size={18} color={COLORS.primary[500]} />
          <Text className="text-[10px] font-bold text-primary-600 mt-1">
            Custom
          </Text>
        </Pressable>
      </ScrollView>

      {/* Row 2: Horizontal Filter Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="mt-3"
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
      >
        <Pressable
          onPress={onOpenFilterModal}
          className="flex-row items-center rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5"
        >
          <SlidersHorizontal size={13} color={COLORS.primary[500]} />
          <Text className="ml-1.5 text-xs font-bold text-neutral-800">
            Filters
          </Text>
        </Pressable>

        <Pressable
          onPress={onOpenLocationModal}
          className={`flex-row items-center rounded-full border px-3 py-1.5 ${
            filters.city || filters.radiusKm
              ? "border-primary-500 bg-primary-50"
              : "border-neutral-200 bg-white"
          }`}
        >
          <MapPin
            size={12}
            color={
              filters.city || filters.radiusKm
                ? COLORS.primary[500]
                : COLORS.neutral[600]
            }
          />
          <Text
            className={`ml-1 text-xs font-semibold ${
              filters.city || filters.radiusKm
                ? "text-primary-600"
                : "text-neutral-700"
            }`}
          >
            {filters.city
              ? filters.city
              : filters.radiusKm
                ? `Within ${filters.radiusKm}km`
                : "Location"}
          </Text>
        </Pressable>

        {mergedRoles.slice(0, 8).map((role) => {
          const active =
            filters.roleTitle?.toLowerCase() === role.toLowerCase();
          return (
            <Pressable
              key={role}
              onPress={() =>
                onChangeFilters((prev) => ({
                  ...prev,
                  roleTitle: active ? undefined : role,
                  page: 1,
                }))
              }
              className={`rounded-full border px-3 py-1.5 ${
                active
                  ? "border-primary-500 bg-primary-500"
                  : "border-neutral-200 bg-white"
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  active ? "text-white" : "text-neutral-700"
                }`}
              >
                {role}
              </Text>
            </Pressable>
          );
        })}

        {hasAnyFilter ? (
          <Pressable
            onPress={() =>
              onChangeFilters((prev) => ({
                search: prev.search,
                page: 1,
                limit: prev.limit ?? 8,
                sortBy: "date_asc",
              }))
            }
            className="flex-row items-center rounded-full border border-red-200 bg-primary-50 px-3 py-1.5"
          >
            <RotateCcw size={12} color={COLORS.primary[600]} />
            <Text className="ml-1 text-xs font-bold text-primary-600">
              Reset
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}
