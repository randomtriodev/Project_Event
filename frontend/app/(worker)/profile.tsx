import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { ArrowLeft, Camera, CheckCircle2, Star, User } from "lucide-react-native";
import { FormInput } from "../../src/components/FormInput";
import { COLORS, SHADOWS } from "../../src/constants/design-tokens";
import { supabase } from "../../src/lib/supabase";
import {
  fetchMyReviews,
  fetchWorkerProfile,
  updateWorkerProfile,
} from "../../src/services/marketplace.service";
import type { PreferredTimeOption } from "../../src/types/marketplace.types";

const SHIFT_TIMES: ReadonlyArray<{ key: PreferredTimeOption; label: string }> = [
  { key: "morning", label: "Morning" },
  { key: "afternoon", label: "Afternoon" },
  { key: "evening", label: "Evening" },
  { key: "night", label: "Night" },
];

export default function WorkerProfileScreen() {
  const router = useRouter();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["worker-profile"],
    queryFn: fetchWorkerProfile,
  });

  const { data: myReviews } = useQuery({
    queryKey: ["my-reviews"],
    queryFn: fetchMyReviews,
  });

  const [fullName, setFullName] = useState("");
  const [location, setLocation] = useState("");
  const [skillsText, setSkillsText] = useState("");
  const [experienceYears, setExperienceYears] = useState("0");
  const [experienceSummary, setExperienceSummary] = useState("");
  const [languagesText, setLanguagesText] = useState("");
  const [preferredRolesText, setPreferredRolesText] = useState("");
  const [preferredLocationsText, setPreferredLocationsText] = useState("");
  const [preferredShiftTimes, setPreferredShiftTimes] = useState<
    PreferredTimeOption[]
  >([]);
  const [bio, setBio] = useState("");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  useEffect(() => {
    const p = data?.profile;
    if (!p) return;
    setFullName(p.full_name);
    setLocation(p.location);
    setSkillsText((p.skills ?? []).join(", "));
    setExperienceYears(String(p.experience_years ?? 0));
    setExperienceSummary(p.experience_summary ?? "");
    setLanguagesText((p.languages_known ?? []).join(", "));
    setPreferredRolesText((p.preferred_roles ?? []).join(", "));
    setPreferredLocationsText((p.preferred_locations ?? []).join(", "));
    setPreferredShiftTimes(p.preferred_shift_times ?? []);
    setBio(p.bio ?? "");
    setEmergencyName(p.emergency_contact_name ?? "");
    setEmergencyPhone(p.emergency_contact_phone ?? "");
    setAvatarPath(p.avatar_path ?? null);

    if (p.avatar_path && supabase) {
      void supabase.storage
        .from("worker-avatars")
        .createSignedUrl(p.avatar_path, 3600)
        .then(({ data: signed }) => {
          if (signed?.signedUrl) setAvatarUrl(signed.signedUrl);
        });
    }
  }, [data]);

  const updateMutation = useMutation({
    mutationFn: updateWorkerProfile,
    onSuccess: async () => {
      setErrorMsg(null);
      setStatusMsg("Profile saved successfully!");
      await qc.invalidateQueries({ queryKey: ["worker-profile"] });
    },
    onError: (err) => {
      setStatusMsg(null);
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save profile."
      );
    },
  });

  const handlePickPhoto = async () => {
    setErrorMsg(null);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];

    if (asset.fileSize && asset.fileSize > 2 * 1024 * 1024) {
      setErrorMsg("Profile photo must be 2 MB or smaller.");
      return;
    }

    if (!supabase || !data?.profile.id) {
      setErrorMsg("Supabase Storage is not available right now.");
      return;
    }

    setUploadingPhoto(true);
    try {
      const ext = (asset.mimeType?.split("/")[1] || "jpg").replace("jpeg", "jpg");
      const storagePath = `${data.profile.id}/avatar-${Date.now()}.${ext}`;
      const response = await fetch(asset.uri);
      const blob = await response.blob();

      const { error: uploadErr } = await supabase.storage
        .from("worker-avatars")
        .upload(storagePath, blob, {
          contentType: asset.mimeType || "image/jpeg",
          upsert: true,
        });

      if (uploadErr) {
        throw new Error(uploadErr.message);
      }

      setAvatarPath(storagePath);
      setAvatarUrl(asset.uri);
      await updateMutation.mutateAsync({ avatarPath: storagePath });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to upload photo."
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const splitList = (raw: string) =>
    raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  const completionPercent = data?.completionPercent ?? 0;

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
            Worker Profile
          </Text>
          <Text className="text-xs text-neutral-500">
            {completionPercent}% complete
            {myReviews?.averageRating
              ? ` • ${myReviews.averageRating} ★ (${myReviews.receivedCount})`
              : ""}
          </Text>
        </View>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={COLORS.primary[500]} />
        </View>
      ) : (
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
            keyboardShouldPersistTaps="handled"
          >
            {/* Completion Progress Bar */}
            <View
              className="rounded-2xl bg-white border border-neutral-100 p-4 mb-4"
              style={SHADOWS.sm}
            >
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-sm font-bold text-neutral-900">
                  Profile Completion
                </Text>
                <Text className="text-sm font-bold text-primary-500">
                  {completionPercent}%
                </Text>
              </View>
              <View className="h-2.5 rounded-full bg-neutral-100 overflow-hidden">
                <View
                  className="h-full rounded-full bg-primary-500"
                  style={{ width: `${completionPercent}%` }}
                />
              </View>

              {/* Avatar */}
              <View className="flex-row items-center mt-4">
                <View className="w-16 h-16 rounded-full bg-primary-50 border border-primary-200 items-center justify-center overflow-hidden mr-4">
                  {avatarUrl ? (
                    <Image
                      source={{ uri: avatarUrl }}
                      className="w-full h-full"
                    />
                  ) : (
                    <User size={28} color={COLORS.primary[500]} />
                  )}
                </View>

                <Pressable
                  disabled={uploadingPhoto}
                  onPress={() => {
                    void handlePickPhoto();
                  }}
                  className="flex-row items-center rounded-xl border border-primary-200 bg-primary-50 px-4 py-2.5"
                >
                  {uploadingPhoto ? (
                    <ActivityIndicator size="small" color={COLORS.primary[500]} />
                  ) : (
                    <Camera size={16} color={COLORS.primary[500]} />
                  )}
                  <Text className="ml-2 text-sm font-bold text-primary-600">
                    {uploadingPhoto ? "Uploading..." : "Change Photo"}
                  </Text>
                </Pressable>
              </View>
            </View>

            {statusMsg ? (
              <View className="mb-4 flex-row items-center rounded-xl border border-green-200 bg-green-50 p-3.5">
                <CheckCircle2 size={18} color="#15803d" />
                <Text className="ml-2 text-sm font-semibold text-green-800">
                  {statusMsg}
                </Text>
              </View>
            ) : null}

            {errorMsg ? (
              <View className="mb-4 rounded-xl border border-red-200 bg-primary-50 p-3.5">
                <Text className="text-sm font-medium text-error">
                  {errorMsg}
                </Text>
              </View>
            ) : null}

            <View
              className="rounded-2xl bg-white border border-neutral-100 p-5"
              style={SHADOWS.sm}
            >
              <FormInput
                label="Full name"
                value={fullName}
                onChangeText={setFullName}
              />
              <FormInput
                label="Primary location"
                value={location}
                onChangeText={setLocation}
              />
              <FormInput
                label="Skills (comma-separated)"
                required={false}
                placeholder="Serving, Stage Setup, Housekeeping"
                value={skillsText}
                onChangeText={setSkillsText}
              />
              <View className="flex-row gap-3">
                <View className="flex-1">
                  <FormInput
                    label="Years experience"
                    required={false}
                    keyboardType="number-pad"
                    value={experienceYears}
                    onChangeText={(t) =>
                      setExperienceYears(t.replace(/[^0-9]/g, ""))
                    }
                  />
                </View>
                <View className="flex-[1.5]">
                  <FormInput
                    label="Languages known"
                    required={false}
                    placeholder="Tamil, English"
                    value={languagesText}
                    onChangeText={setLanguagesText}
                  />
                </View>
              </View>

              <FormInput
                label="Experience summary"
                required={false}
                placeholder="Worked 20+ weddings and corporate conferences..."
                value={experienceSummary}
                onChangeText={setExperienceSummary}
                multiline
                numberOfLines={2}
              />

              <FormInput
                label="Preferred job roles"
                required={false}
                placeholder="Waiter, Receptionist, Event Helper"
                value={preferredRolesText}
                onChangeText={setPreferredRolesText}
              />

              <FormInput
                label="Preferred cities/towns"
                required={false}
                placeholder="Madurai, Chennai, Kariapatti"
                value={preferredLocationsText}
                onChangeText={setPreferredLocationsText}
              />

              <Text className="text-sm font-semibold text-neutral-800 mb-2">
                Preferred Working Times
              </Text>
              <View className="flex-row flex-wrap gap-2 mb-4">
                {SHIFT_TIMES.map((st) => {
                  const active = preferredShiftTimes.includes(st.key);
                  return (
                    <Pressable
                      key={st.key}
                      onPress={() =>
                        setPreferredShiftTimes((prev) =>
                          active
                            ? prev.filter((x) => x !== st.key)
                            : [...prev, st.key]
                        )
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
                        {st.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <FormInput
                label="Short bio"
                required={false}
                placeholder="Reliable team player..."
                value={bio}
                onChangeText={setBio}
                multiline
                numberOfLines={3}
              />

              <FormInput
                label="Emergency contact name (optional)"
                required={false}
                value={emergencyName}
                onChangeText={setEmergencyName}
              />

              <FormInput
                label="Emergency contact phone (optional)"
                required={false}
                keyboardType="phone-pad"
                value={emergencyPhone}
                onChangeText={setEmergencyPhone}
              />

              <Pressable
                disabled={updateMutation.isPending}
                onPress={() =>
                  updateMutation.mutate({
                    fullName: fullName.trim(),
                    location: location.trim(),
                    avatarPath,
                    skills: splitList(skillsText),
                    experienceYears:
                      Number.parseInt(experienceYears || "0", 10) || 0,
                    experienceSummary: experienceSummary.trim() || null,
                    languagesKnown: splitList(languagesText),
                    preferredRoles: splitList(preferredRolesText),
                    preferredLocations: splitList(preferredLocationsText),
                    preferredShiftTimes,
                    bio: bio.trim() || null,
                    emergencyContactName: emergencyName.trim() || null,
                    emergencyContactPhone: emergencyPhone.trim() || "",
                  })
                }
                className="mt-2 items-center justify-center min-h-[48px] rounded-xl bg-primary-500 px-5"
              >
                <Text className="text-base font-bold text-white">
                  {updateMutation.isPending ? "Saving..." : "Save Profile"}
                </Text>
              </Pressable>
            </View>

            {myReviews && myReviews.receivedCount > 0 ? (
              <View
                className="mt-4 rounded-2xl bg-white border border-neutral-100 p-5"
                style={SHADOWS.sm}
              >
                <View className="flex-row items-center mb-2">
                  <Star size={18} color="#f59e0b" fill="#f59e0b" />
                  <Text className="ml-2 text-base font-bold text-neutral-950">
                    Reviews Received ({myReviews.averageRating}/5)
                  </Text>
                </View>
                {myReviews.received.slice(0, 5).map((r) => (
                  <View
                    key={r.id}
                    className="py-2 border-t border-neutral-100"
                  >
                    <Text className="text-sm font-bold text-neutral-900">
                      {"★".repeat(r.rating)} ({r.rating}/5)
                    </Text>
                    {r.comment ? (
                      <Text className="text-xs text-neutral-600 mt-0.5">
                        {r.comment}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}
