
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  Download,
  KeyRound,
  Lock,
  MapPin,
  RefreshCw,
  Search,
} from "lucide-react";

import { GlassCard } from "@/components/ui/glass-card";
import { PageHeader } from "@/components/ui/page-header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

import {
  fetchAnalysisHistory,
  type AnalysisRecord,
} from "@/lib/history-api";


export const Route = createFileRoute("/history")({
  head: () => ({
    meta: [
      { title: "Analysis History — GeoAI" },
      {
        name: "description",
        content: "Browse completed GeoAI analysis records.",
      },
    ],
  }),
  component: HistoryPage,
});


function asObject(value: unknown): Record<string, unknown> {
  if (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    return value as Record<string, unknown>;
  }

  return {};
}


function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}


function formatNumber(value: unknown, digits = 4): string {
  return typeof value === "number"
    ? value.toFixed(digits)
    : "—";
}


function getAnalysisName(type: string): string {
  return type
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}


function getRecordLocation(record: AnalysisRecord): string {
  const input = asObject(record.input);
  const result = asObject(record.result);
  const data = asObject(result.data);

  const center =
    Object.keys(asObject(result.center)).length > 0
      ? asObject(result.center)
      : asObject(data.center);

  const latitude =
    typeof input.latitude === "number"
      ? input.latitude
      : center.latitude;

  const longitude =
    typeof input.longitude === "number"
      ? input.longitude
      : center.longitude;

  if (
    typeof latitude === "number" &&
    typeof longitude === "number"
  ) {
    return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
  }

  return record.input?.geometry
    ? "Selected polygon"
    : "Location unavailable";
}


function getRecordSummary(record: AnalysisRecord): string {
  const result = asObject(record.result);
  const data = asObject(result.data);

  switch (record.analysis_type) {
    case "composite_analysis":
      return asText(result.summary) || "Composite analysis completed";

    case "ai_classification":
      return (
        `${asText(result.class_name)} · ` +
        `${formatNumber(
          typeof result.confidence === "number"
            ? result.confidence * 100
            : undefined,
          2
        )}% confidence`
      );

    case "study_area_classification":
    case "geometry_classification": {
      const rows = Array.isArray(result.results)
        ? result.results.map(asObject)
        : [];

      const classes = [
        ...new Set(
          rows
            .map((row) => asText(row.class_name))
            .filter(Boolean),
        ),
      ];

      return (
        `${classes.join(", ") || "Area classification completed"} · ` +
        `${rows.length} patches`
      );
    }

    case "ndvi_analysis":
      return (
        `NDVI ${formatNumber(result.ndvi_mean)} · ` +
        `${asText(result.health_category)}`
      );

    case "ndwi_analysis":
      return (
        `NDWI ${formatNumber(result.ndwi_mean)} · ` +
        `${asText(result.water_category)}`
      );

    case "ndbi_analysis":
      return (
        `NDBI ${formatNumber(result.ndbi_mean)} · ` +
        `${asText(result.urban_category)}`
      );

    case "elevation_analysis":
      return (
        `${formatNumber(result.elevation, 1)} m · ` +
        `${asText(result.terrain_type)}`
      );

    case "slope_analysis":
      return (
        `${formatNumber(result.slope_degree, 2)}° · ` +
        `${asText(result.slope_category)}`
      );

    case "weather_analysis":
      return (
        `${formatNumber(result.temperature, 1)}°C · ` +
        `Humidity ${formatNumber(result.humidity, 1)}% · ` +
        `Rainfall ${formatNumber(result.rainfall, 1)} mm`
      );

    case "landcover_analysis":
      return (
        `${asText(result.label_name) || "Land cover"} · ` +
        `Class ${String(result.label_id ?? "—")}`
      );

    case "land_surface_analysis":
    case "land_surface_geometry_analysis": {
      const classes = Array.isArray(data.land_cover)
        ? data.land_cover.map(asObject)
        : [];

      const firstClass = classes[0];

      if (firstClass) {
        return (
          `${asText(firstClass.class_name)} · ` +
          `${formatNumber(firstClass.percentage, 2)}% of area`
        );
      }

      return "Land-surface analysis completed";
    }

    default:
      return asText(result.summary) || "Analysis completed successfully";
  }
}


function downloadHistory(records: AnalysisRecord[]) {
  const blob = new Blob(
    [JSON.stringify(records, null, 2)],
    { type: "application/json" },
  );

  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "geoai-analysis-history.json";
  link.click();

  window.URL.revokeObjectURL(url);
}


