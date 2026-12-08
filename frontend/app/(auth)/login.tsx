import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ArrowRight, Lock, Mail } from "lucide-react-native";
import { BrandHeader } from "../../src/components/BrandHeader";
import { ConfigBanner } from "../../src/components/ConfigBanner";
import { FormInput } from "../../src/components/FormInput";
import { COLORS, SHADOWS } from "../../src/constants/design-tokens";
import { useAuth } from "../../src/hooks/useAuth";
import {
  formatAuthErrorMessage,
  getDashboardRouteForRole,
} from "../../src/lib/auth";
import { loginSchema, type LoginFormValues } from "../../src/schemas/auth.schema";

export default function LoginScreen() {
  const router = useRouter();
  const { login, isConfigured, configError, authError, clearAuthError } =
    useAuth();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const activeError = submitError ?? authError;

  const onSubmit = async (values: LoginFormValues) => {
    if (isSubmitting) return;
    clearAuthError();
    setSubmitError(null);

    if (!isConfigured) {
      setSubmitError(
        configError ??
          "Supabase credentials are missing. Add them to frontend/.env to enable login."
      );
      return;
    }

    try {
      const profile = await login({
        email: values.email,
        password: values.password,
      });
      router.replace(getDashboardRouteForRole(profile.role));
    } catch (err) {
      setSubmitError(formatAuthErrorMessage(err));
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-neutral-50" edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            paddingHorizontal: 20,
            paddingVertical: 24,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="w-full max-w-md self-center">
            <BrandHeader
              title="Welcome back"
              subtitle="Sign in to open your Worker or Recruiter workspace."
            />

            <ConfigBanner message={configError} />

            <View
              className="rounded-2xl bg-white border border-neutral-100 p-5"
              style={SHADOWS.md}
            >
              {activeError ? (
                <View
                  className="mb-4 flex-row items-start rounded-lg border border-red-200 bg-primary-50 p-3.5"
                  accessibilityRole="alert"
                >
                  <View className="mr-2.5 mt-0.5">
                    <AlertCircle size={18} color={COLORS.error} />
                  </View>
                  <Text className="flex-1 text-sm font-medium text-neutral-900 leading-5">
                    {activeError}
                  </Text>
                </View>
              ) : null}

              <Controller
                control={control}
                name="email"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormInput
                    label="Email address"
                    placeholder="you@example.com"
                    value={value}
                    onChangeText={(text) => {
                      if (submitError) setSubmitError(null);
                      onChange(text);
                    }}
                    onBlur={onBlur}
                    error={errors.email?.message}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    textContentType="emailAddress"
                    returnKeyType="next"
                    editable={!isSubmitting}
                    leftIcon={<Mail size={18} color={COLORS.neutral[500]} />}
                  />
                )}
              />

              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormInput
                    label="Password"
                    placeholder="Enter your password"
                    value={value}
                    onChangeText={(text) => {
                      if (submitError) setSubmitError(null);
                      onChange(text);
                    }}
                    onBlur={onBlur}
                    error={errors.password?.message}
                    isPassword
                    autoCapitalize="none"
                    autoComplete="password"
                    textContentType="password"
                    returnKeyType="done"
                    editable={!isSubmitting}
                    onSubmitEditing={() => {
                      void handleSubmit(onSubmit)();
                    }}
                    leftIcon={<Lock size={18} color={COLORS.neutral[500]} />}
                  />
                )}
              />

              <Pressable
                disabled={isSubmitting}
                onPress={() => {
                  void handleSubmit(onSubmit)();
                }}
                className={`mt-2 flex-row items-center justify-center min-h-[50px] rounded-xl bg-primary-500 px-5 ${
                  isSubmitting ? "opacity-75" : ""
                }`}
                style={SHADOWS.sm}
                accessibilityRole="button"
                accessibilityLabel="Log in to account"
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : null}
                <Text
                  className={`text-base font-bold text-white ${
                    isSubmitting ? "ml-2" : ""
                  }`}
                >
                  {isSubmitting ? "Signing in..." : "Login"}
                </Text>
                {!isSubmitting ? (
                  <View className="ml-2">
                    <ArrowRight size={18} color={COLORS.white} />
                  </View>
                ) : null}
              </Pressable>
            </View>

            {/* Footer switch to Register */}
            <View className="mt-6 flex-row items-center justify-center">
              <Text className="text-base text-neutral-600">
                New to CrewStage?{" "}
              </Text>
              <Pressable
                disabled={isSubmitting}
                onPress={() => {
                  clearAuthError();
                  router.push("/(auth)/register");
                }}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Create an account"
              >
                <Text className="text-base font-bold text-primary-500">
                  Register now
                </Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
