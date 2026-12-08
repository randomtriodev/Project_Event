export function formatInr(amount: number): string {
  const rounded = Number.isFinite(amount) ? amount : 0;
  return `₹${rounded.toLocaleString("en-IN", {
    maximumFractionDigits: 0,
  })}`;
}

export function formatEventDate(isoDate: string): string {
  if (!isoDate) return "";
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return isoDate;
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatTimeShort(timeStr: string): string {
  if (!timeStr) return "";
  const [hourStr, minuteStr] = timeStr.split(":");
  const hour = Number.parseInt(hourStr ?? "0", 10);
  const minute = minuteStr ?? "00";
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${minute} ${period}`;
}

export function buildGoogleMapsUrl(params: {
  latitude?: number | null;
  longitude?: number | null;
  address: string;
  city: string;
}): string {
  if (
    params.latitude !== null &&
    params.latitude !== undefined &&
    params.longitude !== null &&
    params.longitude !== undefined
  ) {
    return `https://www.google.com/maps/dir/?api=1&destination=${params.latitude},${params.longitude}`;
  }
  const query = encodeURIComponent(`${params.address}, ${params.city}, Tamil Nadu`);
  return `https://www.google.com/maps/dir/?api=1&destination=${query}`;
}

export interface DateChipItem {
  isoDate: string;
  weekday: string;
  dayNum: string;
  month: string;
}

/**
 * Generates upcoming dates starting today in Asia/Kolkata timezone.
 */
export function getKolkataDateChips(count = 7): DateChipItem[] {
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const [y, m, d] = todayStr.split("-").map(Number);
  const baseUtc = Date.UTC(y, m - 1, d);
  const chips: DateChipItem[] = [];

  for (let i = 0; i < count; i += 1) {
    const dt = new Date(baseUtc + i * 86400000);
    const isoDate = dt.toISOString().slice(0, 10);
    const weekday = dt
      .toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })
      .toUpperCase();
    const dayNum = String(dt.getUTCDate()).padStart(2, "0");
    const month = dt
      .toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })
      .toUpperCase();
    chips.push({ isoDate, weekday, dayNum, month });
  }

  return chips;
}

export function formatHoldCountdown(
  holdExpiresAt: string,
  nowMs: number = Date.now()
): { remainingMs: number; label: string; isExpired: boolean } {
  const target = new Date(holdExpiresAt).getTime();
  const remainingMs = Math.max(0, target - nowMs);
  if (remainingMs <= 0) {
    return { remainingMs: 0, label: "00:00", isExpired: true };
  }
  const totalSeconds = Math.floor(remainingMs / 1000);
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return { remainingMs, label: `${minutes}:${seconds}`, isExpired: false };
}

export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((6371 * 2 * Math.asin(Math.sqrt(a))).toFixed(1));
}
