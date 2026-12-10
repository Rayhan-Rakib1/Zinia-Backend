import { createSign } from "crypto";
import config from "../../config";

type Ga4Status = "connected" | "needs_credentials" | "not_configured" | "error";

interface Ga4ReportRow {
  dimensionValues?: Array<{ value?: string }>;
  metricValues?: Array<{ value?: string }>;
}

interface Ga4RunReportResponse {
  rows?: Ga4ReportRow[];
  totals?: Array<{ metricValues?: Array<{ value?: string }> }>;
}

interface Ga4Credentials {
  clientEmail: string;
  privateKey: string;
}

export interface Ga4TrafficAndConversion {
  status: Ga4Status;
  message: string;
  propertyId?: string;
  measurementId?: string;
  totals: {
    sessions: number;
    activeUsers: number;
    screenPageViews: number;
    engagedSessions: number;
    eventCount: number;
    keyEvents: number;
    engagementRate: number;
    keyEventRate: number;
  };
  daily: Array<{
    label: string;
    sessions: number;
    screenPageViews: number;
    keyEvents: number;
  }>;
  channels: Array<{
    channel: string;
    sessions: number;
    activeUsers: number;
    keyEvents: number;
  }>;
  topEvents: Array<{
    eventName: string;
    eventCount: number;
  }>;
}

const GA4_SCOPE = "https://www.googleapis.com/auth/analytics.readonly";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GA4_DATA_API_BASE_URL = "https://analyticsdata.googleapis.com/v1beta";
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

let cachedAccessToken: { token: string; expiresAt: number } | null = null;

const getDhakaDayStart = (date: Date) => {
  const shifted = new Date(date.getTime() + DHAKA_OFFSET_MS);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - DHAKA_OFFSET_MS);
};

const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
};

const base64url = (value: string | Buffer) =>
  Buffer.from(value)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

const normalizePrivateKey = (value?: string) => value?.replace(/\\n/g, "\n");

const parseCredentialsJson = () => {
  const raw = config.google_analytics.credentials_json;
  if (!raw) return null;

  try {
    const json = raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    return JSON.parse(json) as {
      client_email?: string;
      private_key?: string;
    };
  } catch {
    return null;
  }
};

const getCredentials = (): Ga4Credentials | null => {
  const credentialsJson = parseCredentialsJson();
  const clientEmail = config.google_analytics.client_email || credentialsJson?.client_email;
  const privateKey = normalizePrivateKey(config.google_analytics.private_key || credentialsJson?.private_key);

  if (!clientEmail || !privateKey) return null;

  return {
    clientEmail,
    privateKey,
  };
};

const getEmptyGa4Traffic = (status: Ga4Status, message: string): Ga4TrafficAndConversion => ({
  status,
  message,
  propertyId: config.google_analytics.property_id,
  measurementId: config.google_analytics.measurement_id,
  totals: {
    sessions: 0,
    activeUsers: 0,
    screenPageViews: 0,
    engagedSessions: 0,
    eventCount: 0,
    keyEvents: 0,
    engagementRate: 0,
    keyEventRate: 0,
  },
  daily: [],
  channels: [],
  topEvents: [],
});

const getMetricValue = (row: Ga4ReportRow | undefined, index: number) =>
  Number(row?.metricValues?.[index]?.value || 0);

const formatGaDateLabel = (dateValue: string) => {
  if (!/^\d{8}$/.test(dateValue)) return dateValue;

  const year = Number(dateValue.slice(0, 4));
  const month = Number(dateValue.slice(4, 6));
  const day = Number(dateValue.slice(6, 8));

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, day)));
};

const formatGaDateKey = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(date)
    .replace(/-/g, "");

