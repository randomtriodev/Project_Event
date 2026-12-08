import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { X } from "lucide-react-native";
import { FormInput } from "../../components/FormInput";
import { COLORS, SHADOWS } from "../../constants/design-tokens";
import type {
  DiscoveryFilterParams,
  PreferredTimeOption,
  SortByOption,
} from "../../types/marketplace.types";

interface FilterJobsModalProps {
  visible: boolean;
  filters: DiscoveryFilterParams;
  availableRoles?: string[];
  onClose: () => void;
  onApply: (next: DiscoveryFilterParams) => void;
  onReset: () => void;
}

const TIME_OPTIONS: ReadonlyArray<{
  key: PreferredTimeOption;
  label: string;
}> = [
  { key: "morning", label: "Morning" },
  { key: "afternoon", label: "Afternoon" },
  { key: "evening", label: "Evening" },
  { key: "night", label: "Night" },
];

const SORT_OPTIONS: ReadonlyArray<{ key: SortByOption; label: string }> = [
  { key: "date_asc", label: "Date: Earliest" },
  { key: "date_desc", label: "Date: Latest" },
  { key: "pay_desc", label: "Pay: Highest" },
  { key: "pay_asc", label: "Pay: Lowest" },
  { key: "nearest", label: "Nearest" },
  { key: "recent", label: "Recent" },
];

const CATEGORIES = ["Wedding", "Corporate", "Concert", "Exhibition", "Festival"];

