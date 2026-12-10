export type MetaConnectionStatus = "connected" | "needs_credentials" | "not_configured" | "error";

export interface MetaTrackingStatusItem {
  status: MetaConnectionStatus;
  message: string;
  pixelId?: string;
  catalogId?: string;
}

export interface MetaTrackingStatus {
  pixel: MetaTrackingStatusItem;
  conversionsApi: MetaTrackingStatusItem;
  catalog: MetaTrackingStatusItem;
  apiVersion: string;
  currency: string;
}

export interface MetaServerEventInput {
  event_name?: unknown;
  event_id?: unknown;
  event_time?: unknown;
  event_source_url?: unknown;
  custom_data?: unknown;
  user_data?: unknown;
}

export interface MetaRequestContext {
  ip?: string;
  userAgent?: string;
}

export interface MetaOperationResult {
  status: "sent" | "synced" | "skipped" | "error";
  message: string;
  response?: unknown;
}
