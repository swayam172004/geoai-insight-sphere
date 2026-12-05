
import { useEffect, useRef } from "react";
import type { AreaClassificationResult } from "@/lib/api";

type Props = {
  result: AreaClassificationResult;
};

const CLASS_COLORS: Record<string, string> = {
  tree: "#15803d",
  "shrub/grass": "#84cc16",
  cropland: "#eab308",
  "built-up": "#ef4444",
  bare: "#d6a66b",
  "snow/ice": "#e0f2fe",
  water: "#0ea5e9",
  wetland: "#14b8a6",
};

export function AreaPredictionMap({ result }: Props) {
  const mapElement = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mapElement.current) return;

    let map: import("leaflet").Map | null = null;
    let cancelled = false;

    const renderMap = async () => {
      const L = (await import("leaflet")).default;

      if (cancelled || !mapElement.current) return;

      map = L.map(mapElement.current, {
        zoomControl: true,
        preferCanvas: true,
      });

      L.tileLayer(
        "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
        {
          attribution: "© OpenStreetMap © CARTO",
          maxZoom: 19,
        }
      ).addTo(map);

      const bounds: import("leaflet").LatLngBounds = L.latLngBounds([]);

      result.results.forEach((patch) => {
        const halfSizeMeters = 325;
        const latOffset = halfSizeMeters / 111320;
        const cosLat = Math.max(
          Math.abs(Math.cos((patch.latitude * Math.PI) / 180)),
          0.01
        );
        const lonOffset = halfSizeMeters / (111320 * cosLat);

        const patchBounds: import("leaflet").LatLngBoundsExpression = [
          [
            patch.latitude - latOffset,
            patch.longitude - lonOffset,
          ],
          [
            patch.latitude + latOffset,
            patch.longitude + lonOffset,
          ],
        ];

        const color =
          CLASS_COLORS[patch.class_name.toLowerCase()] ?? "#a78bfa";

        const rectangle = L.rectangle(patchBounds, {
          color,
          weight: 2,
          fillColor: color,
          fillOpacity: 0.55,
        }).addTo(map!);

        rectangle.bindPopup(
          `<strong>${patch.class_name}</strong><br/>` +
          `Confidence: ${(patch.confidence * 100).toFixed(1)}%<br/>` +
          `Patch: ${patch.grid_row + 1}, ${patch.grid_col + 1}`
        );

        bounds.extend(patchBounds);
      });

      if (result.results.length > 0) {
        map.fitBounds(bounds, { padding: [24, 24], maxZoom: 15 });
      } else {
        map.setView(
          [result.center.latitude, result.center.longitude],
          13
        );
      }
    };

    void renderMap();

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [result]);

  return (
    <div className="space-y-4">
      <div
        ref={mapElement}
        className="h-[420px] w-full overflow-hidden rounded-xl border border-border/60"
      />

      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {Object.entries(CLASS_COLORS).map(([name, color]) => (
          <div key={name} className="flex items-center gap-2 text-xs">
            <span
              className="h-3 w-3 rounded-sm"
              style={{ backgroundColor: color }}
            />
            <span className="capitalize text-muted-foreground">{name}</span>
          </div>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        Each colored square represents one CNN prediction patch
        (approximately 650 m × 650 m). Select a square to view its
        predicted class and confidence.
      </p>
    </div>
  );
}
