import { ActivityIndicator, Modal, Pressable, Text, View } from "react-native";
import { COLORS, SHADOWS } from "../constants/design-tokens";

interface ConfirmActionModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  isLoading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmActionModal({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive = false,
  isLoading = false,
  onCancel,
  onConfirm,
}: ConfirmActionModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!isLoading) onCancel();
      }}
    >
      <View className="flex-1 items-center justify-center bg-black/50 px-5">
        <View
          className="w-full max-w-sm rounded-2xl bg-white p-5"
          style={SHADOWS.lg}
        >
          <Text className="text-xl font-bold text-neutral-950">{title}</Text>
          <Text className="mt-2 text-base text-neutral-600 leading-5">
            {message}
          </Text>

          <View className="mt-5 flex-row gap-3">
            <Pressable
              disabled={isLoading}
              onPress={onCancel}
              className="flex-1 items-center justify-center min-h-[46px] rounded-xl border border-neutral-200 bg-neutral-50 px-4"
              accessibilityRole="button"
              accessibilityLabel={cancelLabel}
            >
              <Text className="text-base font-semibold text-neutral-800">
                {cancelLabel}
              </Text>
            </Pressable>

            <Pressable
              disabled={isLoading}
              onPress={onConfirm}
              className={`flex-1 flex-row items-center justify-center min-h-[46px] rounded-xl px-4 ${
                destructive ? "bg-error" : "bg-primary-500"
              } ${isLoading ? "opacity-75" : ""}`}
              accessibilityRole="button"
              accessibilityLabel={confirmLabel}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : null}
              <Text
                className={`text-base font-bold text-white ${
                  isLoading ? "ml-2" : ""
                }`}
              >
                {confirmLabel}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
