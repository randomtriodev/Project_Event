import { useMemo } from "react";
import { Text, View } from "react-native";
import { WebView } from "react-native-webview";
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

  return (
    <View
      className="overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100"
      style={{ height }}
    >
      <WebView
        originWhitelist={["*"]}
        source={{ html }}
        style={{ flex: 1, backgroundColor: "transparent" }}
        javaScriptEnabled
        domStorageEnabled
        onMessage={(event) => {
          try {
            const payload = JSON.parse(event.nativeEvent.data) as {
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
            // Ignore malformed messages
          }
        }}
      />
      <View className="bg-white/95 border-t border-neutral-200 px-3 py-1">
        <Text className="text-[10px] text-neutral-600">
          Map data © OpenStreetMap contributors • Tiles © CARTO
        </Text>
      </View>
    </View>
  );
}
