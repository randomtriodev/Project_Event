import { Pressable, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react-native";
import { COLORS } from "../constants/design-tokens";
import { fetchNotifications } from "../services/marketplace.service";

interface NotificationBellButtonProps {
  onPress: () => void;
}

export function NotificationBellButton({ onPress }: NotificationBellButtonProps) {
  const { data } = useQuery({
    queryKey: ["notifications"],
    queryFn: fetchNotifications,
    staleTime: 20_000,
  });

  const unread = data?.unreadCount ?? 0;

  return (
    <Pressable
      onPress={onPress}
      className="relative w-10 h-10 rounded-full bg-white/20 items-center justify-center"
      accessibilityRole="button"
      accessibilityLabel={`Notifications${unread > 0 ? `, ${unread} unread` : ""}`}
    >
      <Bell size={18} color={COLORS.white} />
      {unread > 0 ? (
        <View className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-neutral-950 px-1 items-center justify-center border border-white">
          <Text className="text-[10px] font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
