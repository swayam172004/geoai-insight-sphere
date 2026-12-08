
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import type * as LType from "leaflet";
import { motion } from "framer-motion";
import {
  Maximize2,
  Ruler,
  Square,
  Hexagon,
  Search,
  Download,
  Layers,
  MapPin,
  Trash2,
  Loader2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { PageHeader } from "@/components/ui/page-header";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  api,
  type AnalysisResult,
  type ClassificationResult,
  type StudyAreaGeometry,
  type GeometryClassificationResult,
} from "../lib/api";

export const Route = createFileRoute("/map")({
  head: () => ({
    meta: [
      { title: "Interactive Map — GeoAI" },
      {
        name: "description",
        content:
          "Explore satellite, terrain, and AI-derived layers on an interactive map.",
      },
    ],
  }),
  component: MapPage,
});

type BaseKey = "satellite" | "osm" | "terrain";
type Mode = "none" | "marker" | "measure" | "polygon" | "rectangle";
type EarthLayerKey =
  | "ndvi"
  | "ndwi"
  | "ndbi"
  | "landcover"
  | "sentinel"
  | "elevation"
  | "slope";

type OverlayKey = "rivers" | "roads" | "spots" | "cities" | "admin";
type PointOverlayKey = "spots" | "cities";

const OVERLAY_TILE_CONFIG: Partial<
  Record<OverlayKey, { url: string; attribution: string }>
> = {
  roads: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}",
    attribution: "Esri, HERE, Garmin, © OpenStreetMap contributors",
  },
  rivers: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Reference_Overlay/MapServer/tile/{z}/{y}/{x}",
    attribution: "Esri, HERE, Garmin, © OpenStreetMap contributors",
  },
  admin: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
    attribution: "Esri, HERE, Garmin, © OpenStreetMap contributors",
  },
};

const BASE_MAPS: Record<
  BaseKey,
  { name: string; url: string; attribution: string }
> = {
  osm: {
    name: "OpenStreetMap",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "© OpenStreetMap contributors",
  },
  satellite: {
    name: "Satellite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles © Esri",
  },
  terrain: {
    name: "Terrain",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution: "© OpenTopoMap",
  },
};

