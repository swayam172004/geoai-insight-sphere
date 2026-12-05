import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import type * as LType from "leaflet";
import { motion } from "framer-motion";
import {
  Maximize2, Ruler, Square, Hexagon, Search, Download, Layers, MapPin, Trash2, Loader2, Sparkles,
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
      { name: "description", content: "Explore satellite, terrain, and AI-derived layers on an interactive map." },
    ],
  }),
  component: MapPage,
});


type BaseKey = "satellite" | "osm" | "terrain";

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


type Mode = "none" | "marker" | "measure" | "polygon" | "rectangle";

function MapPage() {
  const mapDiv = useRef<HTMLDivElement>(null);
  const LRef = useRef<typeof LType | null>(null);
  const mapRef = useRef<LType.Map | null>(null);
  const baseLayerRef = useRef<LType.TileLayer | null>(null);
  const drawLayerRef = useRef<LType.FeatureGroup | null>(null);
  const measureLayerRef = useRef<LType.LayerGroup | null>(null);
  const measurePointsRef = useRef<LType.LatLng[]>([]);
  const polyPointsRef = useRef<LType.LatLng[]>([]);
  const rectStartRef = useRef<LType.LatLng | null>(null);
  const modeRef = useRef<Mode>("none");

  const [base, setBase] = useState<BaseKey>("osm");
  const [mode, setMode] = useState<Mode>("none");
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [prediction, setPrediction] = useState<ClassificationResult | null>(null);
  const [predError, setPredError] = useState<string | null>(null);
  const [predicting, setPredicting] = useState(false);
  const [selectedGeometry, setSelectedGeometry] =
  useState<StudyAreaGeometry | null>(null);
  const [geometryResult, setGeometryResult] =
  useState<GeometryClassificationResult | null>(null);
  const [geometryLoading, setGeometryLoading] = useState(false);
  const requestIdRef = useRef(0); // ignore answers to older clicks
  const [search, setSearch] = useState("");
  const [click, setClick] = useState<{ lat: number; lng: number } | null>(null);
  const [overlays] = useState({
    roads: false, rivers: false, forest: false, cities: false, admin: false,
  });

  useEffect(() => { modeRef.current = mode; }, [mode]);

  // Wake the backend as soon as the page opens, so the first click is not slow.
  useEffect(() => { api.health().catch(() => {}); }, []);

  useEffect(() => {
    if (!mapDiv.current || mapRef.current) return;
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !mapDiv.current) return;
      LRef.current = L;
      const map = L.map(mapDiv.current, { zoomControl: true, preferCanvas: true }).setView([20, 0], 3);
      mapRef.current = map;
      baseLayerRef.current = L.tileLayer(BASE_MAPS.osm.url, { attribution: BASE_MAPS.osm.attribution,maxZoom:19 }).addTo(map);
      drawLayerRef.current = L.featureGroup().addTo(map);
      measureLayerRef.current = L.layerGroup().addTo(map);
      map.on("click", async (e: L.LeafletMouseEvent) => {
        const { lat: latitude, lng: longitude } = e.latlng;
        setClick({ lat: latitude, lng: longitude });
        handleMapClick(e.latlng);

        // Measure / polygon / rectangle clicks are drawing, not analysis requests.
        if (modeRef.current !== "none" && modeRef.current !== "marker") return;

        const reqId = ++requestIdRef.current;
        const isCurrent = () => reqId === requestIdRef.current;
        setLoading(true);
        setPredicting(true);
        setPrediction(null);
        setPredError(null);
        // Run the data analysis and the AI prediction at the same time.
        const analysisJob = api
          .analyze(latitude, longitude)
          .then((result) => {
            if (!isCurrent()) return;
            setAnalysis(result);
            toast.success("Analysis completed");
          })
          .catch((err) => {
            console.error(err);
            if (isCurrent()) { toast.error("Analysis failed", { description: (err as Error).message, });
                             }
          })
          .finally(() => { if (isCurrent()) setLoading(false); });

        const predictionJob = api
          .classify(latitude, longitude)
          .then((result) => {
            if (isCurrent()) setPrediction(result);
          })
          .catch((err) => {
            if (isCurrent()) setPredError((err as Error).message);
          })
          .finally(() => {
            if (isCurrent()) setPredicting(false);
          });

        
        await Promise.allSettled([
          analysisJob,
          predictionJob,
          
        ]);

      });
    })();
    return () => { cancelled = true; mapRef.current?.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const L = LRef.current;
    if (!map || !baseLayerRef.current || !L) return;
    map.removeLayer(baseLayerRef.current);
    const cfg = BASE_MAPS[base];
    baseLayerRef.current = L.tileLayer(cfg.url, { attribution: cfg.attribution }).addTo(map);
  }, [base]);

    function handleMapClick(latlng: LType.LatLng) {
    const draw = drawLayerRef.current;
    const L = LRef.current;
    if (!draw || !L) return;

    const m = modeRef.current;

    const labelStyle =
      "background:oklch(0.14 0.03 265 / 0.9);color:#fff;padding:4px 8px;border-radius:9999px;font-size:11px;border:1px solid oklch(0.78 0.17 210);white-space:nowrap;";

    if (m === "marker") {
      L.marker(latlng).addTo(draw);
    } else if (m === "measure") {
      const measureLayer = measureLayerRef.current;
      if (!measureLayer) return;

      measurePointsRef.current.push(latlng);
      const pts = measurePointsRef.current;
      measureLayer.clearLayers();

      pts.forEach((p) =>
        L.circleMarker(p, {
          radius: 4,
          color: "#38bdf8",
          fillOpacity: 1,
        }).addTo(measureLayer)
      );

      L.polyline(pts, {
        color: "#38bdf8",
        weight: 3,
        dashArray: "6 6",
      }).addTo(measureLayer);

      if (pts.length >= 2) {
        let dist = 0;
        for (let i = 1; i < pts.length; i++) {
          dist += pts[i - 1].distanceTo(pts[i]);
        }

        const last = pts[pts.length - 1];
        L.marker(last, {
          icon: L.divIcon({
            className: "",
            html: `<div style="${labelStyle}">${(dist / 1000).toFixed(2)} km</div>`,
          }),
        }).addTo(measureLayer);
      }
    } else if (m === "polygon") {
      polyPointsRef.current.push(latlng);
      const pts = polyPointsRef.current;

      draw.eachLayer((layer) => {
        if ((layer as unknown as { _geoaiTemp?: boolean })._geoaiTemp) {
          draw.removeLayer(layer);
        }
      });

      if (pts.length >= 2) {
        const poly = L.polygon(pts, {
          color: "#a78bfa",
          fillOpacity: 0.2,
        }).addTo(draw);

        (poly as unknown as { _geoaiTemp: boolean })._geoaiTemp = true;
      }
    } else if (m === "rectangle") {
      if (!rectStartRef.current) {
        rectStartRef.current = latlng;
        toast.info("Select the opposite corner of your study area.");
      } else {
        const rectangle = L.rectangle(
          L.latLngBounds(rectStartRef.current, latlng),
          { color: "#34d399", fillOpacity: 0.15 }
        ).addTo(draw);

        const geo = rectangle.toGeoJSON().geometry;

        if (geo.type === "Polygon") {
          setSelectedGeometry(geo as StudyAreaGeometry);
          setGeometryResult(null);
          toast.success("Rectangle selected. Ready for analysis.");
        }

        rectStartRef.current = null;
        setMode("none");
      }
    }
  }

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
        const geo = layer.toGeoJSON().geometry;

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
