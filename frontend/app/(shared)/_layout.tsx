import { Redirect, Stack } from "expo-router";
import { useAuth } from "../../src/hooks/useAuth";

export default function SharedGroupLayout() {
  const { session, profile } = useAuth();
  if (!session || !profile) {
    return <Redirect href="/(auth)/login" />;
  }
  return <Stack screenOptions={{ headerShown: false }} />;
}