function HistoryPage() {
  const [keyInput, setKeyInput] = useState("");
  const [adminKey, setAdminKey] = useState("");
  const [requestVersion, setRequestVersion] = useState(0);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const historyQuery = useQuery({
    queryKey: ["geoai-history", requestVersion],
    queryFn: () => fetchAnalysisHistory(adminKey, 100, 0),
    enabled: requestVersion > 0 && Boolean(adminKey),
    retry: false,
  });

  const records = historyQuery.data?.records ?? [];

  const analysisTypes = useMemo(
    () => [...new Set(records.map((record) => record.analysis_type))].sort(),
    [records],
  );

  const filteredRecords = useMemo(() => {
    const query = search.toLowerCase().trim();

    return records.filter((record) => {
      const matchesType =
        filter === "all" || record.analysis_type === filter;

      const searchableText = [
        record.analysis_type,
        record.source_endpoint,
        getRecordLocation(record),
        getRecordSummary(record),
      ]
        .join(" ")
        .toLowerCase();

      return matchesType && searchableText.includes(query);
    });
  }, [records, search, filter]);


  function unlockHistory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const key = keyInput.trim();

    if (!key) return;

    setAdminKey(key);
    setKeyInput("");
    setRequestVersion((version) => version + 1);
  }


  function lockHistory() {
    setAdminKey("");
    setKeyInput("");
    setSearch("");
    setFilter("all");
    setRequestVersion(0);
  }


  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-10">
      <PageHeader
        eyebrow="Archive"
        title="Analysis History"
        description="A record of completed geospatial analyses stored in MongoDB."
      />

      {!adminKey && (
        <GlassCard>
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-primary/10 p-3">
              <Lock className="h-5 w-5 text-primary" />
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">Private History Access</h2>

              <p className="mt-1 text-sm text-muted-foreground">
                Enter your administrator key to view the stored
                analysis records.
              </p>

              <form
                onSubmit={unlockHistory}
                className="mt-5 flex flex-col gap-3 sm:flex-row"
              >
                <Input
                  type="password"
                  autoComplete="off"
                  value={keyInput}
                  onChange={(event) =>
                    setKeyInput(event.target.value)
                  }
                  placeholder="Enter administrator key"
                  className="h-11 rounded-full"
                  required
                />

                <Button
                  type="submit"
                  className="h-11 rounded-full"
                  disabled={!keyInput.trim()}
                >
                  <KeyRound className="mr-2 h-4 w-4" />
                  Unlock History
                </Button>
              </form>

              <p className="mt-3 text-xs text-muted-foreground">
                The key stays in page memory and is not saved to
                browser storage. You will need to enter it again
                after refreshing the page.
              </p>
            </div>
          </div>
        </GlassCard>
      )}

      {adminKey && (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-muted-foreground">
              {historyQuery.data
                ? `${historyQuery.data.total} completed records in MongoDB`
                : "Connecting to MongoDB history"}
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setRequestVersion((version) => version + 1)
                }
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Refresh
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={lockHistory}
              >
                <Lock className="mr-2 h-4 w-4" />
                Lock
              </Button>
            </div>
          </div>

          {historyQuery.isLoading && (
            <GlassCard>
              <p className="py-8 text-center text-muted-foreground">
                Loading analysis records from MongoDB...
              </p>
            </GlassCard>
          )}

          {historyQuery.isError && (
            <GlassCard>
              <div className="py-5 text-center">
                <h2 className="font-semibold text-destructive">
                  Could not load history
                </h2>

                <p className="mt-2 text-sm text-muted-foreground">
                  {historyQuery.error instanceof Error
                    ? historyQuery.error.message
                    : "Check your administrator key and backend connection."}
                </p>

                <div className="mt-4 flex justify-center gap-2">
                  <Button
                    size="sm"
                    onClick={() =>
                      setRequestVersion((version) => version + 1)
                    }
                  >
                    Try Again
                  </Button>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={lockHistory}
                  >
                    Change Key
                  </Button>
                </div>
              </div>
            </GlassCard>
          )}

          {historyQuery.isSuccess && (
            <>
              <GlassCard>
                <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
                  <div className="relative">
                    <Input
                      value={search}
                      onChange={(event) =>
                        setSearch(event.target.value)
                      }
                      placeholder="Search analysis, location or result..."
                      className="h-10 rounded-full pl-10"
                    />

                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  </div>

                  <select
                    value={filter}
                    onChange={(event) =>
                      setFilter(event.target.value)
                    }
                    className="h-10 rounded-full border border-input bg-background px-4 text-sm"
                  >
                    <option value="all">All analysis types</option>

                    {analysisTypes.map((type) => (
                      <option key={type} value={type}>
                        {getAnalysisName(type)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-sm text-muted-foreground">
                    Showing {filteredRecords.length} of{" "}
                    {historyQuery.data.total} records
                    {historyQuery.data.total > records.length
                      ? ` · First ${records.length} loaded`
                      : ""}
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    disabled={filteredRecords.length === 0}
                    onClick={() => downloadHistory(filteredRecords)}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Export JSON
                  </Button>
                </div>
              </GlassCard>

              <div className="mt-5 space-y-3">
                {filteredRecords.map((record) => (
                  <GlassCard key={record._id}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold">
                            {getAnalysisName(record.analysis_type)}
                          </h3>

                          <span className="rounded-full bg-primary/10 px-2 py-1 text-xs text-primary">
                            Completed
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" />
                            {getRecordLocation(record)}
                          </span>

                          <span>
                            {new Date(record.created_at).toLocaleString()}
                          </span>
                        </div>

                        <p className="mt-3 text-sm">
                          {getRecordSummary(record)}
                        </p>

                        <details className="mt-3">
                          <summary className="cursor-pointer text-xs font-medium text-primary">
                            View complete analysis data
                          </summary>

                          <pre className="mt-3 max-h-96 overflow-auto rounded-xl bg-background/60 p-3 text-xs leading-relaxed">
                            {JSON.stringify(record.result, null, 2)}
                          </pre>
                        </details>

                        <p className="mt-3 break-all text-xs text-muted-foreground">
                          Record ID: {record._id}
                        </p>
                      </div>
                    </div>
                  </GlassCard>
                ))}

                {filteredRecords.length === 0 && (
                  <GlassCard>
                    <p className="py-8 text-center text-muted-foreground">
                      No matching analysis records found.
                    </p>
                  </GlassCard>
                )}
              </div>

              <p className="mt-4 text-xs text-muted-foreground">
                This is a private administrator view of the
                project-wide history collection. Individual user
                histories will require user authentication.
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}