export function FilterJobsModal({
  visible,
  filters,
  onClose,
  onApply,
  onReset,
}: FilterJobsModalProps) {
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [radiusKm, setRadiusKm] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [eventCategory, setEventCategory] = useState("");
  const [minPay, setMinPay] = useState("");
  const [maxPay, setMaxPay] = useState("");
  const [preferredTime, setPreferredTime] = useState<
    PreferredTimeOption | undefined
  >(undefined);
  const [sortBy, setSortBy] = useState<SortByOption>("date_asc");

  useEffect(() => {
    if (!visible) return;
    setCity(filters.city ?? "");
    setDistrict(filters.district ?? "");
    setRadiusKm(filters.radiusKm ? String(filters.radiusKm) : "");
    setEventDate(filters.eventDate ?? "");
    setStartDate(filters.startDate ?? "");
    setEndDate(filters.endDate ?? "");
    setRoleTitle(filters.roleTitle ?? "");
    setEventCategory(filters.eventCategory ?? "");
    setMinPay(filters.minPay !== undefined ? String(filters.minPay) : "");
    setMaxPay(filters.maxPay !== undefined ? String(filters.maxPay) : "");
    setPreferredTime(filters.preferredTime);
    setSortBy(filters.sortBy ?? "date_asc");
  }, [visible, filters]);

  const handleApply = () => {
    const minNum = minPay.trim() ? Number.parseFloat(minPay.trim()) : undefined;
    const maxNum = maxPay.trim() ? Number.parseFloat(maxPay.trim()) : undefined;
    const radNum = radiusKm.trim()
      ? Number.parseFloat(radiusKm.trim())
      : undefined;
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

    onApply({
      ...filters,
      city: city.trim() || undefined,
      district: district.trim() || undefined,
      radiusKm: Number.isFinite(radNum) && (radNum ?? 0) > 0 ? radNum : undefined,
      eventDate: dateRegex.test(eventDate.trim())
        ? eventDate.trim()
        : undefined,
      startDate: dateRegex.test(startDate.trim())
        ? startDate.trim()
        : undefined,
      endDate: dateRegex.test(endDate.trim()) ? endDate.trim() : undefined,
      roleTitle: roleTitle.trim() || undefined,
      eventCategory: eventCategory.trim() || undefined,
      minPay: Number.isFinite(minNum) ? minNum : undefined,
      maxPay: Number.isFinite(maxNum) ? maxNum : undefined,
      preferredTime,
      sortBy,
      page: 1,
    });
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        className="flex-1 justify-end bg-black/50"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          className="rounded-t-3xl bg-white max-h-[90%] px-5 pt-4 pb-6"
          style={SHADOWS.lg}
        >
          <View className="flex-row items-center justify-between pb-3 border-b border-neutral-100">
            <Text className="text-xl font-bold text-neutral-950">
              Filter & Sort Jobs
            </Text>
            <Pressable
              onPress={onClose}
              className="w-9 h-9 rounded-full bg-neutral-100 items-center justify-center"
            >
              <X size={18} color={COLORS.neutral[700]} />
            </Pressable>
          </View>

          <ScrollView className="mt-3" keyboardShouldPersistTaps="handled">
            {/* Sort By */}
            <Text className="text-sm font-semibold text-neutral-800 mb-2">
              Sort By
            </Text>
            <View className="flex-row flex-wrap gap-2 mb-4">
              {SORT_OPTIONS.map((opt) => {
                const active = sortBy === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setSortBy(opt.key)}
                    className={`rounded-full border px-3 py-1.5 ${
                      active
                        ? "border-primary-500 bg-primary-500"
                        : "border-neutral-200 bg-neutral-50"
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        active ? "text-white" : "text-neutral-700"
                      }`}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Preferred Time */}
            <Text className="text-sm font-semibold text-neutral-800 mb-2">
              Preferred Shift Time
            </Text>
            <View className="flex-row flex-wrap gap-2 mb-4">
              {TIME_OPTIONS.map((t) => {
                const active = preferredTime === t.key;
                return (
                  <Pressable
                    key={t.key}
                    onPress={() =>
                      setPreferredTime(active ? undefined : t.key)
                    }
                    className={`rounded-full border px-3.5 py-1.5 ${
                      active
                        ? "border-primary-500 bg-primary-500"
                        : "border-neutral-200 bg-neutral-50"
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        active ? "text-white" : "text-neutral-700"
                      }`}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Category */}
            <Text className="text-sm font-semibold text-neutral-800 mb-2">
              Event Category
            </Text>
            <View className="flex-row flex-wrap gap-2 mb-4">
              {CATEGORIES.map((cat) => {
                const active = eventCategory === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setEventCategory(active ? "" : cat)}
                    className={`rounded-full border px-3 py-1.5 ${
                      active
                        ? "border-primary-500 bg-primary-500"
                        : "border-neutral-200 bg-neutral-50"
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        active ? "text-white" : "text-neutral-700"
                      }`}
                    >
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View className="flex-row gap-3">
              <View className="flex-1">
                <FormInput
                  label="City"
                  required={false}
                  placeholder="e.g. Chennai"
                  value={city}
                  onChangeText={setCity}
                />
              </View>
              <View className="flex-1">
                <FormInput
                  label="District"
                  required={false}
                  placeholder="e.g. Virudhunagar"
                  value={district}
                  onChangeText={setDistrict}
                />
              </View>
            </View>

            <View className="flex-row gap-3">
              <View className="flex-1">
                <FormInput
                  label="Job role"
                  required={false}
                  placeholder="Custom or standard role"
                  value={roleTitle}
                  onChangeText={setRoleTitle}
                />
              </View>
              <View className="flex-1">
                <FormInput
                  label="Nearby radius (km)"
                  required={false}
                  placeholder="e.g. 25"
                  keyboardType="numeric"
                  value={radiusKm}
                  onChangeText={(t) => setRadiusKm(t.replace(/[^0-9]/g, ""))}
                />
              </View>
            </View>

            <FormInput
              label="Single event date (YYYY-MM-DD)"
              required={false}
              placeholder="e.g. 2027-02-20"
              value={eventDate}
              onChangeText={(v) => {
                setEventDate(v);
                if (v) {
                  setStartDate("");
                  setEndDate("");
                }
              }}
            />

            <View className="flex-row gap-3">
              <View className="flex-1">
                <FormInput
                  label="Range start"
                  required={false}
                  placeholder="YYYY-MM-DD"
                  value={startDate}
                  onChangeText={(v) => {
                    setStartDate(v);
                    if (v) setEventDate("");
                  }}
                />
              </View>
              <View className="flex-1">
                <FormInput
                  label="Range end"
                  required={false}
                  placeholder="YYYY-MM-DD"
                  value={endDate}
                  onChangeText={(v) => {
                    setEndDate(v);
                    if (v) setEventDate("");
                  }}
                />
              </View>
            </View>

            <View className="flex-row gap-3">
              <View className="flex-1">
                <FormInput
                  label="Min pay (₹)"
                  required={false}
                  placeholder="500"
                  keyboardType="numeric"
                  value={minPay}
                  onChangeText={(t) => setMinPay(t.replace(/[^0-9]/g, ""))}
                />
              </View>
              <View className="flex-1">
                <FormInput
                  label="Max pay (₹)"
                  required={false}
                  placeholder="2500"
                  keyboardType="numeric"
                  value={maxPay}
                  onChangeText={(t) => setMaxPay(t.replace(/[^0-9]/g, ""))}
                />
              </View>
            </View>

            <View className="flex-row gap-3 mt-2">
              <Pressable
                onPress={() => {
                  onReset();
                  onClose();
                }}
                className="flex-1 items-center justify-center min-h-[46px] rounded-xl border border-neutral-200 bg-neutral-50"
              >
                <Text className="text-base font-bold text-neutral-700">
                  Reset All
                </Text>
              </Pressable>
              <Pressable
                onPress={handleApply}
                className="flex-[1.5] items-center justify-center min-h-[46px] rounded-xl bg-primary-500"
              >
                <Text className="text-base font-bold text-white">
                  Apply Filters
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
