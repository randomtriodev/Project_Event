import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { SHADOWS } from "../constants/design-tokens";

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <View
      className="items-center justify-center rounded-2xl bg-white border border-neutral-100 px-6 py-10"
      style={SHADOWS.sm}
    >
      <View className="w-12 h-12 rounded-full bg-primary-50 items-center justify-center mb-3">
        {icon}
      </View>
      <Text className="text-lg font-bold text-neutral-950 text-center">
        {title}
      </Text>
      <Text className="text-sm text-neutral-600 text-center mt-1 leading-5">
        {description}
      </Text>

      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          className="mt-4 rounded-xl bg-primary-500 px-5 py-3"
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
        >
          <Text className="text-sm font-bold text-white">{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
