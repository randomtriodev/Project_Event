import { useEffect } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Briefcase, IndianRupee, Users, X } from "lucide-react-native";
import { FormInput } from "../../components/FormInput";
import { COLORS, SHADOWS } from "../../constants/design-tokens";
import {
  jobRoleFormSchema,
  type JobRoleFormValues,
} from "../../schemas/marketplace.schema";
import type { CreateJobRolePayload } from "../../types/marketplace.types";

interface JobRoleBuilderModalProps {
  visible: boolean;
  title?: string;
  initialValues?: CreateJobRolePayload | null;
  isSaving?: boolean;
  serverError?: string | null;
  onClose: () => void;
  onSave: (payload: CreateJobRolePayload) => Promise<void> | void;
}

export function JobRoleBuilderModal({
  visible,
  title = "Add Staffing Role",
  initialValues,
  isSaving = false,
  serverError,
  onClose,
  onSave,
}: JobRoleBuilderModalProps) {
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<JobRoleFormValues>({
    resolver: zodResolver(jobRoleFormSchema),
    defaultValues: {
      roleTitle: "",
      roleDescription: "",
      requiredWorkers: "",
      payAmount: "",
      skillsText: "",
    },
  });

  useEffect(() => {
    if (!visible) return;
    if (initialValues) {
      reset({
        roleTitle: initialValues.roleTitle,
        roleDescription: initialValues.roleDescription ?? "",
        requiredWorkers: String(initialValues.requiredWorkers),
        payAmount: String(initialValues.payAmount),
        skillsText: (initialValues.skillsRequired ?? []).join(", "),
      });
    } else {
      reset({
        roleTitle: "",
        roleDescription: "",
        requiredWorkers: "",
        payAmount: "",
        skillsText: "",
      });
    }
  }, [visible, initialValues, reset]);

  const submitRole = async (values: JobRoleFormValues) => {
    const skills = (values.skillsText ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    await onSave({
      roleTitle: values.roleTitle.trim(),
      roleDescription: values.roleDescription?.trim() || null,
      requiredWorkers: Number.parseInt(values.requiredWorkers, 10),
      payAmount: Number.parseFloat(values.payAmount),
      skillsRequired: skills,
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!isSaving) onClose();
      }}
    >
      <KeyboardAvoidingView
        className="flex-1 justify-end bg-black/50"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          className="rounded-t-3xl bg-white max-h-[88%] px-5 pt-4 pb-6"
          style={SHADOWS.lg}
        >
          <View className="flex-row items-center justify-between pb-3 border-b border-neutral-100">
            <Text className="text-xl font-bold text-neutral-950">{title}</Text>
            <Pressable
              disabled={isSaving}
              onPress={onClose}
              className="w-9 h-9 rounded-full bg-neutral-100 items-center justify-center"
              accessibilityRole="button"
              accessibilityLabel="Close role modal"
            >
              <X size={18} color={COLORS.neutral[700]} />
            </Pressable>
          </View>

          <ScrollView
            className="mt-3"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {serverError ? (
              <View className="mb-3 rounded-lg border border-red-200 bg-primary-50 p-3">
                <Text className="text-sm font-medium text-error">
                  {serverError}
                </Text>
              </View>
            ) : null}

            <Controller
              control={control}
              name="roleTitle"
              render={({ field: { onChange, onBlur, value } }) => (
                <FormInput
                  label="Role title"
                  placeholder="e.g. Serving Staff, Decoration Workers"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.roleTitle?.message}
                  editable={!isSaving}
                  leftIcon={<Briefcase size={18} color={COLORS.neutral[500]} />}
                />
              )}
            />

            <View className="flex-row gap-3">
              <View className="flex-1">
                <Controller
                  control={control}
                  name="requiredWorkers"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormInput
                      label="Workers needed"
                      placeholder="e.g. 10"
                      value={value}
                      onChangeText={(t) => onChange(t.replace(/[^0-9]/g, ""))}
                      onBlur={onBlur}
                      error={errors.requiredWorkers?.message}
                      keyboardType="number-pad"
                      editable={!isSaving}
                      leftIcon={<Users size={18} color={COLORS.neutral[500]} />}
                    />
                  )}
                />
              </View>

              <View className="flex-1">
                <Controller
                  control={control}
                  name="payAmount"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormInput
                      label="Pay per worker (₹)"
                      placeholder="e.g. 800"
                      value={value}
                      onChangeText={(t) =>
                        onChange(t.replace(/[^0-9.]/g, ""))
                      }
                      onBlur={onBlur}
                      error={errors.payAmount?.message}
                      keyboardType="decimal-pad"
                      editable={!isSaving}
                      leftIcon={
                        <IndianRupee size={18} color={COLORS.neutral[500]} />
                      }
                    />
                  )}
                />
              </View>
            </View>

            <Controller
              control={control}
              name="skillsText"
              render={({ field: { onChange, onBlur, value } }) => (
                <FormInput
                  label="Required skills"
                  required={false}
                  placeholder="Comma-separated (e.g. Hospitality, Setup, Tamil)"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.skillsText?.message}
                  editable={!isSaving}
                />
              )}
            />

            <Controller
              control={control}
              name="roleDescription"
              render={({ field: { onChange, onBlur, value } }) => (
                <FormInput
                  label="Role description"
                  required={false}
                  placeholder="Shift duties, uniform expectations, meal info..."
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.roleDescription?.message}
                  multiline
                  numberOfLines={3}
                  editable={!isSaving}
                />
              )}
            />

            <Pressable
              disabled={isSaving}
              onPress={() => {
                void handleSubmit(submitRole)();
              }}
              className={`mt-2 mb-2 flex-row items-center justify-center min-h-[48px] rounded-xl bg-primary-500 px-5 ${
                isSaving ? "opacity-75" : ""
              }`}
              accessibilityRole="button"
              accessibilityLabel="Save job role"
            >
              {isSaving ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : null}
              <Text
                className={`text-base font-bold text-white ${
                  isSaving ? "ml-2" : ""
                }`}
              >
                {isSaving ? "Saving role..." : "Save Role"}
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
