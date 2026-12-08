import { Pressable, Text, View } from "react-native";
import { Building2, CheckCircle2, UserCheck } from "lucide-react-native";
import { COLORS, SHADOWS } from "../constants/design-tokens";
import type { UserRole } from "../types/auth.types";

interface RoleSelectorProps {
  value: UserRole;
  onChange: (role: UserRole) => void;
  error?: string;
  disabled?: boolean;
}

const ROLE_OPTIONS: ReadonlyArray<{
  role: UserRole;
  title: string;
  description: string;
}> = [
  {
    role: "worker",
    title: "Worker",
    description: "Join events & work shifts",
  },
  {
    role: "recruiter",
    title: "Recruiter",
    description: "Hire & manage event staff",
  },
];

export function RoleSelector({
  value,
  onChange,
  error,
  disabled = false,
}: RoleSelectorProps) {
  return (
    <View className="mb-4">
      <Text className="text-sm font-semibold text-neutral-800 mb-2">
        Register as <Text className="text-primary-500">*</Text>
      </Text>

      <View className="flex-row gap-3">
        {ROLE_OPTIONS.map((option) => {
          const isSelected = value === option.role;
          const IconComponent =
            option.role === "worker" ? UserCheck : Building2;

          return (
            <Pressable
              key={option.role}
              disabled={disabled}
              onPress={() => onChange(option.role)}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected, disabled }}
              accessibilityLabel={`Register as ${option.title}`}
              className={`flex-1 rounded-xl border p-3.5 ${
                isSelected
                  ? "border-primary-500 bg-primary-50"
                  : "border-neutral-200 bg-white"
              } ${disabled ? "opacity-60" : ""}`}
              style={isSelected ? SHADOWS.sm : undefined}
            >
              <View className="flex-row items-center justify-between mb-2">
                <View
                  className={`w-9 h-9 rounded-lg items-center justify-center ${
                    isSelected ? "bg-primary-500" : "bg-neutral-100"
                  }`}
                >
                  <IconComponent
                    size={18}
                    color={isSelected ? COLORS.white : COLORS.neutral[700]}
                  />
                </View>

                {isSelected ? (
                  <CheckCircle2 size={18} color={COLORS.primary[500]} />
                ) : (
                  <View className="w-[18px] h-[18px] rounded-full border border-neutral-300" />
                )}
              </View>

              <Text
                className={`text-base font-bold ${
                  isSelected ? "text-primary-700" : "text-neutral-900"
                }`}
              >
                {option.title}
              </Text>
              <Text className="text-xs text-neutral-600 mt-0.5">
                {option.description}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {error ? (
        <Text className="text-xs font-medium text-error mt-1.5" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
