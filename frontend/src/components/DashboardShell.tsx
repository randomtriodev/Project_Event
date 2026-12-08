import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Briefcase,
  CalendarCheck2,
  LogOut,
  Mail,
  MapPin,
  ShieldCheck,
  User,
} from "lucide-react-native";
import { COLORS, SHADOWS } from "../constants/design-tokens";
import type { UserProfile } from "../types/auth.types";

interface DashboardShellProps {
  profile: UserProfile;
  roleHeadline: string;
  roleBadgeLabel: string;
  onLogout: () => Promise<void>;
}

export function DashboardShell({
  profile,
  roleHeadline,
  roleBadgeLabel,
  onLogout,
}: DashboardShellProps) {
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const handleLogoutPress = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setLogoutError(null);
    try {
      await onLogout();
    } catch (err) {
      setLogoutError(
        err instanceof Error ? err.message : "Failed to log out cleanly."
      );
      setIsLoggingOut(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-neutral-50" edges={["top", "bottom"]}>
      {/* Top BookMyShow-inspired brand header */}
      <View className="bg-primary-500 px-5 pt-4 pb-6 rounded-b-3xl" style={SHADOWS.md}>
        <View className="flex-row items-center justify-between mb-4">
          <View className="flex-row items-center">
            <View className="w-9 h-9 rounded-lg bg-white/20 items-center justify-center mr-2.5">
              <CalendarCheck2 size={20} color={COLORS.white} />
            </View>
            <View>
              <Text className="text-lg font-bold text-white">CrewStage</Text>
              <Text className="text-xs text-primary-100">
                Event Staffing Marketplace
              </Text>
            </View>
          </View>

          <View className="flex-row items-center rounded-full bg-white/20 px-3 py-1.5">
            <ShieldCheck size={14} color={COLORS.white} />
            <Text className="ml-1.5 text-xs font-bold text-white uppercase tracking-wide">
              {roleBadgeLabel}
            </Text>
          </View>
        </View>

        <View className="rounded-xl bg-white p-4" style={SHADOWS.sm}>
          <Text className="text-xs font-bold uppercase tracking-wider text-primary-500 mb-1">
            Authenticated Session Active
          </Text>
          <Text className="text-2xl font-bold text-neutral-950">
            {roleHeadline}
          </Text>
          <Text className="text-sm text-neutral-600 mt-1">
            Your workspace is initialized and ready for upcoming event staffing modules.
          </Text>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 20, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Account Details Card */}
        <View
          className="rounded-xl bg-white border border-neutral-100 p-5 mb-4"
          style={SHADOWS.sm}
        >
          <View className="flex-row items-center mb-4 pb-3 border-b border-neutral-100">
            <View className="w-10 h-10 rounded-full bg-primary-50 items-center justify-center mr-3">
              <Briefcase size={20} color={COLORS.primary[500]} />
            </View>
            <View className="flex-1">
              <Text className="text-lg font-bold text-neutral-950">
                Account Overview
              </Text>
              <Text className="text-xs text-neutral-500">
                Verified profile details from Supabase
              </Text>
            </View>
          </View>

          <View className="gap-3.5">
            <View className="flex-row items-center rounded-lg bg-neutral-50 px-3.5 py-3">
              <User size={18} color={COLORS.primary[500]} />
              <View className="ml-3 flex-1">
                <Text className="text-xs font-medium text-neutral-500">
                  Full Name
                </Text>
                <Text className="text-base font-semibold text-neutral-950 mt-0.5">
                  {profile.full_name}
                </Text>
              </View>
            </View>

            <View className="flex-row items-center rounded-lg bg-neutral-50 px-3.5 py-3">
              <Mail size={18} color={COLORS.primary[500]} />
              <View className="ml-3 flex-1">
                <Text className="text-xs font-medium text-neutral-500">
                  Email Address
                </Text>
                <Text className="text-base font-semibold text-neutral-950 mt-0.5">
                  {profile.email}
                </Text>
              </View>
            </View>

            <View className="flex-row items-center rounded-lg bg-neutral-50 px-3.5 py-3">
              <MapPin size={18} color={COLORS.primary[500]} />
              <View className="ml-3 flex-1">
                <Text className="text-xs font-medium text-neutral-500">
                  Selected Location
                </Text>
                <Text className="text-base font-semibold text-neutral-950 mt-0.5">
                  {profile.location}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {logoutError ? (
          <View
            className="mb-4 rounded-lg border border-red-200 bg-primary-50 p-3.5"
            accessibilityRole="alert"
          >
            <Text className="text-sm font-medium text-error">{logoutError}</Text>
          </View>
        ) : null}

        <Pressable
          disabled={isLoggingOut}
          onPress={() => {
            void handleLogoutPress();
          }}
          className={`flex-row items-center justify-center min-h-[50px] rounded-xl bg-primary-500 px-5 ${
            isLoggingOut ? "opacity-75" : ""
          }`}
          style={SHADOWS.sm}
          accessibilityRole="button"
          accessibilityLabel="Log out"
        >
          {isLoggingOut ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <LogOut size={18} color={COLORS.white} />
          )}
          <Text className="ml-2 text-base font-bold text-white">
            {isLoggingOut ? "Logging out..." : "Logout"}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
