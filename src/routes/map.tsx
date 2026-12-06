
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
