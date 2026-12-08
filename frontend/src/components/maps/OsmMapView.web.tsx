import { createElement, useEffect, useMemo } from "react";
import { Text, View } from "react-native";
import { buildOsmLeafletHtml, type OsmMapViewProps } from "./osmHtml";

export function OsmMapView({
  mode,
  centerLat = 9.9252,
  centerLng = 78.1198,
  zoom = 12,
  markers = [],
  height = 240,
  onSelectMarker,
  onPickCoordinate,
}: OsmMapViewProps) {
  const html = useMemo(
    () =>
      buildOsmLeafletHtml({
        mode,
        centerLat,
        centerLng,
        zoom,
        markers,
      }),
    [mode, centerLat, centerLng, zoom, markers]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleMessage = (event: MessageEvent) => {
      if (typeof event.data !== "string") return;
      try {
        const payload = JSON.parse(event.data) as {
          type?: string;
          id?: string;
          lat?: number;
          lng?: number;
        };
        if (payload.type === "select_marker" && payload.id) {
          onSelectMarker?.(payload.id);
        } else if (
          payload.type === "pick_coordinate" &&
          typeof payload.lat === "number" &&
          typeof payload.lng === "number"
        ) {
          onPickCoordinate?.(payload.lat, payload.lng);
        }
      } catch {
        // Ignore unrelated window messages
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onSelectMarker, onPickCoordinate]);

  return (
    <View
      className="overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100"
      style={{ height }}
    >
      <View className="flex-1">
        {createElement("iframe", {
          title: "Event Map",
          srcDoc: html,
          style: { width: "100%", height: "100%", border: "none" },
        })}
      </View>
      <View className="bg-white/95 border-t border-neutral-200 px-3 py-1">
        <Text className="text-[10px] text-neutral-600">
          Map data © OpenStreetMap contributors • Tiles © CARTO
        </Text>
      </View>
    </View>
  );
}
