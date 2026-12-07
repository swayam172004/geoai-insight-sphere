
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

export async function fetchAnalysisHistory(
  adminKey: string,
  limit = 100,
  skip = 0,
): Promise<AnalysisHistoryResponse> {
  const params = new URLSearchParams({
    limit: String(limit),
    skip: String(skip),
  });

  const response = await fetch(
    `${API_BASE_URL}/api/history?${params.toString()}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        "X-Admin-Key": adminKey,
      },
    },
  );

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const detail =
      typeof payload?.detail === "string"
        ? payload.detail
        : payload?.detail?.message ||
          payload?.detail?.error ||
          "Unable to retrieve analysis history.";

    throw new Error(detail);
  }

  return payload as AnalysisHistoryResponse;
}