function MapPage() {
  const mapDiv = useRef<HTMLDivElement>(null);
  const LRef = useRef<typeof LType | null>(null);
  const mapRef = useRef<LType.Map | null>(null);
  const baseLayerRef = useRef<LType.TileLayer | null>(null);
  const earthLayerRef = useRef<LType.TileLayer | null>(null);
  const overlayTileLayersRef = useRef<
    Partial<Record<OverlayKey, LType.TileLayer>>
  >({});
  const overlayPointLayersRef = useRef<
    Partial<Record<PointOverlayKey, LType.LayerGroup>>
  >({});
  const drawLayerRef = useRef<LType.FeatureGroup | null>(null);
  const measureLayerRef = useRef<LType.LayerGroup | null>(null);

  const measurePointsRef = useRef<LType.LatLng[]>([]);
  const polyPointsRef = useRef<LType.LatLng[]>([]);
  const rectStartRef = useRef<LType.LatLng | null>(null);
  const modeRef = useRef<Mode>("none");
  const requestIdRef = useRef(0);
  const geometryRequestIdRef = useRef(0);

  const [base, setBase] = useState<BaseKey>("osm");
  const [activeEarthLayer, setActiveEarthLayer] =
    useState<EarthLayerKey | null>(null);
  const [earthLayerLoading, setEarthLayerLoading] = useState(false);
  const [mode, setMode] = useState<Mode>("none");

  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);

  const [prediction, setPrediction] =
    useState<ClassificationResult | null>(null);
  const [predError, setPredError] = useState<string | null>(null);
  const [predicting, setPredicting] = useState(false);

  const [selectedGeometry, setSelectedGeometry] =
    useState<StudyAreaGeometry | null>(null);
  const [geometryResult, setGeometryResult] =
    useState<GeometryClassificationResult | null>(null);
  const [geometryLoading, setGeometryLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [click, setClick] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  const [overlays, setOverlays] = useState<Record<OverlayKey, boolean>>({
    roads: false,
    rivers: false,
    spots: false,
    cities: false,
    admin: false,
  });

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  // Wake the backend when the map page opens.
  useEffect(() => {
    api.health().catch(() => {});
  }, []);

  // Initialize Leaflet map.
  useEffect(() => {
    if (!mapDiv.current || mapRef.current) return;

    let cancelled = false;

    (async () => {
      const L = (await import("leaflet")).default;

      if (cancelled || !mapDiv.current) return;

      LRef.current = L;

      const map = L.map(mapDiv.current, {
        zoomControl: true,
        preferCanvas: true,
      }).setView([20, 0], 3);

      mapRef.current = map;

      baseLayerRef.current = L.tileLayer(BASE_MAPS.osm.url, {
        attribution: BASE_MAPS.osm.attribution,
        maxZoom: 19,
      }).addTo(map);

      drawLayerRef.current = L.featureGroup().addTo(map);
      measureLayerRef.current = L.layerGroup().addTo(map);

      map.on("click", async (event: LType.LeafletMouseEvent) => {
        const { lat: latitude, lng: longitude } = event.latlng;

        setClick({ lat: latitude, lng: longitude });

        handleMapClick(event.latlng);

        // Drawing tools must not trigger point analysis.
        if (
          modeRef.current !== "none" &&
          modeRef.current !== "marker"
        ) {
          return;
        }

        const requestId = ++requestIdRef.current;
        const isCurrent = () => requestId === requestIdRef.current;

        setLoading(true);
        setPredicting(true);
        setPrediction(null);
        setPredError(null);

        const analysisJob = api
          .analyze(latitude, longitude)
          .then((result) => {
            if (!isCurrent()) return;
            setAnalysis(result);
            toast.success("Location analysis completed");
          })
          .catch((error) => {
            if (!isCurrent()) return;

            console.error(error);

            toast.error("Analysis failed", {
              description:
                error instanceof Error
                  ? error.message
                  : "Could not analyze this location.",
            });
          })
          .finally(() => {
            if (isCurrent()) setLoading(false);
          });

        const predictionJob = api
          .classify(latitude, longitude)
          .then((result) => {
            if (isCurrent()) setPrediction(result);
          })
          .catch((error) => {
            if (!isCurrent()) return;

            setPredError(
              error instanceof Error
                ? error.message
                : "Prediction is unavailable."
            );
          })
          .finally(() => {
            if (isCurrent()) setPredicting(false);
          });

        await Promise.allSettled([analysisJob, predictionJob]);
      });
    })();

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  // Change base map.
  useEffect(() => {
    const map = mapRef.current;
    const L = LRef.current;

    if (!map || !baseLayerRef.current || !L) return;

    map.removeLayer(baseLayerRef.current);

    const config = BASE_MAPS[base];

    baseLayerRef.current = L.tileLayer(config.url, {
      attribution: config.attribution,
      maxZoom: 19,
    }).addTo(map);
  }, [base]);

  // Load real Earth Engine observation layers.
useEffect(() => {
  const map = mapRef.current;
  const L = LRef.current;

  if (!map || !L) return;

  let cancelled = false;

  earthLayerRef.current?.remove();
  earthLayerRef.current = null;

  if (!activeEarthLayer) {
    setEarthLayerLoading(false);
    return;
  }

  setEarthLayerLoading(true);

  api.mapLayer(activeEarthLayer)
    .then((result) => {
      if (cancelled) return;

      earthLayerRef.current = L.tileLayer(result.tile_url, {
        attribution: result.attribution,
        opacity: 0.75,
        maxZoom: 19,
      }).addTo(map);

      toast.success(`${activeEarthLayer.toUpperCase()} layer loaded`);
    })
    .catch((error) => {
      if (cancelled) return;

      setActiveEarthLayer(null);
      toast.error("Earth observation layer failed", {
        description:
          error instanceof Error ? error.message : "Unable to load layer.",
      });
    })
    .finally(() => {
      if (!cancelled) setEarthLayerLoading(false);
    });

  return () => {
    cancelled = true;
  };
  }, [activeEarthLayer]);
  // Toggle geographic reference overlays on the Interactive Map.
  useEffect(() => {
    const map = mapRef.current;
    const L = LRef.current;

    if (!map || !L) return;

    let cancelled = false;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;

    // Raster overlays: global roads, waterways/reference features, and boundaries.
    (["roads", "rivers", "admin"] as const).forEach((key) => {
      const existing = overlayTileLayersRef.current[key];
      const config = OVERLAY_TILE_CONFIG[key];

      if (overlays[key] && !existing && config) {
        overlayTileLayersRef.current[key] = L.tileLayer(config.url, {
          attribution: config.attribution,
          opacity: 0.9,
          maxZoom: 19,
          zIndex: 410,
        }).addTo(map);
      } else if (!overlays[key] && existing) {
        map.removeLayer(existing);
        delete overlayTileLayersRef.current[key];
      }
    });

    // Point overlays use OpenStreetMap data for the visible map area.
    const loadPointOverlay = async (key: PointOverlayKey) => {
      const oldLayer = overlayPointLayersRef.current[key];
      if (oldLayer) {
        map.removeLayer(oldLayer);
        delete overlayPointLayersRef.current[key];
      }

      if (!overlays[key] || cancelled) return;

      const minimumZoom = key === "spots" ? 13 : 6;
      if (map.getZoom() < minimumZoom) return;

      const bounds = map.getBounds();
      const south = bounds.getSouth().toFixed(5);
      const west = bounds.getWest().toFixed(5);
      const north = bounds.getNorth().toFixed(5);
      const east = bounds.getEast().toFixed(5);
      const bbox = `${south},${west},${north},${east}`;

      const selector =
        key === "spots"
          ? `node["amenity"](${bbox});node["tourism"](${bbox});node["historic"](${bbox});node["leisure"](${bbox});node["shop"](${bbox});`
          : `node["place"~"city|town|village|hamlet"](${bbox});`;

      const query = `[out:json][timeout:25];(${selector});out body 300;`;

      try {
        const response = await fetch("https://overpass-api.de/api/interpreter", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ data: query }),
        });

        if (!response.ok) {
          throw new Error(`Map data service returned ${response.status}`);
        }

        const payload = (await response.json()) as {
          elements?: Array<{
            type: string;
            lat?: number;
            lon?: number;
            tags?: Record<string, string>;
          }>;
        };

        if (cancelled || !overlays[key]) return;

        const layer = L.layerGroup();
        (payload.elements ?? []).forEach((element) => {
          if (
            element.type !== "node" ||
            typeof element.lat !== "number" ||
            typeof element.lon !== "number"
          ) {
            return;
          }

          const tags = element.tags ?? {};
          const label =
            tags.name ??
            tags.amenity ??
            tags.tourism ??
            tags.historic ??
            tags.place ??
            tags.shop ??
            (key === "spots" ? "Point of interest" : "Settlement");

          const marker = L.circleMarker([element.lat, element.lon], {
            radius: key === "cities" ? 5 : 4,
            color: key === "cities" ? "#f59e0b" : "#38bdf8",
            weight: 1.5,
            fillColor: key === "cities" ? "#f59e0b" : "#38bdf8",
            fillOpacity: 0.85,
          });

          marker.bindTooltip(label, {
            direction: "top",
            opacity: 0.9,
            permanent: key === "cities",
          });
          marker.addTo(layer);
        });

        if (!cancelled) {
          layer.addTo(map);
          overlayPointLayersRef.current[key] = layer;
        }
      } catch (error) {
        if (!cancelled) {
          console.error(`Unable to load ${key} overlay`, error);
          toast.error(`${key === "spots" ? "Spots" : "Cities"} overlay unavailable`, {
            description: "The OpenStreetMap data service could not be reached. Try again shortly.",
          });
        }
      }
    };

    const refreshPointOverlays = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        void loadPointOverlay("spots");
        void loadPointOverlay("cities");
      }, 450);
    };

    void loadPointOverlay("spots");
    void loadPointOverlay("cities");
    map.on("moveend", refreshPointOverlays);

    return () => {
      cancelled = true;
      if (refreshTimer) clearTimeout(refreshTimer);
      map.off("moveend", refreshPointOverlays);

      (["roads", "rivers", "admin"] as const).forEach((key) => {
        const layer = overlayTileLayersRef.current[key];
        if (layer) map.removeLayer(layer);
        delete overlayTileLayersRef.current[key];
      });

      (["spots", "cities"] as const).forEach((key) => {
        const layer = overlayPointLayersRef.current[key];
        if (layer) map.removeLayer(layer);
        delete overlayPointLayersRef.current[key];
      });
    };
  }, [overlays]);

  // Handle drawing tools.
  function handleMapClick(latlng: LType.LatLng) {
    const draw = drawLayerRef.current;
    const L = LRef.current;

    if (!draw || !L) return;

    const currentMode = modeRef.current;

    const labelStyle =
      "background:oklch(0.14 0.03 265 / 0.9);color:#fff;padding:4px 8px;border-radius:9999px;font-size:11px;border:1px solid oklch(0.78 0.17 210);white-space:nowrap;";

    if (currentMode === "marker") {
      L.marker(latlng).addTo(draw);
    }

    // Distance measurement.
    else if (currentMode === "measure") {
      const measureLayer = measureLayerRef.current;

      if (!measureLayer) return;

      measurePointsRef.current.push(latlng);

      const points = measurePointsRef.current;

      measureLayer.clearLayers();

      points.forEach((point) => {
        L.circleMarker(point, {
          radius: 4,
          color: "#38bdf8",
          fillOpacity: 1,
        }).addTo(measureLayer);
      });

      L.polyline(points, {
        color: "#38bdf8",
        weight: 3,
        dashArray: "6 6",
      }).addTo(measureLayer);

      if (points.length >= 2) {
        let distance = 0;

        for (let i = 1; i < points.length; i++) {
          distance += points[i - 1].distanceTo(points[i]);
        }

        const lastPoint = points[points.length - 1];

        L.marker(lastPoint, {
          icon: L.divIcon({
            className: "",
            html: `<div style="${labelStyle}">${(
              distance / 1000
            ).toFixed(2)} km</div>`,
          }),
        }).addTo(measureLayer);
      }
    }

    // Polygon drawing.
    else if (currentMode === "polygon") {
      polyPointsRef.current.push(latlng);

      const points = polyPointsRef.current;

      draw.eachLayer((layer) => {
        if (
          (layer as unknown as { _geoaiTemp?: boolean })._geoaiTemp
        ) {
          draw.removeLayer(layer);
        }
      });

      if (points.length >= 2) {
        const polygon = L.polygon(points, {
          color: "#a78bfa",
          fillOpacity: 0.2,
        }).addTo(draw);

        (
          polygon as unknown as { _geoaiTemp: boolean }
        )._geoaiTemp = true;
      }
    }

    // Rectangle drawing.
    else if (currentMode === "rectangle") {
      if (!rectStartRef.current) {
        rectStartRef.current = latlng;
        toast.info("Select the opposite corner of your study area.");
      } else {
        const rectangle = L.rectangle(
          L.latLngBounds(rectStartRef.current, latlng),
          {
            color: "#34d399",
            fillOpacity: 0.15,
          }
        ).addTo(draw);

        const geometry = rectangle.toGeoJSON().geometry;

        if (geometry.type === "Polygon") {
          setSelectedGeometry(geometry as StudyAreaGeometry);
          setGeometryResult(null);
          toast.success("Rectangle selected. Ready for analysis.");
        }

        rectStartRef.current = null;
        setMode("none");
      }
    }
  }

  // Finish polygon drawing.
  const finishPolygon = () => {
    const draw = drawLayerRef.current;

    if (!draw) return;

    if (polyPointsRef.current.length < 3) {
      toast.error("A polygon needs at least 3 points.");
      return;
    }

    let geometry: StudyAreaGeometry | null = null;

    draw.eachLayer((layer) => {
      const temporaryLayer = layer as unknown as {
        _geoaiTemp?: boolean;
      };

      if (temporaryLayer._geoaiTemp) {
        const geo = (layer as unknown as LType.Polygon).toGeoJSON().geometry;
        if (geo?.type === "Polygon") {
          geometry = geo as StudyAreaGeometry;
        }

        temporaryLayer._geoaiTemp = false;
      }
    });

    polyPointsRef.current = [];
    setMode("none");

    if (geometry) {
      setSelectedGeometry(geometry);
      setGeometryResult(null);
      toast.success("Polygon selected. Ready for analysis.");
    }
  };

  // Analyze the selected polygon or rectangle.
  const analyzeSelectedArea = async () => {
    if (!selectedGeometry) {
      toast.error("Draw a polygon or rectangle first.");
      return;
    }

    const requestId = ++geometryRequestIdRef.current;

    setGeometryLoading(true);
    setGeometryResult(null);

    try {
      const result = await api.classifyGeometry(selectedGeometry);

      if (requestId !== geometryRequestIdRef.current) return;

      setGeometryResult(result);

      toast.success(
        `Study area analyzed: ${result.patch_count} AI patches`
      );
    } catch (error) {
      if (requestId !== geometryRequestIdRef.current) return;

      toast.error("Area analysis failed", {
        description:
          error instanceof Error
            ? error.message
            : "Could not analyze this study area.",
      });
    } finally {
      if (requestId === geometryRequestIdRef.current) {
        setGeometryLoading(false);
      }
    }
  };

  // Clear map and all results.
  const clearAll = () => {
    requestIdRef.current += 1;
    geometryRequestIdRef.current += 1;

    drawLayerRef.current?.clearLayers();
    measureLayerRef.current?.clearLayers();

    measurePointsRef.current = [];
    polyPointsRef.current = [];
    rectStartRef.current = null;

    setMode("none");
    setClick(null);

    setAnalysis(null);
    setPrediction(null);
    setPredError(null);

    setLoading(false);
    setPredicting(false);

    setSelectedGeometry(null);
    setGeometryResult(null);
    setGeometryLoading(false);

    toast.success("Map and analysis cleared");
  };

  // Fullscreen map.
  const toggleFullscreen = () => {
    const element = mapDiv.current?.parentElement;

    if (!element) return;

    if (!document.fullscreenElement) {
      void element.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  };

  // Export drawn features.
  const exportGeoJSON = () => {
    const draw = drawLayerRef.current;

    if (!draw) return;

    const geojson = draw.toGeoJSON();

    const blob = new Blob(
      [JSON.stringify(geojson, null, 2)],
      { type: "application/geo+json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "geoai-export.geojson";
    link.click();

    URL.revokeObjectURL(url);
  };

  // Search for a location.
  const runSearch = async () => {
    const query = search.trim();

    if (!query) return;

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
          query
        )}`
      );

      if (!response.ok) {
        throw new Error("Location search is unavailable.");
      }

      const results = (await response.json()) as {
        lat: string;
        lon: string;
        display_name: string;
      }[];

      const result = results[0];

      if (!result) {
        toast.error("No location found");
        return;
      }

      const latitude = Number(result.lat);
      const longitude = Number(result.lon);

      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude)
      ) {
        throw new Error("The location result was invalid.");
      }

      mapRef.current?.flyTo([latitude, longitude], 10);

      setClick({ lat: latitude, lng: longitude });
      toast.success(result.display_name);

      const requestId = ++requestIdRef.current;
      const isCurrent = () => requestId === requestIdRef.current;

      setLoading(true);
      setPredicting(true);
      setPrediction(null);
      setPredError(null);

      const analysisJob = api
        .analyze(latitude, longitude)
        .then((value) => {
          if (isCurrent()) setAnalysis(value);
        })
        .catch((error) => {
          if (isCurrent()) {
            toast.error("Analysis failed", {
              description:
                error instanceof Error
                  ? error.message
                  : "Could not analyze this location.",
            });
          }
        })
        .finally(() => {
          if (isCurrent()) setLoading(false);
        });

      const predictionJob = api
        .classify(latitude, longitude)
        .then((value) => {
          if (isCurrent()) setPrediction(value);
        })
        .catch((error) => {
          if (isCurrent()) {
            setPredError(
              error instanceof Error
                ? error.message
                : "Prediction is unavailable."
            );
          }
        })
        .finally(() => {
          if (isCurrent()) setPredicting(false);
        });

      await Promise.allSettled([analysisJob, predictionJob]);
    } catch (error) {
      toast.error("Search failed", {
        description:
          error instanceof Error
            ? error.message
            : "Could not search for that location.",
      });
    }
  };

  const toolBtn = (active: boolean) =>
    `rounded-lg ${
      active ? "bg-primary text-primary-foreground" : ""
    }`;

  const classCounts =
    geometryResult?.results.reduce<Record<string, number>>(
      (counts, item) => {
        counts[item.class_name] =
          (counts[item.class_name] ?? 0) + 1;
        return counts;
      },
      {}
    ) ?? {};

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 lg:px-10">
      <PageHeader
        eyebrow="Geospatial"
        title="Interactive Map"
        description="Draw, measure, and explore earth-observation data on an interactive map."
        actions={
          <Button
            onClick={exportGeoJSON}
            variant="outline"
            size="sm"
          >
            <Download className="mr-2 h-4 w-4" />
            Export GeoJSON
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <GlassCard className="overflow-hidden p-0">
          {/* Map toolbar */}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border/60 p-3">
            <div className="flex min-w-0 flex-wrap items-center gap-1">
              <Button
                size="icon"
                variant="ghost"
                className={toolBtn(mode === "marker")}
                onClick={() =>
                  setMode(mode === "marker" ? "none" : "marker")
                }
                aria-label="Marker"
              >
                <MapPin className="h-4 w-4" />
              </Button>

              <Button
                size="icon"
                variant="ghost"
                className={toolBtn(mode === "measure")}
                onClick={() => {
                  measurePointsRef.current = [];
                  measureLayerRef.current?.clearLayers();
                  setMode(
                    mode === "measure" ? "none" : "measure"
                  );
                }}
                aria-label="Measure"
              >
                <Ruler className="h-4 w-4" />
              </Button>

              <Button
                size="icon"
                variant="ghost"
                className={toolBtn(mode === "polygon")}
                onClick={() => {
                  polyPointsRef.current = [];
                  setSelectedGeometry(null);
                  setGeometryResult(null);

                  setMode(
                    mode === "polygon" ? "none" : "polygon"
                  );
                }}
                aria-label="Polygon"
              >
                <Hexagon className="h-4 w-4" />
              </Button>

              {mode === "polygon" && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={finishPolygon}
                >
                  Finish
                </Button>
              )}

              <Button
                size="icon"
                variant="ghost"
                className={toolBtn(mode === "rectangle")}
                onClick={() => {
                  rectStartRef.current = null;
                  setSelectedGeometry(null);
                  setGeometryResult(null);

                  setMode(
                    mode === "rectangle" ? "none" : "rectangle"
                  );
                }}
                aria-label="Rectangle"
              >
                <Square className="h-4 w-4" />
              </Button>

              {selectedGeometry && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void analyzeSelectedArea()}
                  disabled={geometryLoading}
                >
                  {geometryLoading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="mr-2 h-4 w-4" />
                  )}
                  Analyze Area
                </Button>
              )}

              <Button
                size="icon"
                variant="ghost"
                onClick={clearAll}
                aria-label="Clear"
              >
                <Trash2 className="h-4 w-4" />
              </Button>

              <Button
                size="icon"
                variant="ghost"
                onClick={toggleFullscreen}
                aria-label="Fullscreen"
              >
                <Maximize2 className="h-4 w-4" />
              </Button>
            </div>

            <div className="relative hidden sm:block">
              <Input
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                onKeyDown={(event) =>
                  event.key === "Enter" && void runSearch()
                }
                placeholder="Search location…"
                aria-label="Search location"
                className="h-9 w-56 bg-background/50 pl-9"
              />
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>

          {/* Map canvas */}
          <div className="relative">
            <div
              ref={mapDiv}
              className="h-[68vh] min-h-[520px] w-full"
            />

            {click && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="pointer-events-none absolute bottom-3 left-3 z-[400] rounded-full border border-border/60 bg-background/80 px-3 py-1 text-xs backdrop-blur"
              >
                {click.lat.toFixed(5)}, {click.lng.toFixed(5)}
              </motion.div>
            )}
          </div>
        </GlassCard>

        {/* Right sidebar */}
        <div className="space-y-4">
          {/* Location analysis */}
          <GlassCard>
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <MapPin className="h-4 w-4 text-primary" />
              Location Analysis
              {loading && (
                <Loader2 className="ml-auto h-4 w-4 animate-spin" />
              )}
            </div>

            {analysis ? (
              <div className="space-y-2 text-sm">
                <div className="text-base font-semibold">
                  {analysis.land_cover}
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-muted-foreground">
                  <span>NDVI</span>
                  <span className="text-foreground">
                    {analysis.ndvi.toFixed(3)}
                  </span>

                  <span>NDWI</span>
                  <span className="text-foreground">
                    {analysis.ndwi.toFixed(3)}
                  </span>

                  <span>NDBI</span>
                  <span className="text-foreground">
                    {analysis.ndbi.toFixed(3)}
                  </span>

                  <span>Elevation</span>
                  <span className="text-foreground">
                    {analysis.elevation.toFixed(0)} m
                  </span>

                  <span>Slope</span>
                  <span className="text-foreground">
                    {analysis.slope.toFixed(1)}°
                  </span>

                  <span>Temperature</span>
                  <span className="text-foreground">
                    {analysis.temperature.toFixed(1)} °C
                  </span>

                  <span>Humidity</span>
                  <span className="text-foreground">
                    {analysis.humidity.toFixed(0)} %
                  </span>

                  <span>Rainfall (12 mo)</span>
                  <span className="text-foreground">
                    {analysis.rainfall.toFixed(0)} mm
                  </span>
                </div>

                <p className="pt-2 text-xs text-muted-foreground">
                  {analysis.summary}
                </p>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                {loading
                  ? "Analyzing this location… the first request can take up to a minute."
                  : "Click anywhere on the map to analyze that location."}
              </p>
            )}
          </GlassCard>

          {/* Point AI prediction */}
          <GlassCard>
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-primary" />
              AI Land-Cover Prediction
              {predicting && (
                <Loader2 className="ml-auto h-4 w-4 animate-spin" />
              )}
            </div>

            {prediction ? (
              <div className="space-y-2 text-sm">
                <div className="flex items-baseline justify-between">
                  <span className="text-base font-semibold capitalize">
                    {prediction.class_name}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {(prediction.confidence * 100).toFixed(0)}% confident
                  </span>
                </div>

                <div className="space-y-1.5">
                  {Object.entries(prediction.probabilities)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 3)
                    .map(([name, probability]) => (
                      <div key={name} className="text-xs">
                        <div className="flex justify-between text-muted-foreground">
                          <span className="capitalize">{name}</span>
                          <span>
                            {(probability * 100).toFixed(0)}%
                          </span>
                        </div>

                        <div className="h-1.5 rounded-full bg-muted">
                          <div
                            className="h-1.5 rounded-full bg-primary"
                            style={{
                              width: `${Math.round(
                                probability * 100
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                </div>

                <p className="pt-1 text-xs text-muted-foreground">
                  Sentinel-2, {prediction.model_info.bands.length} bands,{" "}
                  {prediction.model_info.composite}.
                </p>
              </div>
            ) : predError ? (
              <p className="text-xs text-muted-foreground">
                Prediction unavailable: {predError}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                {predicting
                  ? "Running the model on a Sentinel-2 patch…"
                  : "Click the map to get the model’s land-cover prediction."}
              </p>
            )}
          </GlassCard>

          {/* Selected area AI results */}
          {geometryResult && (
            <GlassCard>
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <Sparkles className="h-4 w-4 text-primary" />
                Selected Area Results
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    Area
                  </span>
                  <span>
                    {geometryResult.study_area_km2.toFixed(2)} km²
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    AI patches
                  </span>
                  <span>{geometryResult.patch_count}</span>
                </div>

                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    Raster dimensions
                  </span>
                  <span>
                    {geometryResult.raster_dimensions.width} ×{" "}
                    {geometryResult.raster_dimensions.height}
                  </span>
                </div>

                <div className="text-xs text-muted-foreground">
                  Each prediction represents a{" "}
                  {geometryResult.patch_size_pixels} ×{" "}
                  {geometryResult.patch_size_pixels} pixel Sentinel-2 patch.
                </div>

                <div className="border-t border-border/60 pt-2">
                  {Object.entries(classCounts)
                    .sort((a, b) => b[1] - a[1])
                    .map(([name, count]) => (
                      <div
                        key={name}
                        className="flex justify-between py-1 text-xs"
                      >
                        <span className="capitalize">{name}</span>
                        <span>{count} patches</span>
                      </div>
                    ))}
                </div>

                <p className="border-t border-border/60 pt-2 text-xs text-muted-foreground">
                  Source: Sentinel-2 ·{" "}
                  {geometryResult.model_info.composite}
                </p>
              </div>
            </GlassCard>
          )}

          {geometryLoading && (
            <GlassCard>
              <div className="flex items-center gap-3 text-sm">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                <div>
                  <div className="font-medium">
                    Analyzing selected area
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Retrieving satellite imagery and running the AI model…
                  </div>
                </div>
              </div>
            </GlassCard>
          )}

          {/* Base map selector */}
          <GlassCard>
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Layers className="h-4 w-4 text-primary" />
              Base Map
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(BASE_MAPS) as BaseKey[]).map((key) => (
                <Button
                  key={key}
                  size="sm"
                  variant={base === key ? "default" : "outline"}
                  onClick={() => setBase(key)}
                >
                  {BASE_MAPS[key].name}
                </Button>
              ))}
            </div>
          </GlassCard>

          {/* Overlay layers */}
          <GlassCard>
            <div className="mb-3 flex items-center justify-between text-sm font-semibold">
              Overlay Layers
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                {Object.values(overlays).filter(Boolean).length} active
              </span>
            </div>

            <div className="space-y-3">
              {(
                [
                  ["rivers", "Rivers & waterways"],
                  ["roads", "Roads & transport"],
                  ["spots", "Points of interest"],
                  ["cities", "Cities & settlements"],
                  ["admin", "Administrative boundaries"],
                ] as [OverlayKey, string][]
              ).map(([key, label]) => (
                <div
                  key={key}
                  className="flex items-center justify-between text-sm"
                >
                  <span>{label}</span>
                  <Switch
                    checked={overlays[key]}
                    onCheckedChange={(checked) =>
                      setOverlays((current) => ({
                        ...current,
                        [key]: checked,
                      }))
                    }
                    aria-label={`${label} overlay`}
                  />
                </div>
              ))}
            </div>

            <p className="mt-3 text-xs text-muted-foreground">
              Roads, waterways and boundaries use global Esri reference tiles.
              Cities and points of interest load from OpenStreetMap around the
              visible map area. Zoom in to see detailed places.
            </p>
          </GlassCard>

                    {/* Earth observation layers */}
          <GlassCard>
            <div className="mb-3 flex items-center justify-between text-sm font-semibold">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-primary" />
                Earth Observation
              </div>
              {earthLayerLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
              ) : (
                <span className="text-[10px] text-muted-foreground">
                  {activeEarthLayer ? "Layer active" : "Select a layer"}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  "ndvi",
                  "ndwi",
                  "ndbi",
                  "sentinel",
                  "landcover",
                  "elevation",
                  "slope",
                ] as EarthLayerKey[]
              ).map((layer) => (
                <Button
                  key={layer}
                  size="sm"
                  variant={activeEarthLayer === layer ? "default" : "outline"}
                  className="capitalize"
                  disabled={earthLayerLoading}
                  onClick={() =>
                    setActiveEarthLayer(
                      activeEarthLayer === layer ? null : layer
                    )
                  }
                >
                  {layer}
                </Button>
              ))}
            </div>

            {activeEarthLayer && (
              <Button
                size="sm"
                variant="ghost"
                className="mt-2 w-full"
                disabled={earthLayerLoading}
                onClick={() => setActiveEarthLayer(null)}
              >
                Remove Earth Observation Layer
              </Button>
            )}

            <p className="mt-2 text-xs text-muted-foreground">
              Satellite-derived environmental and terrain layers from Google Earth Engine.
            </p>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
