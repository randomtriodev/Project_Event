import type { LocationGeocodedAddress } from "expo-location";
import {
  TAMIL_NADU_LOCATIONS,
  type TamilNaduLocation,
} from "../constants/tamil-nadu-locations";

/**
 * Filters the offline Tamil Nadu dataset by name, district, or alias.
 */
export function filterTamilNaduLocations(query: string): TamilNaduLocation[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return [...TAMIL_NADU_LOCATIONS];
  }

  return TAMIL_NADU_LOCATIONS.filter((loc) => {
    if (loc.name.toLowerCase().includes(normalized)) return true;
    if (loc.district.toLowerCase().includes(normalized)) return true;
    if (loc.displayLabel.toLowerCase().includes(normalized)) return true;
    return (
      loc.aliases?.some((alias) => alias.toLowerCase().includes(normalized)) ??
      false
    );
  });
}

function normalizeCandidate(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/**
 * Resolves an Expo reverse-geocoded address into a clean location string,
 * matching known Tamil Nadu districts/towns locally whenever available.
 */
export function formatDetectedAddress(address: LocationGeocodedAddress): {
  locationLabel: string;
  matchedFromDataset: boolean;
} {
  const candidates = [
    address.city,
    address.district,
    address.subregion,
    address.name,
  ]
    .map(normalizeCandidate)
    .filter((v) => v.length > 1);

  for (const candidate of candidates) {
    const exactMatch = TAMIL_NADU_LOCATIONS.find(
      (loc) =>
        loc.name.toLowerCase() === candidate ||
        loc.district.toLowerCase() === candidate ||
        loc.aliases?.some((alias) => alias.toLowerCase() === candidate)
    );
    if (exactMatch) {
      return {
        locationLabel: exactMatch.displayLabel,
        matchedFromDataset: true,
      };
    }
  }

  for (const candidate of candidates) {
    const partialMatch = TAMIL_NADU_LOCATIONS.find(
      (loc) =>
        candidate.includes(loc.name.toLowerCase()) ||
        loc.aliases?.some((alias) => candidate.includes(alias.toLowerCase()))
    );
    if (partialMatch) {
      return {
        locationLabel: partialMatch.displayLabel,
        matchedFromDataset: true,
      };
    }
  }

  const primary = address.city || address.district || address.name || "";
  const secondary =
    address.subregion && address.subregion !== primary
      ? address.subregion
      : address.region && address.region !== primary
        ? address.region
        : "";

  const fallbackLabel = [primary, secondary]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");

  return {
    locationLabel: fallbackLabel || "Detected Location",
    matchedFromDataset: false,
  };
}
