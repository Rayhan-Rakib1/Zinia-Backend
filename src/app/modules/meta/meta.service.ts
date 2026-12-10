import config from "../../config";
import {
  MetaOperationResult,
  MetaRequestContext,
  MetaServerEventInput,
  MetaTrackingStatus,
} from "./meta.interface";

type CatalogSyncAction = "CREATE" | "UPDATE" | "DELETE";

type MetaCatalogRequest = {
  method: "UPDATE" | "DELETE";
  retailer_id?: string;
  data?: Record<string, unknown>;
};

const META_GRAPH_BASE_URL = "https://graph.facebook.com";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const asString = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : undefined);

const normalizeApiVersion = () => {
  const version = config.meta.graph_api_version || "v25.0";
  return version.startsWith("v") ? version : `v${version}`;
};

const cleanSiteUrl = () => (config.meta.site_url || config.client_url || "https://zinniabd.com").replace(/\/+$/, "");

const getCatalogAccessToken = () => config.meta.catalog_access_token || config.meta.access_token;

const getMetaTrackingStatus = (): MetaTrackingStatus => {
  const pixelId = config.meta.pixel_id;
  const accessToken = config.meta.access_token;
  const catalogAccessToken = getCatalogAccessToken();
  const catalogId = config.meta.catalog_id;

  return {
    pixel: pixelId
      ? {
          status: "connected",
          message: "Meta Pixel ID is configured for browser events.",
          pixelId,
        }
      : {
          status: "not_configured",
          message: "Add META_PIXEL_ID on the API and NEXT_PUBLIC_META_PIXEL_ID on the storefront.",
        },
    conversionsApi:
      pixelId && accessToken
        ? {
            status: "connected",
            message: "Conversions API is ready to receive first-party server events.",
            pixelId,
          }
        : pixelId
          ? {
              status: "needs_credentials",
              message: "Add META_ACCESS_TOKEN to enable server-side Conversions API events.",
              pixelId,
            }
          : {
              status: "not_configured",
              message: "Add a Meta Pixel ID before enabling Conversions API.",
            },
    catalog:
      catalogId && catalogAccessToken
        ? {
            status: "connected",
            message: "Meta catalog sync is ready for product create, update, and delete.",
            catalogId,
          }
        : catalogId
          ? {
              status: "needs_credentials",
              message: "Add META_CATALOG_ACCESS_TOKEN or META_ACCESS_TOKEN so the API can sync products to the catalog.",
              catalogId,
            }
          : {
              status: "not_configured",
              message: "Add META_CATALOG_ID to sync dashboard products to Meta Catalog.",
            },
    apiVersion: normalizeApiVersion(),
    currency: config.meta.currency,
  };
};

const getCookieUserData = (value: unknown) => {
  if (!isRecord(value)) return {};

  return {
    fbp: asString(value.fbp),
    fbc: asString(value.fbc),
  };
};

const getServerUserData = (payload: MetaServerEventInput, context: MetaRequestContext) => {
  const cookieUserData = getCookieUserData(payload.user_data);
  const userData: Record<string, string> = {};

  if (context.ip) {
    userData.client_ip_address = context.ip.split(",")[0].trim();
  }
  if (context.userAgent) {
    userData.client_user_agent = context.userAgent;
  }
  if (cookieUserData.fbp) {
    userData.fbp = cookieUserData.fbp;
  }
  if (cookieUserData.fbc) {
    userData.fbc = cookieUserData.fbc;
  }

  return userData;
};

const postToMetaGraph = async (
  path: string,
  body: Record<string, unknown>,
  accessToken = config.meta.access_token || ""
) => {
  const url = new URL(`${META_GRAPH_BASE_URL}/${normalizeApiVersion()}/${path.replace(/^\/+/, "")}`);
  url.searchParams.set("access_token", accessToken);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(url.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const result = (await response.json()) as {
      error?: { message?: string; type?: string; code?: number };
    } & Record<string, unknown>;

    if (!response.ok || result.error) {
      const errorMessage = result.error?.message || `Meta Graph API request failed with ${response.status}`;
      throw new Error(errorMessage);
    }

    return result;
  } finally {
    clearTimeout(timeout);
  }
};

