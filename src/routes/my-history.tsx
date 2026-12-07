
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  History,
  MapPin,
  RefreshCw,
  LockKeyhole,
  CalendarDays,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { PageHeader } from "@/components/ui/page-header";

import {
  getAccessToken,
  getCurrentUser,
} from "@/lib/auth";

import {
  fetchMyAnalysisHistory,
  type AnalysisRecord,
} from "@/lib/history-api";

export const Route = createFileRoute("/my-history")({
  head: () => ({
    meta: [
      { title: "My Analysis History — GeoAI" },
      {
        name: "description",
        content: "View your personal GeoAI analysis history.",
      },
    ],
  }),
  component: MyHistoryPage,
});

function getLocation(record: AnalysisRecord): string {
  const input = record.input ?? {};

  if (
    typeof input.latitude === "number" &&
    typeof input.longitude === "number"
  ) {
    return `${input.latitude.toFixed(4)}, ${input.longitude.toFixed(4)}`;
  }

  if (input.geometry) {
    return "Selected polygon";
  }

  return "Location unavailable";
}

function getSummary(record: AnalysisRecord): string {
  const result = record.result ?? {};

  if (typeof result.summary === "string") {
    return result.summary;
  }

  if (typeof result.class_name === "string") {
    return `${result.class_name} classification`;
  }

  if (typeof result.ndvi_mean === "number") {
    return `NDVI: ${result.ndvi_mean.toFixed(4)}`;
  }

  return "Analysis completed successfully";
}

function formatType(value: string): string {
  return value
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleString("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});
}

function MyHistoryPage() {
  const [refreshVersion, setRefreshVersion] = useState(0);

  const token = getAccessToken();
  const user = getCurrentUser();

  const historyQuery = useQuery({
    queryKey: ["my-analysis-history", refreshVersion],
    queryFn: () => {
      if (!token) {
        throw new Error("Please log in to view your history.");
      }

      return fetchMyAnalysisHistory(token, 100, 0);
    },
    enabled: Boolean(token),
    retry: false,
  });

  if (!token) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
        <PageHeader
          title="My Analysis History"
          description="Your personal GeoAI analysis records."
        />

        <GlassCard>
          <div className="flex flex-col items-center py-10 text-center">
            <LockKeyhole className="mb-4 h-10 w-10 text-muted-foreground" />

            <h2 className="text-xl font-semibold">
              Login required
            </h2>

            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              Sign in to view your saved analyses. Your history
              is private and only accessible through your account.
            </p>

            <Link to="/auth" className="mt-5">
              <Button>Login or Create Account</Button>
            </Link>
          </div>
        </GlassCard>
      </div>
    );
  }

  const records = historyQuery.data?.records ?? [];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-10">
      <PageHeader
        title="My Analysis History"
        description="Your personal collection of completed GeoAI analyses."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <GlassCard>
          <div className="flex items-center gap-3">
            <History className="h-6 w-6 text-primary" />
            <div>
              <p className="text-xs text-muted-foreground">
                Your completed analyses
              </p>
              <p className="text-2xl font-semibold">
                {historyQuery.data?.total ?? "—"}
              </p>
            </div>
          </div>
        </GlassCard>

        <GlassCard>
          <div className="flex items-center gap-3">
            <LockKeyhole className="h-6 w-6 text-primary" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">
                Signed in as
              </p>
              <p className="truncate text-sm font-semibold">
                {user?.email ?? "Authenticated user"}
              </p>
            </div>
          </div>
        </GlassCard>
      </div>

      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">
          Recent analyses
        </h2>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setRefreshVersion((value) => value + 1)}
          disabled={historyQuery.isFetching}
        >
          <RefreshCw
            className={`mr-2 h-4 w-4 ${
              historyQuery.isFetching ? "animate-spin" : ""
            }`}
          />
          Refresh
        </Button>
      </div>

      {historyQuery.isLoading && (
        <GlassCard>
          <p className="py-8 text-center text-sm text-muted-foreground">
            Loading your analysis history...
          </p>
        </GlassCard>
      )}

      {historyQuery.isError && (
        <GlassCard>
          <div className="py-8 text-center">
            <p className="font-semibold text-destructive">
              Unable to load your history
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {historyQuery.error.message}
            </p>
            <Button
              className="mt-4"
              onClick={() => setRefreshVersion((value) => value + 1)}
            >
              Try again
            </Button>
          </div>
        </GlassCard>
      )}

      {!historyQuery.isLoading &&
        !historyQuery.isError &&
        records.length === 0 && (
          <GlassCard>
            <div className="py-10 text-center">
              <History className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
              <h3 className="font-semibold">
                No analyses found yet
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Log in and run a GeoAI analysis to start building
                your personal history.
              </p>
              <Link to="/predict" className="mt-4 inline-block">
                <Button>Start an Analysis</Button>
              </Link>
            </div>
          </GlassCard>
        )}

      <div className="space-y-4">
        {records.map((record) => (
          <GlassCard key={record._id}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">
                    {formatType(record.analysis_type)}
                  </h3>

                  <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-xs text-emerald-500">
                    Completed
                  </span>
                </div>

                <p className="mt-2 text-sm text-muted-foreground">
                  {getSummary(record)}
                </p>

                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {getLocation(record)}
                  </span>

                  <span className="flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {formatDate(record.created_at)}
                  </span>
                </div>
              </div>
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
