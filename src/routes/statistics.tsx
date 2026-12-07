
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";
import {
  Activity,
  BarChart3,
  KeyRound,
  Lock,
  MapPin,
  RefreshCw,
  Layers3,
} from "lucide-react";

import { GlassCard } from "@/components/ui/glass-card";
import { PageHeader } from "@/components/ui/page-header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

import { fetchAnalysisStatistics } from "@/lib/history-api";


export const Route = createFileRoute("/statistics")({
  head: () => ({
    meta: [
      { title: "Statistics — GeoAI" },
      {
        name: "description",
        content: "Live geospatial analysis statistics from MongoDB.",
      },
    ],
  }),
  component: StatsPage,
});


function getAnalysisName(type: string): string {
  return type
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}


function formatMonth(value: string): string {
  const date = new Date(`${value}-01T00:00:00Z`);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-US", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });
}


function formatDate(value: string | null): string {
  if (!value) return "No analyses yet";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Unavailable";

  return date.toLocaleString();
}


function StatsPage() {
  const [keyInput, setKeyInput] = useState("");
  const [adminKey, setAdminKey] = useState("");
  const [requestVersion, setRequestVersion] = useState(0);

  const statisticsQuery = useQuery({
    queryKey: ["geoai-statistics", requestVersion],
    queryFn: () => fetchAnalysisStatistics(adminKey),
    enabled: requestVersion > 0 && Boolean(adminKey),
    retry: false,
  });

  const stats = statisticsQuery.data?.statistics;


  function unlockStatistics(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const key = keyInput.trim();

    if (!key) return;

    setAdminKey(key);
    setKeyInput("");
    setRequestVersion((version) => version + 1);
  }


  function lockStatistics() {
    setAdminKey("");
    setKeyInput("");
    setRequestVersion(0);
  }


  const monthlyData = (stats?.monthly_activity ?? []).map((item) => ({
    ...item,
    month_label: formatMonth(item.month),
  }));

  const distributionData = (
    stats?.analysis_type_distribution ?? []
  ).map((item) => ({
    ...item,
    label: getAnalysisName(item.analysis_type),
  }));


  const tooltipStyle = {
    background: "oklch(0.16 0.03 265)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: 12,
    color: "#ffffff",
  };


  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-10">
      <PageHeader
        eyebrow="Analytics"
        title="GeoAI Statistics"
        description="Live statistics calculated from completed MongoDB analysis records."
      />

      {!adminKey && (
        <GlassCard>
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-primary/10 p-3">
              <Lock className="h-5 w-5 text-primary" />
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">
                Private Statistics Access
              </h2>

              <p className="mt-1 text-sm text-muted-foreground">
                Enter your administrator key to view live
                project statistics.
              </p>

              <form
                onSubmit={unlockStatistics}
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
                  Unlock Statistics
                </Button>
              </form>

              <p className="mt-3 text-xs text-muted-foreground">
                Your key remains in page memory and is not saved
                in browser storage.
              </p>
            </div>
          </div>
        </GlassCard>
      )}


      {adminKey && (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-muted-foreground">
              {stats
                ? "Connected to live MongoDB statistics"
                : "Retrieving statistics"}
            </div>

            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setRequestVersion((version) => version + 1)
                }
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Refresh
              </Button>

              <Button
                size="sm"
                variant="outline"
                onClick={lockStatistics}
              >
                <Lock className="mr-2 h-4 w-4" />
                Lock
              </Button>
            </div>
          </div>


          {statisticsQuery.isLoading && (
            <GlassCard>
              <p className="py-8 text-center text-muted-foreground">
                Loading statistics from MongoDB...
              </p>
            </GlassCard>
          )}


          {statisticsQuery.isError && (
            <GlassCard>
              <div className="py-6 text-center">
                <h2 className="font-semibold text-destructive">
                  Could not load statistics
                </h2>

                <p className="mt-2 text-sm text-muted-foreground">
                  {statisticsQuery.error instanceof Error
                    ? statisticsQuery.error.message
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
                    onClick={lockStatistics}
                  >
                    Change Key
                  </Button>
                </div>
              </div>
            </GlassCard>
          )}


          {stats && statisticsQuery.isSuccess && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <GlassCard>
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">
                      Total Analyses
                    </span>
                    <Activity className="h-5 w-5 text-primary" />
                  </div>

                  <div className="mt-3 text-3xl font-semibold">
                    {stats.total_analyses.toLocaleString()}
                  </div>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Completed analysis records
                  </p>
                </GlassCard>


                <GlassCard>
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">
                      Analysis Types
                    </span>
                    <Layers3 className="h-5 w-5 text-primary" />
                  </div>

                  <div className="mt-3 text-3xl font-semibold">
                    {stats.analysis_types_count.toLocaleString()}
                  </div>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Different analysis categories
                  </p>
                </GlassCard>


                <GlassCard>
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">
                      Coordinate Analyses
                    </span>
                    <MapPin className="h-5 w-5 text-primary" />
                  </div>

                  <div className="mt-3 text-3xl font-semibold">
                    {stats.coordinate_analyses.toLocaleString()}
                  </div>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Analyses with point coordinates
                  </p>
                </GlassCard>


                <GlassCard>
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">
                      Unique Locations
                    </span>
                    <BarChart3 className="h-5 w-5 text-primary" />
                  </div>

                  <div className="mt-3 text-3xl font-semibold">
                    {stats.unique_coordinate_locations.toLocaleString()}
                  </div>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Distinct coordinate pairs
                  </p>
                </GlassCard>
              </div>


              <GlassCard>
                <div className="text-sm font-semibold">
                  Latest Analysis
                </div>

                <p className="mt-2 text-sm text-muted-foreground">
                  {formatDate(stats.latest_analysis_at)}
                </p>
              </GlassCard>


              <div className="mt-6 grid gap-4 lg:grid-cols-2">
                <GlassCard>
                  <div className="mb-4">
                    <h2 className="font-semibold">
                      Monthly Analysis Activity
                    </h2>

                    <p className="mt-1 text-xs text-muted-foreground">
                      Number of completed analyses per month
                    </p>
                  </div>

                  <div className="h-72">
                    {monthlyData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={monthlyData}
                          margin={{
                            top: 10,
                            right: 15,
                            left: 0,
                            bottom: 5,
                          }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="rgba(255,255,255,0.08)"
                          />

                          <XAxis
                            dataKey="month_label"
                            stroke="rgba(255,255,255,0.6)"
                            fontSize={11}
                          />

                          <YAxis
                            allowDecimals={false}
                            stroke="rgba(255,255,255,0.6)"
                            fontSize={11}
                          />

                          <Tooltip contentStyle={tooltipStyle} />

                          <Line
                            type="monotone"
                            dataKey="count"
                            name="Analyses"
                            stroke="oklch(0.78 0.17 210)"
                            strokeWidth={3}
                            dot={{ r: 4 }}
                            activeDot={{ r: 6 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                        No monthly activity available yet.
                      </div>
                    )}
                  </div>
                </GlassCard>


                <GlassCard>
                  <div className="mb-4">
                    <h2 className="font-semibold">
                      Analysis Type Distribution
                    </h2>

                    <p className="mt-1 text-xs text-muted-foreground">
                      Completed records grouped by analysis category
                    </p>
                  </div>

                  <div className="h-72">
                    {distributionData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={distributionData}
                          layout="vertical"
                          margin={{
                            top: 5,
                            right: 15,
                            left: 15,
                            bottom: 5,
                          }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="rgba(255,255,255,0.08)"
                          />

                          <XAxis
                            type="number"
                            allowDecimals={false}
                            stroke="rgba(255,255,255,0.6)"
                            fontSize={11}
                          />

                          <YAxis
                            type="category"
                            dataKey="label"
                            width={145}
                            stroke="rgba(255,255,255,0.6)"
                            fontSize={10}
                          />

                          <Tooltip contentStyle={tooltipStyle} />

                          <Bar
                            dataKey="count"
                            name="Analyses"
                            fill="oklch(0.7 0.2 295)"
                            radius={[0, 6, 6, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                        No analysis categories available.
                      </div>
                    )}
                  </div>
                </GlassCard>
              </div>


              <p className="mt-5 text-xs text-muted-foreground">
                Statistics are calculated from completed records
                in the project-wide MongoDB collection. Model
                accuracy and mapped area are not reported because
                the current records do not provide verified
                measurements for those metrics.
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}