const sendServerEvent = async (
  payload: MetaServerEventInput,
  context: MetaRequestContext = {}
): Promise<MetaOperationResult> => {
  const status = getMetaTrackingStatus();

  if (status.conversionsApi.status !== "connected") {
    return {
      status: "skipped",
      message: status.conversionsApi.message,
    };
  }

  const eventName = asString(payload.event_name);
  if (!eventName) {
    return {
      status: "error",
      message: "Meta event_name is required.",
    };
  }

  const event = {
    event_name: eventName,
    event_time:
      typeof payload.event_time === "number" && Number.isFinite(payload.event_time)
        ? payload.event_time
        : Math.floor(Date.now() / 1000),
    action_source: "website",
    event_source_url: asString(payload.event_source_url) || cleanSiteUrl(),
    event_id: asString(payload.event_id),
    user_data: getServerUserData(payload, context),
    custom_data: isRecord(payload.custom_data) ? payload.custom_data : {},
  };
  const body: Record<string, unknown> = {
    data: [event],
  };

  if (config.meta.test_event_code) {
    body.test_event_code = config.meta.test_event_code;
  }

  try {
    const result = await postToMetaGraph(`${config.meta.pixel_id}/events`, body);
    return {
      status: "sent",
      message: "Meta Conversions API event sent successfully.",
      response: result,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Meta Conversions API event failed.";
    console.error("[Meta] Conversions API error:", message);
    return {
      status: "error",
      message,
    };
  }
};

const toPlainProduct = (product: any) =>
  product && typeof product.toObject === "function" ? product.toObject({ virtuals: true }) : product;

const getProductId = (product: any) => {
  const plainProduct = toPlainProduct(product);
  return plainProduct?._id?.toString?.() || plainProduct?.id?.toString?.();
};

const getActiveVariants = (product: any) => {
  const variants = Array.isArray(product?.variants) ? product.variants : [];
  return variants.filter((variant: any) => variant?.is_active !== false);
};

const getCatalogPrice = (product: any) => {
  if (product?.type === "VARIABLE") {
    const prices = getActiveVariants(product)
      .map((variant: any) => Number(variant?.price || 0))
      .filter((price: number) => price > 0);

    return prices.length ? Math.min(...prices) : 0;
  }

  return Number(product?.price || 0);
};

const getCatalogStock = (product: any) => {
  if (product?.type === "VARIABLE") {
    return getActiveVariants(product).reduce(
      (total: number, variant: any) => total + Number(variant?.stock_quantity || 0),
      0
    );
  }

  return Number(product?.stock_quantity || 0);
};

const getProductCategoryPath = (product: any) => {
  if (Array.isArray(product?.category_path) && product.category_path.length > 0) {
    return product.category_path;
  }

  return product?.category ? [product.category] : [];
};

const buildProductUrl = (product: any) => {
  const slugs = getProductCategoryPath(product)
    .map((category: any) => asString(category?.slug))
    .filter(Boolean);
  const productSlug = asString(product?.slug);
  const path = ["/shop", ...slugs, productSlug].filter(Boolean).join("/");

  return `${cleanSiteUrl()}${path}`;
};

const buildAbsoluteImageUrl = (imagePath?: string) => {
  if (!imagePath) return undefined;
  if (/^https?:\/\//i.test(imagePath)) return imagePath;

  const normalizedImagePath = imagePath.replace(/^\/+/, "");
  const r2PublicUrl = config.cloudflare_r2.public_url?.replace(/\/+$/, "");

  if (r2PublicUrl) {
    return `${r2PublicUrl}/${normalizedImagePath}`;
  }

  return `${cleanSiteUrl()}/${normalizedImagePath}`;
};

const buildCatalogData = (productInput: any) => {
  const product = toPlainProduct(productInput);
  const productId = getProductId(product);
  const imageUrl = buildAbsoluteImageUrl(product?.meta_image || product?.images?.[0]);
  const categoryPath = getProductCategoryPath(product);
  const categoryName = categoryPath.map((category: any) => asString(category?.name)).filter(Boolean).join(" > ");
  const stock = getCatalogStock(product);
  const price = getCatalogPrice(product);
  const status = asString(product?.status);
  const availability = status === "DISCONTINUED" || stock <= 0 ? "out of stock" : "in stock";

  if (!productId || !asString(product?.name)) {
    return null;
  }

  return {
    id: productId,
    title: asString(product.name),
    description: asString(product.description) || asString(product.meta_description) || asString(product.name),
    availability,
    condition: "new",
    price: `${price.toFixed(2)} ${config.meta.currency}`,
    link: buildProductUrl(product),
    image_link: imageUrl,
    brand: config.meta.catalog_brand,
    category: categoryName || undefined,
  };
};

const syncProductToCatalog = async (
  productInput: any,
  action: CatalogSyncAction
): Promise<MetaOperationResult> => {
  const status = getMetaTrackingStatus();

  if (status.catalog.status !== "connected") {
    return {
      status: "skipped",
      message: status.catalog.message,
    };
  }

  const retailerId = action === "DELETE" ? asString(productInput) : getProductId(productInput);
  if (!retailerId) {
    return {
      status: "error",
      message: "Meta catalog sync requires a product id.",
    };
  }

  const request: MetaCatalogRequest = {
    method: action === "DELETE" ? "DELETE" : "UPDATE",
  };

  if (action !== "DELETE") {
    const data = buildCatalogData(productInput);
    if (!data) {
      return {
        status: "error",
      message: "Meta catalog sync requires product name and id.",
      };
    }
    request.retailer_id = retailerId;
    request.data = data;
  } else {
    request.data = { id: retailerId };
  }

  try {
    const result = await postToMetaGraph(`${config.meta.catalog_id}/items_batch`, {
      allow_upsert: action !== "DELETE",
      item_type: "PRODUCT_ITEM",
      requests: [request],
    }, getCatalogAccessToken());

    return {
      status: "synced",
      message: `Meta catalog ${action.toLowerCase()} sync completed.`,
      response: result,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Meta catalog sync failed.";
    console.error("[Meta] Catalog sync error:", message);
    return {
      status: "error",
      message,
    };
  }
};

export const metaServices = {
  getMetaTrackingStatus,
  sendServerEvent,
  syncProductToCatalog,
};
