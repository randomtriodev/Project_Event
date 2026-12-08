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
import {
  AlertCircle,
  Calendar,
  ChevronRight,
  LocateFixed,
  Lock,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  User,
} from "lucide-react-native";
import { BrandHeader } from "../../src/components/BrandHeader";
import { ConfigBanner } from "../../src/components/ConfigBanner";
import { FormInput } from "../../src/components/FormInput";
import { LocationPickerModal } from "../../src/components/LocationPickerModal";
import { RoleSelector } from "../../src/components/RoleSelector";
import { COLORS, SHADOWS } from "../../src/constants/design-tokens";
import { useAuth } from "../../src/hooks/useAuth";
import { useLocationDetector } from "../../src/hooks/useLocationDetector";
import {
  formatAuthErrorMessage,
  getDashboardRouteForRole,
  ProfileSetupPendingError,
} from "../../src/lib/auth";
import {
  registerSchema,
  type RegisterFormValues,
} from "../../src/schemas/auth.schema";

export default function RegisterScreen() {
  const router = useRouter();
  const { register, isConfigured, configError, clearAuthError } = useAuth();
  const {
    isDetecting,
    detectionError,
    detectionNote,
    detectCurrentLocation,
    clearDetectionStatus,
  } = useLocationDetector();

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [canRetryProfile, setCanRetryProfile] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: "worker",
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
      phoneNumber: "",
      age: "",
      location: "",
    },
  });

  const selectedLocation = watch("location");

  const handleDetectLocation = async (closeModalOnSuccess = false) => {
    const detected = await detectCurrentLocation();
    if (detected) {
      setValue("location", detected.locationLabel, {
        shouldValidate: true,
        shouldDirty: true,
      });
      if (closeModalOnSuccess) {
        setIsLocationModalOpen(false);
      }
    }
  };

  const onSubmit = async (values: RegisterFormValues) => {
    if (isSubmitting) return;
    clearAuthError();
    setSubmitError(null);
    setCanRetryProfile(false);

    if (!isConfigured) {
      setSubmitError(
        configError ??
          "Supabase credentials are missing. Add them to frontend/.env to enable registration."
      );
      return;
    }

    try {
      const profile = await register({
        role: values.role,
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        phoneNumber: values.phoneNumber,
        age: Number.parseInt(values.age, 10),
        location: values.location,
      });
      router.replace(getDashboardRouteForRole(profile.role));
    } catch (err) {
      if (err instanceof ProfileSetupPendingError) {
        setCanRetryProfile(true);
      }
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
            paddingHorizontal: 20,
            paddingTop: 20,
            paddingBottom: 36,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="w-full max-w-md self-center">
            <BrandHeader
              title="Create your account"
              subtitle="Choose your role and set up your event staffing profile."
            />

            <ConfigBanner message={configError} />

            <View
              className="rounded-2xl bg-white border border-neutral-100 p-5"
              style={SHADOWS.md}
            >
              {submitError ? (
                <View
                  className="mb-4 rounded-lg border border-red-200 bg-primary-50 p-3.5"
                  accessibilityRole="alert"
                >
                  <View className="flex-row items-start">
                    <View className="mr-2.5 mt-0.5">
                      <AlertCircle size={18} color={COLORS.error} />
                    </View>
                    <Text className="flex-1 text-sm font-medium text-neutral-900 leading-5">
                      {submitError}
                    </Text>
                  </View>

                  {canRetryProfile ? (
                    <Pressable
                      disabled={isSubmitting}
                      onPress={() => {
                        void handleSubmit(onSubmit)();
                      }}
                      className="mt-3 flex-row items-center justify-center min-h-[40px] rounded-lg bg-primary-500 px-3"
                      accessibilityRole="button"
                      accessibilityLabel="Retry profile setup"
                    >
                      <RefreshCw size={15} color={COLORS.white} />
                      <Text className="ml-2 text-sm font-bold text-white">
                        Retry Profile Setup
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}

              {/* 1. Role Selection */}
              <Controller
                control={control}
                name="role"
                render={({ field: { onChange, value } }) => (
                  <RoleSelector
                    value={value}
                    onChange={onChange}
                    error={errors.role?.message}
                    disabled={isSubmitting}
                  />
                )}
              />

              {/* 2. Full Name */}
              <Controller
                control={control}
                name="fullName"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormInput
                    label="Full name"
                    placeholder="Enter your full name"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.fullName?.message}
                    autoCapitalize="words"
                    textContentType="name"
                    returnKeyType="next"
                    editable={!isSubmitting}
                    leftIcon={<User size={18} color={COLORS.neutral[500]} />}
                  />
                )}
              />

              {/* 3. Email Address */}
              <Controller
                control={control}
                name="email"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormInput
                    label="Email address"
                    placeholder="you@example.com"
                    value={value}
                    onChangeText={onChange}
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

              {/* 4. Password */}
              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormInput
                    label="Password"
                    placeholder="Minimum 8 characters"
                    helperText="Use at least 8 characters with letters and numbers."
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.password?.message}
                    isPassword
                    autoCapitalize="none"
                    textContentType="newPassword"
                    returnKeyType="next"
                    editable={!isSubmitting}
                    leftIcon={<Lock size={18} color={COLORS.neutral[500]} />}
                  />
                )}
              />

              {/* 5. Confirm Password */}
              <Controller
                control={control}
                name="confirmPassword"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormInput
                    label="Confirm password"
                    placeholder="Re-enter your password"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.confirmPassword?.message}
                    isPassword
                    autoCapitalize="none"
                    textContentType="newPassword"
                    returnKeyType="next"
                    editable={!isSubmitting}
                    leftIcon={<Lock size={18} color={COLORS.neutral[500]} />}
                  />
                )}
              />

              {/* 6. Phone Number & 7. Age */}
              <View className="flex-row gap-3">
                <View className="flex-[1.6]">
                  <Controller
                    control={control}
                    name="phoneNumber"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <FormInput
                        label="Phone number"
                        placeholder="9876543210"
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        error={errors.phoneNumber?.message}
                        keyboardType="phone-pad"
                        textContentType="telephoneNumber"
                        returnKeyType="next"
                        editable={!isSubmitting}
                        leftIcon={<Phone size={18} color={COLORS.neutral[500]} />}
                      />
                    )}
                  />
                </View>

                <View className="flex-1">
                  <Controller
                    control={control}
                    name="age"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <FormInput
                        label="Age"
                        placeholder="18+"
                        value={value}
                        onChangeText={(text) =>
                          onChange(text.replace(/[^0-9]/g, ""))
                        }
                        onBlur={onBlur}
                        error={errors.age?.message}
                        keyboardType="number-pad"
                        maxLength={3}
                        returnKeyType="done"
                        editable={!isSubmitting}
                        leftIcon={
                          <Calendar size={18} color={COLORS.neutral[500]} />
                        }
                      />
                    )}
                  />
                </View>
              </View>

              {/* 8. Location (Detect GPS + Editable Display + Tamil Nadu Selector) */}
              <View className="mb-4">
                <Controller
                  control={control}
                  name="location"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormInput
                      label="Location"
                      placeholder="Detect or choose Tamil Nadu city/town"
                      value={value}
                      onChangeText={(text) => {
                        clearDetectionStatus();
                        onChange(text);
                      }}
                      onBlur={onBlur}
                      error={errors.location?.message}
                      editable={!isSubmitting}
                      leftIcon={<MapPin size={18} color={COLORS.primary[500]} />}
                    />
                  )}
                />

                <View className="flex-row gap-2.5 -mt-1">
                  <Pressable
                    disabled={isDetecting || isSubmitting}
                    onPress={() => {
                      void handleDetectLocation(false);
                    }}
                    className={`flex-1 flex-row items-center justify-center min-h-[44px] rounded-lg border border-primary-200 bg-primary-50 px-3 ${
                      isDetecting || isSubmitting ? "opacity-70" : ""
                    }`}
                    accessibilityRole="button"
                    accessibilityLabel="Detect my location"
                  >
                    {isDetecting ? (
                      <ActivityIndicator
                        size="small"
                        color={COLORS.primary[500]}
                      />
                    ) : (
                      <LocateFixed size={16} color={COLORS.primary[500]} />
                    )}
                    <Text className="ml-1.5 text-sm font-semibold text-primary-600">
                      {isDetecting ? "Detecting..." : "Detect my location"}
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={isSubmitting}
                    onPress={() => setIsLocationModalOpen(true)}
                    className={`flex-1 flex-row items-center justify-center min-h-[44px] rounded-lg border border-neutral-200 bg-neutral-50 px-3 ${
                      isSubmitting ? "opacity-70" : ""
                    }`}
                    accessibilityRole="button"
                    accessibilityLabel="Select Tamil Nadu location manually"
                  >
                    <Text className="text-sm font-semibold text-neutral-800">
                      Select manually
                    </Text>
                    <ChevronRight size={16} color={COLORS.neutral[600]} />
                  </Pressable>
                </View>

                {detectionError ? (
                  <Text
                    className="text-xs font-medium text-error mt-2"
                    accessibilityRole="alert"
                  >
                    {detectionError}
                  </Text>
                ) : detectionNote ? (
                  <Text className="text-xs text-neutral-600 mt-2">
                    {detectionNote}
                  </Text>
                ) : null}
              </View>

              {/* Register Submit Button */}
              <Pressable
                disabled={isSubmitting}
                onPress={() => {
                  void handleSubmit(onSubmit)();
                }}
                className={`mt-1 flex-row items-center justify-center min-h-[50px] rounded-xl bg-primary-500 px-5 ${
                  isSubmitting ? "opacity-75" : ""
                }`}
                style={SHADOWS.sm}
                accessibilityRole="button"
                accessibilityLabel="Create account"
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : null}
                <Text
                  className={`text-base font-bold text-white ${
                    isSubmitting ? "ml-2" : ""
                  }`}
                >
                  {isSubmitting ? "Creating account..." : "Register"}
                </Text>
              </Pressable>
            </View>

            {/* Footer switch to Login */}
            <View className="mt-6 flex-row items-center justify-center">
              <Text className="text-base text-neutral-600">
                Already have an account?{" "}
              </Text>
              <Pressable
                disabled={isSubmitting}
                onPress={() => {
                  clearAuthError();
                  router.replace("/(auth)/login");
                }}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Go to login screen"
              >
                <Text className="text-base font-bold text-primary-500">
                  Login
                </Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <LocationPickerModal
        visible={isLocationModalOpen}
        selectedLocation={selectedLocation}
        isDetecting={isDetecting}
        detectionError={detectionError}
        detectionNote={detectionNote}
        onClose={() => setIsLocationModalOpen(false)}
        onSelectLocation={(label) => {
          clearDetectionStatus();
          setValue("location", label, {
            shouldValidate: true,
            shouldDirty: true,
          });
        }}
        onDetectLocation={() => handleDetectLocation(true)}
      />
    </SafeAreaView>
  );
}
