export interface MapMarkerPoint {
  id: string;
  title: string;
  subtitle?: string;
  latitude: number;
  longitude: number;
  isSelected?: boolean;
}

export interface OsmMapViewProps {
  mode: "preview" | "discover" | "picker";
  centerLat?: number;
  centerLng?: number;
  zoom?: number;
  markers?: MapMarkerPoint[];
  height?: number;
  onSelectMarker?: (markerId: string) => void;
  onPickCoordinate?: (lat: number, lng: number) => void;
}

export function buildOsmLeafletHtml(params: {
  mode: "preview" | "discover" | "picker";
  centerLat: number;
  centerLng: number;
  zoom: number;
  markers: MapMarkerPoint[];
}): string {
  const tileUrl =
    (process.env.EXPO_PUBLIC_OSM_TILE_URL ?? "").trim() ||
    "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";

  const serializedMarkers = JSON.stringify(params.markers);

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; font-family: system-ui, -apple-system, sans-serif; }
    .leaflet-control-attribution { font-size: 10px !important; background: rgba(255,255,255,0.88) !important; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    (function() {
      var mode = ${JSON.stringify(params.mode)};
      var markersData = ${serializedMarkers};
      var map = L.map('map', { zoomControl: true }).setView([${params.centerLat}, ${params.centerLng}], ${params.zoom});

      L.tileLayer(${JSON.stringify(tileUrl)}, {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
      }).addTo(map);

      function postToApp(payload) {
        var msg = JSON.stringify(payload);
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(msg);
        } else if (window.parent && window.parent !== window) {
          window.parent.postMessage(msg, '*');
        }
      }

      var pickerMarker = null;

      if (mode === 'picker') {
        pickerMarker = L.marker([${params.centerLat}, ${params.centerLng}], { draggable: true }).addTo(map);
        pickerMarker.on('dragend', function(e) {
          var pos = e.target.getLatLng();
          postToApp({ type: 'pick_coordinate', lat: pos.lat, lng: pos.lng });
        });
        map.on('click', function(e) {
          pickerMarker.setLatLng(e.latlng);
          postToApp({ type: 'pick_coordinate', lat: e.latlng.lat, lng: e.latlng.lng });
        });
      } else {
        var bounds = [];
        markersData.forEach(function(item) {
          var marker = L.marker([item.latitude, item.longitude]).addTo(map);
          if (item.title) {
            marker.bindPopup('<strong>' + item.title + '</strong>' + (item.subtitle ? '<br/>' + item.subtitle : ''));
          }
          marker.on('click', function() {
            postToApp({ type: 'select_marker', id: item.id });
          });
          bounds.push([item.latitude, item.longitude]);
        });
        if (bounds.length > 1) {
          map.fitBounds(bounds, { padding: [32, 32], maxZoom: 14 });
        }
      }
    })();
  </script>
</body>
</html>`;
}
