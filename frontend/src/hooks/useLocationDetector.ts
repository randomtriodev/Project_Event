import { useCallback, useState } from "react";
import * as Location from "expo-location";
import { formatDetectedAddress } from "../utils/location.utils";

interface LocationDetectionResult {
  locationLabel: string;
  matchedFromDataset: boolean;
  latitude: number;
  longitude: number;
  addressLine: string;
  city: string;
  district: string;
}

export function useLocationDetector() {
  const [isDetecting, setIsDetecting] = useState(false);
  const [detectionError, setDetectionError] = useState<string | null>(null);
  const [detectionNote, setDetectionNote] = useState<string | null>(null);

  const clearDetectionStatus = useCallback(() => {
    setDetectionError(null);
    setDetectionNote(null);
  }, []);

  const detectCurrentLocation =
    useCallback(async (): Promise<LocationDetectionResult | null> => {
      setIsDetecting(true);
      setDetectionError(null);
      setDetectionNote(null);

      try {
        const servicesEnabled = await Location.hasServicesEnabledAsync();
        if (!servicesEnabled) {
          setDetectionError(
            "Location services are turned off on your device. Turn on GPS or select your Tamil Nadu location manually."
          );
          return null;
        }

        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== Location.PermissionStatus.GRANTED) {
          setDetectionError(
            "Location permission was denied. You can still choose your Tamil Nadu city or town manually."
          );
          return null;
        }

        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

        const geocoded = await Location.reverseGeocodeAsync({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });

        if (!geocoded.length) {
          setDetectionError(
            "Could not resolve an address for your coordinates. Please choose your location manually."
          );
          return null;
        }

        const resolved = formatDetectedAddress(geocoded[0]);
        const geo = geocoded[0];
        const addressParts = [
          geo.name,
          geo.street,
          geo.district,
          geo.city,
          geo.postalCode,
        ]
          .filter(Boolean)
          .join(", ");

        setDetectionNote(
          resolved.matchedFromDataset
            ? "Location detected and matched to Tamil Nadu directory. You can edit it anytime."
            : "Location detected from GPS. You can change it manually below."
        );
        return {
          ...resolved,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          addressLine: addressParts || resolved.locationLabel,
          city: geo.city || resolved.locationLabel.split(",")[0]?.trim() || "",
          district: geo.subregion || geo.district || "",
        };
      } catch (err) {
        setDetectionError(
          err instanceof Error
            ? `Could not detect location (${err.message}). Please select your location manually.`
            : "Could not detect location. Please select your location manually."
        );
        return null;
      } finally {
        setIsDetecting(false);
      }
    }, []);

  return {
    isDetecting,
    detectionError,
    detectionNote,
    detectCurrentLocation,
    clearDetectionStatus,
  };
}
