
import { getSessionToken } from "@/lib/session";

export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string)?.trim().replace(/\/$/, "") ||
  "https://geoai-insight-sphere.onrender.com";

export type AnalysisResult = {
  land_cover: string;
  label_id: number;
  ndvi: number;
  ndwi: number;
  ndbi: number;
  elevation: number;
  slope: number;
  temperature: number;
  humidity: number;
  rainfall: number;
  summary: string;
};

export type ClassificationResult = {
  class_id: number;
  class_name: string;
  confidence: number;
  probabilities: Record<string, number>;
  model_info: {
    bands: string[];
    patch_pixels: number;
    composite: string;
  };
};

export type AreaClassificationResult = {
  success: boolean;
  study_area_km: number;
  center: {
    latitude: number;
    longitude: number;
  };
  patch_size_pixels: number;
  patch_count: number;
  raster_dimensions: {
    width: number;
    height: number;
  };
  classes: string[];
  model_info: {
    bands: string[];
    composite: string;
  };
  results: {
    grid_row: number;
    grid_col: number;
    latitude: number;
    longitude: number;
    class_id: number;
    class_name: string;
    confidence: number;
    probabilities: Record<string, number>;
  }[];
};

export type StudyAreaGeometry = {
  type: "Polygon";
  coordinates: number[][][];
};

export type GeometryClassificationResult = {
  success: boolean;
  study_area_km2: number;
  center: {
    latitude: number;
    longitude: number;
  };
  geometry: StudyAreaGeometry;
  patch_size_pixels: number;
  patch_count: number;
  raster_dimensions: {
    width: number;
    height: number;
  };
  classes: string[];
  model_info: {
    bands: string[];
    composite: string;
  };
  results: AreaClassificationResult["results"];
};

export class ApiError extends Error {
  kind: "timeout" | "network" | "http";
  status?: number;

  constructor(
    message: string,
    kind: "timeout" | "network" | "http",
    status?: number,
  ) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
  }
}

const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

function extractDetail(text: string): string {
  try {
    const payload = JSON.parse(text);
    const detail = payload?.detail ?? payload;

    if (typeof detail === "string") return detail;
    if (typeof detail?.error === "string") return detail.error;
    if (typeof detail?.message === "string") return detail.message;
  } catch {
    // Response was not JSON.
  }

  return text.slice(0, 200);
}

async function request<T>(
  path: string,
  init?: RequestInit,
  options: {
    timeoutMs?: number;
    retries?: number;
  } = {},
): Promise<T> {
  const {
    timeoutMs = 60_000,
    retries = 1,
  } = options;

  const url = `${API_BASE_URL}${path}`;
  let lastError: ApiError | undefined;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      timeoutMs,
    );

    try {
      const headers = new Headers(init?.headers);

      headers.set("Accept", "application/json");

      if (init?.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }

      const token = getSessionToken();

      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }

      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
        headers,
      });

      if (!response.ok) {
        const responseText = await response.text().catch(() => "");

        const error = new ApiError(
          extractDetail(responseText) ||
            `${response.status} ${response.statusText}`,
          "http",
          response.status,
        );

        if (
          [502, 503, 504].includes(response.status) &&
          attempt < retries
        ) {
          lastError = error;
          await sleep(3000);
          continue;
        }

        throw error;
      }

      return (await response.json()) as T;

    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      const aborted =
        error instanceof Error &&
        error.name === "AbortError";

      lastError = new ApiError(
        aborted
          ? "The backend took too long to respond. Please try again."
          : `Cannot reach the backend at ${API_BASE_URL}. Check the server and CORS configuration.`,
        aborted ? "timeout" : "network",
      );

      if (attempt < retries) {
        await sleep(2000);
        continue;
      }

      throw lastError;

    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError ?? new ApiError("Request failed", "network");
}

export const api = {

  // Check backend and Earth Engine availability.
  async health(): Promise<{
    status: string;
    earth_engine: {
      initialized: boolean;
      error: string | null;
    };
  }> {
    return request(
      "/health",
      undefined,
      {
        timeoutMs: 90_000,
        retries: 0,
      },
    );
  },

  // AI point classification.
  async classify(
    latitude: number,
    longitude: number,
  ): Promise<ClassificationResult> {
    return request<ClassificationResult>(
      "/api/classify",
      {
        method: "POST",
        body: JSON.stringify({
          latitude,
          longitude,
        }),
      },
    );
  },

  // Study-area classification.
  async classifyArea(
    latitude: number,
    longitude: number,
    area_km: 1 | 2 | 5,
  ): Promise<AreaClassificationResult> {
    return request<AreaClassificationResult>(
      "/api/classify-area",
      {
        method: "POST",
        body: JSON.stringify({
          latitude,
          longitude,
          area_km,
        }),
      },
      {
        timeoutMs: 120_000,
        retries: 1,
      },
    );
  },

  // Classification of a selected polygon.
  async classifyGeometry(
    geometry: StudyAreaGeometry,
  ): Promise<GeometryClassificationResult> {
    return request<GeometryClassificationResult>(
      "/api/classify-geometry",
      {
        method: "POST",
        body: JSON.stringify({ geometry }),
      },
      {
        timeoutMs: 120_000,
        retries: 1,
      },
    );
  },

  // Composite environmental analysis.
  async analyze(
    latitude: number,
    longitude: number,
  ): Promise<AnalysisResult> {
    return request<AnalysisResult>(
      "/api/analyze",
      {
        method: "POST",
        body: JSON.stringify({
          latitude,
          longitude,
        }),
      },
    );
  },

  // Fetch real Earth Engine map tiles.
  async mapLayer(
    kind:
      | "ndvi"
      | "ndwi"
      | "ndbi"
      | "landcover"
      | "sentinel"
      | "elevation"
      | "slope",
  ): Promise<{
    success: boolean;
    layer: string;
    tile_url: string;
    attribution: string;
  }> {
    return request(
      `/api/map-layers/${kind}`,
      undefined,
      {
        timeoutMs: 120_000,
        retries: 1,
      },
    );
  },

  // Land-surface analysis.
  async landSurface(
    latitude: number,
    longitude: number,
    radius_meters: number = 1000,
  ) {
    return request<{
      status: string;
      data: {
        latitude: number;
        longitude: number;
        radius_meters: number;
        source: string;
        tile: string;
        total_pixels: number;
        land_cover: {
          class_code: number;
          class_name: string;
          pixel_count: number;
          area_km2: number;
          percentage: number;
        }[];
      };
    }>(
      "/api/land-surface/analyze",
      {
        method: "POST",
        body: JSON.stringify({
          latitude,
          longitude,
          radius_meters,
        }),
      },
    );
  },
};
