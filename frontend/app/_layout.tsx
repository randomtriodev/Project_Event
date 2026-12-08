import "../global.css";

import { useEffect } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { COLORS } from "../src/constants/design-tokens";
import { AuthProvider, useAuth } from "../src/hooks/useAuth";
import { usePushRegistration } from "../src/hooks/usePushRegistration";
import { getDashboardRouteForRole } from "../src/lib/auth";
import { queryClient } from "../src/lib/query-client";

function RootNavigator() {
  const { session, profile, isInitializing } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  usePushRegistration(Boolean(session && profile));

  useEffect(() => {
    if (isInitializing) return;

    const routeSegments: string[] = segments;
    const rootSegment = routeSegments[0];
    const leafSegment = routeSegments[1];

    const isProtectedRoute =
      rootSegment === "(dashboard)" ||
      rootSegment === "(worker)" ||
      rootSegment === "(recruiter)" ||
      rootSegment === "(shared)";

    if (session && profile) {
      if (rootSegment === "(shared)") {
        return;
      }

      const targetRoute = getDashboardRouteForRole(profile.role);

      const allowedForWorker =
        rootSegment === "(worker)" ||
        (rootSegment === "(dashboard)" && leafSegment === "worker");
      const allowedForRecruiter =
        rootSegment === "(recruiter)" ||
        (rootSegment === "(dashboard)" && leafSegment === "recruiter");

      const isAllowed =
        profile.role === "worker" ? allowedForWorker : allowedForRecruiter;

      if (!isAllowed) {
        router.replace(targetRoute);
      }
      return;
    }

    if (isProtectedRoute) {
      router.replace("/(auth)/login");
    }
  }, [isInitializing, session, profile, segments, router]);

  if (isInitializing) {
    return (
      <View className="flex-1 items-center justify-center bg-neutral-50 px-6">
        <ActivityIndicator size="large" color={COLORS.primary[500]} />
        <Text className="mt-3 text-base font-semibold text-neutral-800">
          Loading CrewStage...
        </Text>
      </View>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, animation: "fade" }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(dashboard)" />
        <Stack.Screen name="(worker)" />
        <Stack.Screen name="(recruiter)" />
        <Stack.Screen name="(shared)" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
