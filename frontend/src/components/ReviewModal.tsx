import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { Star, X } from "lucide-react-native";
import { COLORS, SHADOWS } from "../constants/design-tokens";
import { FormInput } from "./FormInput";

interface ReviewModalProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  isSubmitting?: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (rating: number, comment: string) => void;
}

export function ReviewModal({
  visible,
  title,
  subtitle,
  isSubmitting = false,
  error,
  onClose,
  onSubmit,
}: ReviewModalProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  useEffect(() => {
    if (visible) {
      setRating(5);
      setComment("");
    }
  }, [visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <KeyboardAvoidingView
        className="flex-1 justify-end bg-black/50"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          className="rounded-t-3xl bg-white px-5 pt-4 pb-6"
          style={SHADOWS.lg}
        >
          <View className="flex-row items-center justify-between pb-3 border-b border-neutral-100">
            <View className="flex-1 pr-3">
              <Text className="text-xl font-bold text-neutral-950">
                {title}
              </Text>
              {subtitle ? (
                <Text className="text-xs text-neutral-500 mt-0.5">
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <Pressable
              disabled={isSubmitting}
              onPress={onClose}
              className="w-9 h-9 rounded-full bg-neutral-100 items-center justify-center"
            >
              <X size={18} color={COLORS.neutral[700]} />
            </Pressable>
          </View>

          <View className="flex-row items-center justify-center gap-3 py-5">
            {[1, 2, 3, 4, 5].map((star) => (
              <Pressable
                key={star}
                onPress={() => setRating(star)}
                className="p-1"
                accessibilityRole="button"
                accessibilityLabel={`Rate ${star} stars`}
              >
                <Star
                  size={34}
                  color={star <= rating ? "#f59e0b" : COLORS.neutral[300]}
                  fill={star <= rating ? "#f59e0b" : "transparent"}
                />
              </Pressable>
            ))}
          </View>

          {error ? (
            <View className="mb-3 rounded-lg border border-red-200 bg-primary-50 p-3">
              <Text className="text-sm font-medium text-error">{error}</Text>
            </View>
          ) : null}

          <FormInput
            label="Written review (optional)"
            required={false}
            placeholder="Share feedback about punctuality, communication, or event setup..."
            value={comment}
            onChangeText={setComment}
            multiline
            numberOfLines={3}
            editable={!isSubmitting}
          />

          <Pressable
            disabled={isSubmitting}
            onPress={() => onSubmit(rating, comment.trim())}
            className={`mt-2 flex-row items-center justify-center min-h-[48px] rounded-xl bg-primary-500 px-5 ${
              isSubmitting ? "opacity-75" : ""
            }`}
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : null}
            <Text
              className={`text-base font-bold text-white ${
                isSubmitting ? "ml-2" : ""
              }`}
            >
              {isSubmitting ? "Submitting..." : "Submit Review"}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
