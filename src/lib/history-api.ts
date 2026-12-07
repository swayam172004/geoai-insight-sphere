
import { API_BASE_URL } from "@/lib/api";

export type AnalysisRecord = {
  _id: string;
  analysis_type: string;
  source_endpoint: string;
  status: string;
  input: Record<string, unknown>;
  result: Record<string, unknown>;
  created_at: string;
};

export type AnalysisHistoryResponse = {
  success: boolean;
  total: number;
  count: number;
  limit: number;
  skip: number;
  analysis_type: string | null;
  records: AnalysisRecord[];
};

export type AnalysisStatistics = {
  total_analyses: number;
  analysis_types_count: number;
  coordinate_analyses: number;
  unique_coordinate_locations: number;
  latest_analysis_at: string | null;
  analysis_type_distribution: {
    analysis_type: string;
    count: number;
  }[];
  monthly_activity: {
    month: string;
    count: number;
  }[];
};

export type AnalysisStatisticsResponse = {
  success: boolean;
  statistics: AnalysisStatistics;
};

async function get<T>(
  path: string,
  headers: Record<string, string> = {},
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      ...headers,
    },
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const detail =
      typeof payload?.detail === "string"
        ? payload.detail
        : payload?.detail?.message ||
          payload?.detail?.error ||
          "Unable to retrieve data.";

    throw new Error(detail);
  }

  return payload as T;
}

export async function fetchAnalysisHistory(
  adminKey: string,
  limit = 100,
  skip = 0,
): Promise<AnalysisHistoryResponse> {
  const params = new URLSearchParams({
    limit: String(limit),
    skip: String(skip),
  });

  return get<AnalysisHistoryResponse>(
    `/api/history?${params.toString()}`,
    { "X-Admin-Key": adminKey },
  );
}

export async function fetchMyAnalysisHistory(
  accessToken: string,
  limit = 20,
  skip = 0,
): Promise<AnalysisHistoryResponse> {
  const params = new URLSearchParams({
    limit: String(limit),
    skip: String(skip),
  });

  return get<AnalysisHistoryResponse>(
    `/api/my/history?${params.toString()}`,
    { Authorization: `Bearer ${accessToken}` },
  );
}

export async function fetchAnalysisStatistics(
  adminKey: string,
): Promise<AnalysisStatisticsResponse> {
  return get<AnalysisStatisticsResponse>(
    "/api/statistics",
    { "X-Admin-Key": adminKey },
  );
}

export async function fetchPublicAnalysisStatistics(): Promise<AnalysisStatisticsResponse> {
  return get<AnalysisStatisticsResponse>(
    "/api/public/statistics",
  );
}
