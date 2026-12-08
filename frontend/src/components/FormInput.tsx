import { useState, type ReactNode } from "react";
import {
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { Eye, EyeOff } from "lucide-react-native";
import { COLORS } from "../constants/design-tokens";

interface FormInputProps extends Omit<TextInputProps, "style"> {
  label: string;
  error?: string;
  helperText?: string;
  leftIcon?: ReactNode;
  isPassword?: boolean;
  required?: boolean;
}

export function FormInput({
  label,
  error,
  helperText,
  leftIcon,
  isPassword = false,
  required = true,
  secureTextEntry,
  onFocus,
  onBlur,
  ...rest
}: FormInputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const shouldMask = isPassword ? !isPasswordVisible : Boolean(secureTextEntry);

  return (
    <View className="mb-3.5">
      <Text className="text-sm font-semibold text-neutral-800 mb-1.5">
        {label}
        {required ? <Text className="text-primary-500"> *</Text> : null}
      </Text>

      <View
        className={`flex-row items-center min-h-[48px] rounded-lg border bg-white px-3.5 ${
          error
            ? "border-error bg-primary-50/40"
            : isFocused
              ? "border-primary-500"
              : "border-neutral-200"
        }`}
      >
        {leftIcon ? <View className="mr-2.5">{leftIcon}</View> : null}

        <TextInput
          className="flex-1 py-2.5 text-base text-neutral-950"
          placeholderTextColor={COLORS.neutral[400]}
          secureTextEntry={shouldMask}
          accessibilityLabel={label}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />

        {isPassword ? (
          <Pressable
            onPress={() => setIsPasswordVisible((prev) => !prev)}
            hitSlop={10}
            className="ml-2 p-1"
            accessibilityRole="button"
            accessibilityLabel={
              isPasswordVisible ? `Hide ${label}` : `Show ${label}`
            }
          >
            {isPasswordVisible ? (
              <EyeOff size={18} color={COLORS.neutral[500]} />
            ) : (
              <Eye size={18} color={COLORS.neutral[500]} />
            )}
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <Text className="text-xs font-medium text-error mt-1" accessibilityRole="alert">
          {error}
        </Text>
      ) : helperText ? (
        <Text className="text-xs text-neutral-500 mt-1">{helperText}</Text>
      ) : null}
    </View>
  );
}
