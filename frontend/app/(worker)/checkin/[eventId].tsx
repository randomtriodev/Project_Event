import { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, CheckCircle2, QrCode } from "lucide-react-native";
import { FormInput } from "../../../src/components/FormInput";
import { COLORS, SHADOWS } from "../../../src/constants/design-tokens";
import { workerCheckInWithToken } from "../../../src/services/marketplace.service";

export default function WorkerCheckInScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const [permission, requestPermission] = useCameraPermissions();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const checkinMutation = useMutation({
    mutationFn: (payload: { qrToken?: string; shortCode?: string }) =>
      workerCheckInWithToken(eventId!, payload),
    onSuccess: async () => {
      setScannerOpen(false);
      setErrorMsg(null);
      setSuccessMsg("Checked in successfully! Have a great shift.");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["worker-assignments"] }),
        qc.invalidateQueries({ queryKey: ["notifications"] }),
      ]);
    },
    onError: (err) => {
      setScannerOpen(false);
      setErrorMsg(
        err instanceof Error ? err.message : "Check-in verification failed."
      );
    },
  });

  const handleOpenScanner = async () => {
    setErrorMsg(null);
    if (Platform.OS === "web") {
      setErrorMsg(
        "Camera QR scanning is designed for mobile devices. Enter the recruiter's 6-character code or QR token below."
      );
      return;
    }
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        setErrorMsg(
          "Camera permission denied. Enter the recruiter's 6-character check-in code below."
        );
        return;
      }
    }
    setScannerOpen(true);
  };

  return (
    <SafeAreaView className="flex-1 bg-neutral-50" edges={["top", "bottom"]}>
      <View className="bg-white border-b border-neutral-100 px-5 py-3.5 flex-row items-center">
        <Pressable
          onPress={() => router.back()}
          className="w-10 h-10 rounded-full bg-neutral-100 items-center justify-center mr-3"
        >
          <ArrowLeft size={20} color={COLORS.neutral[800]} />
        </Pressable>
        <View className="flex-1">
          <Text className="text-xl font-bold text-neutral-950">
            Shift Check-In
          </Text>
          <Text className="text-xs text-neutral-500">
            Scan recruiter QR or enter the event check-in code
          </Text>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 20, paddingBottom: 36 }}
        keyboardShouldPersistTaps="handled"
      >
        {successMsg ? (
          <View className="mb-4 rounded-2xl border border-green-200 bg-green-50 p-4 flex-row items-center">
            <CheckCircle2 size={20} color="#15803d" />
            <Text className="ml-3 flex-1 text-sm font-bold text-green-800">
              {successMsg}
            </Text>
          </View>
        ) : null}

        {errorMsg ? (
          <View className="mb-4 rounded-xl border border-red-200 bg-primary-50 p-3.5">
            <Text className="text-sm font-medium text-error">{errorMsg}</Text>
          </View>
        ) : null}

        {scannerOpen && Platform.OS !== "web" ? (
          <View
            className="mb-4 overflow-hidden rounded-2xl border border-neutral-200 bg-black"
            style={{ height: 320 }}
          >
            <CameraView
              style={{ flex: 1 }}
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={({ data }) => {
                if (checkinMutation.isPending) return;
                checkinMutation.mutate({ qrToken: data });
              }}
            />
            <Pressable
              onPress={() => setScannerOpen(false)}
              className="bg-neutral-950 py-3 items-center"
            >
              <Text className="text-sm font-bold text-white">Close Scanner</Text>
            </Pressable>
          </View>
        ) : (
          <View
            className="rounded-2xl bg-white border border-neutral-100 p-5 mb-4 items-center"
            style={SHADOWS.sm}
          >
            <View className="w-14 h-14 rounded-2xl bg-primary-50 items-center justify-center mb-3">
              <QrCode size={28} color={COLORS.primary[500]} />
            </View>
            <Text className="text-lg font-bold text-neutral-950">
              Scan Event Check-In QR
            </Text>
            <Text className="text-xs text-neutral-600 text-center mt-1 mb-4">
              Ask the on-site recruiter to show the live check-in QR code (valid for 15 minutes).
            </Text>
            <Pressable
              onPress={() => {
                void handleOpenScanner();
              }}
              className="w-full items-center justify-center min-h-[46px] rounded-xl bg-primary-500 px-5"
            >
              <Text className="text-sm font-bold text-white">
                Open QR Scanner
              </Text>
            </Pressable>
          </View>
        )}

        {/* Manual Code Fallback */}
        <View
          className="rounded-2xl bg-white border border-neutral-100 p-5"
          style={SHADOWS.sm}
        >
          <Text className="text-base font-bold text-neutral-950 mb-1">
            Manual Check-In Code
          </Text>
          <Text className="text-xs text-neutral-500 mb-3">
            If camera scanning is unavailable, enter the recruiter&apos;s 6-character code or QR token.
          </Text>

          <FormInput
            label="Check-in code"
            placeholder="e.g. A7K9P2"
            value={manualCode}
            onChangeText={setManualCode}
            autoCapitalize="characters"
            editable={!checkinMutation.isPending}
          />

          <Pressable
            disabled={checkinMutation.isPending || manualCode.trim().length < 4}
            onPress={() => {
              const trimmed = manualCode.trim();
              if (trimmed.length <= 12) {
                checkinMutation.mutate({ shortCode: trimmed });
              } else {
                checkinMutation.mutate({ qrToken: trimmed });
              }
            }}
            className={`mt-1 flex-row items-center justify-center min-h-[48px] rounded-xl bg-neutral-950 px-5 ${
              checkinMutation.isPending || manualCode.trim().length < 4
                ? "opacity-50"
                : ""
            }`}
          >
            {checkinMutation.isPending ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : null}
            <Text
              className={`text-sm font-bold text-white ${
                checkinMutation.isPending ? "ml-2" : ""
              }`}
            >
              {checkinMutation.isPending ? "Verifying..." : "Verify & Check In"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
