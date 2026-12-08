import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Check,
  LocateFixed,
  MapPin,
  Search,
  X,
} from "lucide-react-native";
import { COLORS, SHADOWS } from "../constants/design-tokens";
import {
  POPULAR_TAMIL_NADU_IDS,
  TAMIL_NADU_LOCATIONS,
  type TamilNaduLocation,
} from "../constants/tamil-nadu-locations";
import { filterTamilNaduLocations } from "../utils/location.utils";

interface LocationPickerModalProps {
  visible: boolean;
  selectedLocation: string;
  isDetecting: boolean;
  detectionError: string | null;
  detectionNote: string | null;
  onClose: () => void;
  onSelectLocation: (locationLabel: string) => void;
  onDetectLocation: () => Promise<void>;
}

export function LocationPickerModal({
  visible,
  selectedLocation,
  isDetecting,
  detectionError,
  detectionNote,
  onClose,
  onSelectLocation,
  onDetectLocation,
}: LocationPickerModalProps) {
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState("");

  const popularLocations = useMemo(() => {
    return POPULAR_TAMIL_NADU_IDS.map((id) =>
      TAMIL_NADU_LOCATIONS.find((item) => item.id === id)
    ).filter((item): item is TamilNaduLocation => Boolean(item));
  }, []);

  const filteredLocations = useMemo(
    () => filterTamilNaduLocations(searchQuery),
    [searchQuery]
  );

  const handleChoose = (label: string) => {
    onSelectLocation(label);
    setSearchQuery("");
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        className="flex-1 justify-end bg-black/50"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable
          className="flex-1"
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close location selector"
        />

        <View
          className="bg-neutral-50 rounded-t-3xl max-h-[88%] overflow-hidden"
          style={[{ paddingBottom: Math.max(insets.bottom, 16) }, SHADOWS.lg]}
        >
          {/* Sheet handle */}
          <View className="items-center pt-2.5 pb-1 bg-white">
            <View className="w-10 h-1 rounded-full bg-neutral-200" />
          </View>

          {/* Header */}
          <View className="flex-row items-center justify-between px-5 py-3 bg-white border-b border-neutral-100">
            <View className="flex-1 pr-3">
              <Text className="text-xl font-bold text-neutral-950">
                Select Your Location
              </Text>
              <Text className="text-xs text-neutral-500 mt-0.5">
                Tamil Nadu districts, cities & towns
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              className="w-10 h-10 rounded-full bg-neutral-100 items-center justify-center"
              accessibilityRole="button"
              accessibilityLabel="Close location picker"
            >
              <X size={20} color={COLORS.neutral[700]} />
            </Pressable>
          </View>

          {/* Search input & GPS trigger */}
          <View className="px-5 pt-3.5 pb-3 bg-white border-b border-neutral-100">
            <View className="flex-row items-center min-h-[46px] rounded-lg border border-neutral-200 bg-neutral-50 px-3.5">
              <Search size={18} color={COLORS.neutral[500]} />
              <TextInput
                className="flex-1 ml-2.5 py-2 text-base text-neutral-950"
                placeholder="Search Chennai, Kariapatti, Kovilpatti..."
                placeholderTextColor={COLORS.neutral[400]}
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoCorrect={false}
                returnKeyType="search"
                accessibilityLabel="Search Tamil Nadu locations"
              />
              {searchQuery.length > 0 ? (
                <Pressable
                  onPress={() => setSearchQuery("")}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                >
                  <X size={16} color={COLORS.neutral[500]} />
                </Pressable>
              ) : null}
            </View>

            <Pressable
              disabled={isDetecting}
              onPress={() => {
                void onDetectLocation();
              }}
              className={`mt-3 flex-row items-center justify-center min-h-[44px] rounded-lg border border-primary-200 bg-primary-50 px-4 ${
                isDetecting ? "opacity-75" : ""
              }`}
              accessibilityRole="button"
              accessibilityLabel="Detect my current location"
            >
              {isDetecting ? (
                <ActivityIndicator size="small" color={COLORS.primary[500]} />
              ) : (
                <LocateFixed size={17} color={COLORS.primary[500]} />
              )}
              <Text className="ml-2 text-sm font-semibold text-primary-600">
                {isDetecting ? "Detecting your location..." : "Detect my location"}
              </Text>
            </Pressable>

            {detectionError ? (
              <Text
                className="text-xs font-medium text-error mt-2"
                accessibilityRole="alert"
              >
                {detectionError}
              </Text>
            ) : detectionNote ? (
              <Text className="text-xs font-medium text-neutral-600 mt-2">
                {detectionNote}
              </Text>
            ) : null}
          </View>

          {/* Popular Cities quick-select strip */}
          {searchQuery.trim().length === 0 ? (
            <View className="px-5 pt-3.5 pb-2">
              <Text className="text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2.5">
                Popular Cities
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                <View className="flex-row gap-2 pb-1">
                  {popularLocations.map((city) => {
                    const isSelected = selectedLocation === city.displayLabel;
                    return (
                      <Pressable
                        key={city.id}
                        onPress={() => handleChoose(city.displayLabel)}
                        className={`flex-row items-center rounded-full border px-3.5 py-2 ${
                          isSelected
                            ? "border-primary-500 bg-primary-500"
                            : "border-neutral-200 bg-white"
                        }`}
                        accessibilityRole="button"
                        accessibilityLabel={`Select ${city.name}`}
                      >
                        <Text
                          className={`text-sm font-medium ${
                            isSelected ? "text-white" : "text-neutral-800"
                          }`}
                        >
                          {city.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          ) : null}

          {/* Full Searchable List */}
          <FlatList
            data={filteredLocations}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16 }}
            ListHeaderComponent={
              <Text className="text-xs font-bold uppercase tracking-wider text-neutral-500 mt-2 mb-2">
                {searchQuery.trim()
                  ? `Matching Locations (${filteredLocations.length})`
                  : "All Tamil Nadu Districts, Cities & Towns"}
              </Text>
            }
            ListEmptyComponent={
              <View className="items-center justify-center py-10 px-4">
                <MapPin size={28} color={COLORS.neutral[400]} />
                <Text className="text-base font-semibold text-neutral-800 mt-2.5 text-center">
                  No Tamil Nadu location matched &ldquo;{searchQuery.trim()}&rdquo;
                </Text>
                <Text className="text-xs text-neutral-500 mt-1 text-center">
                  Try searching a nearby district or town name, or use Detect my location.
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const isSelected = selectedLocation === item.displayLabel;
              return (
                <Pressable
                  onPress={() => handleChoose(item.displayLabel)}
                  className={`flex-row items-center justify-between rounded-xl border mb-2 px-4 py-3 ${
                    isSelected
                      ? "border-primary-500 bg-primary-50"
                      : "border-neutral-200 bg-white"
                  }`}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${item.displayLabel}`}
                >
                  <View className="flex-row items-center flex-1 pr-3">
                    <MapPin
                      size={17}
                      color={
                        isSelected ? COLORS.primary[500] : COLORS.neutral[500]
                      }
                    />
                    <View className="ml-3 flex-1">
                      <Text
                        className={`text-base font-semibold ${
                          isSelected ? "text-primary-700" : "text-neutral-950"
                        }`}
                      >
                        {item.name}
                      </Text>
                      <Text className="text-xs text-neutral-500 mt-0.5">
                        {item.district} District • {item.category}
                      </Text>
                    </View>
                  </View>

                  {isSelected ? (
                    <Check size={18} color={COLORS.primary[500]} />
                  ) : null}
                </Pressable>
              );
            }}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
