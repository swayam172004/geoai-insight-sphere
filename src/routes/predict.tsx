
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  Loader2,
  Download,
  CheckCircle2,
  MapPin,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { api, type AreaClassificationResult } from "@/lib/api";
import { AreaPredictionMap } from "@/components/area-prediction-map";

export const Route = createFileRoute("/predict")({
  head: () => ({
    meta: [
      { title: "AI Prediction — GeoAI" },
      {
        name: "description",
        content: "Study-area land-cover analysis using Sentinel-2 and GeoAI.",
      },
    ],
  }),
  component: PredictPage,
});

function PredictPage() {
  const [latitude, setLatitude] = useState("22.7196");
  const [longitude, setLongitude] = useState("75.8577");
  const [area, setArea] = useState<1 | 2 | 5>(1);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AreaClassificationResult | null>(null);

  const analyzeArea = async () => {
    const lat = Number(latitude);
    const lon = Number(longitude);

    if (
      !latitude.trim() ||
      !longitude.trim() ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      toast.error("Please enter valid latitude and longitude.");
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const data = await api.classifyArea(lat, lon, area);
      setResult(data);
      toast.success("Study-area analysis completed.");
    } catch (error) {
      toast.error("Analysis failed", {
        description:
          error instanceof Error ? error.message : "Backend unavailable.",
      });
    } finally {
      setLoading(false);
    }
  };

  const downloadResult = () => {
    if (!result) return;

    const blob = new Blob([JSON.stringify(result, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "geoai-study-area-analysis.json";
    link.click();

    URL.revokeObjectURL(url);
  };

  const classDistribution = result
    ? result.classes
        .map((name) => ({
          name,
          count: result.results.filter((item) => item.class_name === name).length,
        }))
        .filter((item) => item.count > 0)
        .sort((a, b) => b.count - a.count)
    : [];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-10">
      <PageHeader
        eyebrow="Earth Intelligence · AI Analysis"
        title="Study Area Prediction"
        description="Analyze land cover using automatically retrieved Sentinel-2 satellite imagery and our trained CNN model."
      />

      <GlassCard className="space-y-6 p-6">
        <div>
          <h2 className="text-xl font-semibold">Define Your Study Area</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Enter a location and choose an area size. GeoAI will retrieve
            satellite imagery automatically. No image upload is required.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium">Latitude</label>
            <input
              type="number"
              step="any"
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              placeholder="e.g. 22.7196"
              className="w-full rounded-md border border-border bg-background px-3 py-3"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Longitude</label>
            <input
              type="number"
              step="any"
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              placeholder="e.g. 75.8577"
              className="w-full rounded-md border border-border bg-background px-3 py-3"
            />
          </div>
        </div>

        <div className="space-y-3">
          <label className="text-sm font-medium">Study Area Size</label>
          <div className="grid grid-cols-3 gap-3">
            {([1, 2, 5] as const).map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => setArea(size)}
                className={`rounded-lg border p-3 text-center transition ${
                  area === size
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border hover:border-primary/50"
                }`}
              >
                <div className="text-lg font-semibold">{size} km²</div>
                <div className="text-xs text-muted-foreground">
                  {size === 1
                    ? "Small"
                    : size === 2
                      ? "Medium"
                      : "Large"}
                </div>
              </button>
            ))}
          </div>
        </div>

        <Button
          onClick={analyzeArea}
          disabled={loading}
          className="w-full rounded-full bg-[image:var(--gradient-primary)] text-primary-foreground"
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Retrieving imagery and analyzing...
            </>
          ) : (
            <>
              <MapPin className="mr-2 h-4 w-4" />
              Analyze Study Area
            </>
          )}
        </Button>

        <p className="text-xs text-muted-foreground">
          Data source: Sentinel-2 · Bands: B4, B3, B2, B8 · CNN inference
          runs on the GeoAI backend.
        </p>
      </GlassCard>

      {result && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-6 space-y-6"
        >
          <GlassCard className="space-y-5 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                <h2 className="text-xl font-semibold">Analysis Results</h2>
              </div>
              <Button variant="outline" onClick={downloadResult}>
                <Download className="mr-2 h-4 w-4" />
                Download JSON
              </Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg bg-muted/40 p-4">
                <p className="text-xs text-muted-foreground">Study Area</p>
                <p className="mt-2 text-xl font-bold">
                  {result.study_area_km} km²
                </p>
              </div>
              <div className="rounded-lg bg-muted/40 p-4">
                <p className="text-xs text-muted-foreground">Patches Analyzed</p>
                <p className="mt-2 text-xl font-bold">{result.patch_count}</p>
              </div>
              <div className="rounded-lg bg-muted/40 p-4">
                <p className="text-xs text-muted-foreground">Raster Dimensions</p>
                <p className="mt-2 text-xl font-bold">
                  {result.raster_dimensions.width} × {result.raster_dimensions.height}
                </p>
              </div>
            </div>

            <div>
              <h3 className="mb-3 font-semibold">Land Cover Distribution</h3>
              <div className="space-y-4">
                {classDistribution.map((item) => {
                  const percentage =
                    (item.count / result.patch_count) * 100;

                  return (
                    <div key={item.name}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span className="font-medium">{item.name}</span>
                        <span className="text-muted-foreground">
                          {percentage.toFixed(1)}% ({item.count} patches)
                        </span>
                      </div>
                      <Progress value={percentage} className="h-2" />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="text-xs text-muted-foreground">
              Model bands: {result.model_info.bands.join(", ")}
              <br />
              Satellite composite: {result.model_info.composite}
              <br />
              CNN patch size: {result.patch_size_pixels} × {result.patch_size_pixels} pixels
            </div>
          </GlassCard>
          <GlassCard className="space-y-4 p-6">
            <div>
              <h3 className="text-lg font-semibold">Geographic Land-Cover Map</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Explore the CNN predictions at their geographic locations.
              </p>
            </div>
          
            <AreaPredictionMap result={result} />
          </GlassCard>
          <GlassCard className="space-y-4 p-6">
            <h3 className="text-lg font-semibold">Patch-Level Predictions</h3>
            <p className="text-sm text-muted-foreground">
              Each cell represents one CNN patch. It is a regional
              classification, not pixel-level segmentation.
            </p>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {result.results.map((item, index) => (
                <div
                  key={`${item.grid_row}-${item.grid_col}-${index}`}
                  className="rounded-lg border border-border/60 bg-muted/20 p-3"
                >
                  <p className="text-xs text-muted-foreground">
                    Patch {index + 1}
                  </p>
                  <p className="mt-1 font-semibold capitalize">
                    {item.class_name}
                  </p>
                  <p className="mt-1 text-sm">
                    {(item.confidence * 100).toFixed(1)}% confidence
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}
                  </p>
                </div>
              ))}
            </div>
          </GlassCard>

          <Button
            variant="outline"
            onClick={() => setResult(null)}
            className="w-full rounded-full"
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Start New Analysis
          </Button>
        </motion.div>
      )}
    </div>
  );
}
