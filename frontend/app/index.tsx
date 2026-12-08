import { Redirect } from "expo-router";
import { useAuth } from "../src/hooks/useAuth";
import { getDashboardRouteForRole } from "../src/lib/auth";

export default function IndexRoute() {
  const { session, profile } = useAuth();

  if (session && profile) {
    return <Redirect href={getDashboardRouteForRole(profile.role)} />;
  }

  return <Redirect href="/(auth)/login" />;
}
