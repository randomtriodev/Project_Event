import { View, Text } from "react-native";
import { CalendarCheck2 } from "lucide-react-native";
import { COLORS, SHADOWS } from "../constants/design-tokens";

interface BrandHeaderProps {
  title: string;
  subtitle: string;
}

export function BrandHeader({ title, subtitle }: BrandHeaderProps) {
  return (
    <View className="mb-5">
      <View className="flex-row items-center mb-3">
        <View
          className="w-11 h-11 rounded-lg bg-primary-500 items-center justify-center mr-3"
          style={SHADOWS.sm}
          accessible
          accessibilityLabel="CrewStage logo"
        >
          <CalendarCheck2 size={22} color={COLORS.white} strokeWidth={2.2} />
        </View>
        <View>
          <Text className="text-xl font-bold text-neutral-950 tracking-tight">
            CrewStage
          </Text>
          <Text className="text-xs font-medium text-neutral-500">
            Event Staffing Marketplace
          </Text>
        </View>
      </View>

      <Text className="text-3xl font-bold text-neutral-950">{title}</Text>
      <Text className="text-base text-neutral-600 mt-1">{subtitle}</Text>
    </View>
  );
}