const createServiceAccountAssertion = (credentials: Ga4Credentials) => {
  const now = Math.floor(Date.now() / 1000);
  const header = {
    alg: "RS256",
    typ: "JWT",
  };
  const payload = {
    iss: credentials.clientEmail,
    scope: GA4_SCOPE,
    aud: GOOGLE_TOKEN_URL,
    iat: now,
    exp: now + 3600,
  };
  const signingInput = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(payload))}`;
  const signature = createSign("RSA-SHA256").update(signingInput).sign(credentials.privateKey);

  return `${signingInput}.${base64url(signature)}`;
};

const getAccessToken = async (credentials: Ga4Credentials) => {
  if (cachedAccessToken && cachedAccessToken.expiresAt - 60_000 > Date.now()) {
    return cachedAccessToken.token;
  }

  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: createServiceAccountAssertion(credentials),
    }),
  });
  const result = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };

  if (!response.ok || !result.access_token) {
    throw new Error(result.error_description || result.error || "Google Analytics authentication failed");
  }

  cachedAccessToken = {
    token: result.access_token,
    expiresAt: Date.now() + Number(result.expires_in || 3600) * 1000,
  };

  return cachedAccessToken.token;
};

const runGa4Report = async (accessToken: string, body: Record<string, unknown>) => {
  const propertyId = config.google_analytics.property_id;
  const response = await fetch(`${GA4_DATA_API_BASE_URL}/properties/${propertyId}:runReport`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const result = (await response.json()) as Ga4RunReportResponse & {
    error?: { message?: string };
  };

  if (!response.ok) {
    throw new Error(result.error?.message || "Google Analytics report request failed");
  }

  return result;
};

const buildDateRange = (rangeDays: number) => ({
  startDate: `${Math.max(rangeDays - 1, 0)}daysAgo`,
  endDate: "today",
});

const getDailyRows = (rangeDays: number, report: Ga4RunReportResponse) => {
  const rowsByDate = new Map((report.rows || []).map((row) => [row.dimensionValues?.[0]?.value || "", row]));
  const todayStart = getDhakaDayStart(new Date());
  const rangeStart = addDays(todayStart, -(rangeDays - 1));

  return Array.from({ length: rangeDays }, (_, index) => {
    const date = addDays(rangeStart, index);
    const key = formatGaDateKey(date);
    const row = rowsByDate.get(key);

    return {
      label: formatGaDateLabel(key),
      sessions: getMetricValue(row, 0),
      screenPageViews: getMetricValue(row, 1),
      keyEvents: getMetricValue(row, 2),
    };
  });
};

export const getGa4TrafficAndConversion = async (rangeDays: number): Promise<Ga4TrafficAndConversion> => {
  const propertyId = config.google_analytics.property_id;
  const measurementId = config.google_analytics.measurement_id;

  if (!propertyId || !measurementId) {
    return getEmptyGa4Traffic(
      "not_configured",
      "Add GOOGLE_ANALYTICS_PROPERTY_ID and GOOGLE_ANALYTICS_MEASUREMENT_ID to the server environment."
    );
  }

  const credentials = getCredentials();
  if (!credentials) {
    return getEmptyGa4Traffic(
      "needs_credentials",
      "GA4 is tagged on the storefront, but the server needs Google Analytics Data API service-account credentials to display traffic here."
    );
  }

  try {
    const accessToken = await getAccessToken(credentials);
    const dateRanges = [buildDateRange(rangeDays)];
    const [totalsReport, dailyReport, channelReport, eventReport] = await Promise.all([
      runGa4Report(accessToken, {
        dateRanges,
        metrics: [
          { name: "sessions" },
          { name: "activeUsers" },
          { name: "screenPageViews" },
          { name: "engagedSessions" },
          { name: "eventCount" },
          { name: "keyEvents" },
        ],
      }),
      runGa4Report(accessToken, {
        dateRanges,
        dimensions: [{ name: "date" }],
        metrics: [{ name: "sessions" }, { name: "screenPageViews" }, { name: "keyEvents" }],
        orderBys: [{ dimension: { dimensionName: "date" } }],
        keepEmptyRows: true,
      }),
      runGa4Report(accessToken, {
        dateRanges,
        dimensions: [{ name: "sessionDefaultChannelGroup" }],
        metrics: [{ name: "sessions" }, { name: "activeUsers" }, { name: "keyEvents" }],
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
        limit: "6",
      }),
      runGa4Report(accessToken, {
        dateRanges,
        dimensions: [{ name: "eventName" }],
        metrics: [{ name: "eventCount" }],
        orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
        limit: "6",
      }),
    ]);

    const totalRow = totalsReport.totals?.[0] || totalsReport.rows?.[0];
    const sessions = getMetricValue(totalRow, 0);
    const activeUsers = getMetricValue(totalRow, 1);
    const screenPageViews = getMetricValue(totalRow, 2);
    const engagedSessions = getMetricValue(totalRow, 3);
    const eventCount = getMetricValue(totalRow, 4);
    const keyEvents = getMetricValue(totalRow, 5);

    return {
      status: "connected",
      message: "Google Analytics 4 traffic is connected through the Data API.",
      propertyId,
      measurementId,
      totals: {
        sessions,
        activeUsers,
        screenPageViews,
        engagedSessions,
        eventCount,
        keyEvents,
        engagementRate: sessions > 0 ? (engagedSessions / sessions) * 100 : 0,
        keyEventRate: sessions > 0 ? (keyEvents / sessions) * 100 : 0,
      },
      daily: getDailyRows(rangeDays, dailyReport),
      channels: (channelReport.rows || []).map((row) => ({
        channel: row.dimensionValues?.[0]?.value || "Unassigned",
        sessions: getMetricValue(row, 0),
        activeUsers: getMetricValue(row, 1),
        keyEvents: getMetricValue(row, 2),
      })),
      topEvents: (eventReport.rows || []).map((row) => ({
        eventName: row.dimensionValues?.[0]?.value || "unknown",
        eventCount: getMetricValue(row, 0),
      })),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Google Analytics Data API request failed";

    return getEmptyGa4Traffic("error", message);
  }
};
