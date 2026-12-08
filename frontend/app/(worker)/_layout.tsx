import { Redirect, Stack } from "expo-router";
import { useAuth } from "../../src/hooks/useAuth";
import { getDashboardRouteForRole } from "../../src/lib/auth";

export default function WorkerGroupLayout() {
  const { session, profile } = useAuth();

  if (!session || !profile) {
    return <Redirect href="/(auth)/login" />;
  }

  if (profile.role !== "worker") {
    return <Redirect href={getDashboardRouteForRole(profile.role)} />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "#f7f7f7" },
      }}
    />
  );
}
