import { View, Text } from "react-native";
import { AlertTriangle } from "lucide-react-native";
import { COLORS } from "../constants/design-tokens";

interface ConfigBannerProps {
  message: string | null;
}

export function ConfigBanner({ message }: ConfigBannerProps) {
  if (!message) return null;

  return (
    <View
      className="mb-4 flex-row items-start rounded-lg border border-amber-300 bg-amber-50 p-3.5"
      accessibilityRole="alert"
    >
      <View className="mr-2.5 mt-0.5">
        <AlertTriangle size={18} color={COLORS.warning} />
      </View>
      <View className="flex-1">
        <Text className="text-sm font-semibold text-neutral-900">
          Development Configuration Required
        </Text>
        <Text className="text-xs text-neutral-700 mt-0.5 leading-4">
          {message}
        </Text>
      </View>
    </View>
  );
}
