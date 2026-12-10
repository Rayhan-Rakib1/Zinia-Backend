import { createHash } from "crypto";
import { Types } from "mongoose";
import AppError from "../../errors/AppError";
import config from "../../config";
import { orderServices } from "../order/order.service";
import { ProductModel } from "../product/product.model";
import { ProductVariantModel } from "../productvariant/productvariant.model";
import { LandingPageModel, LandingPageSubmissionModel } from "./landingpage.model";
import { ILandingPageOffer } from "./landingpage.interface";

type LandingPagePayload = {
  title: string;
  slug?: string;
  status?: "DRAFT" | "ACTIVE" | "PAUSED" | "ARCHIVED";
  hero_title?: string;
  hero_subtitle?: string;
  offer_badge?: string;
  description?: string;
  cta_label?: string;
  video_url?: string;
  proof_image_url?: string;
  guarantee_text?: string;
  benefits?: string[] | string;
  warnings?: string[] | string;
  offers?: Array<Partial<ILandingPageOffer> & { product: string; variant?: string }>;
  delivery_charge_type?: "FIXED" | "FREE";
  delivery_charge?: number | string;
  starts_at?: Date | string | null;
  ends_at?: Date | string | null;
  max_orders_per_session?: number | string;
  min_submit_interval_seconds?: number | string;
};

type SubmitLandingPageOrderInput = {
  slug: string;
  data: {
    offer_id?: string;
    variant?: string;
    quantity?: number;
    customer: {
      name: string;
      phone: string;
      email?: string;
    };
    shipping: {
      district: string;
      city?: string;
      area?: string;
      address_line: string;
      customer_notes?: string;
    };
    payment_method: "COD";
    website?: string;
  };
  sessionId: string;
  accessToken?: string;
  ip?: string;
  userAgent?: string;
};

const ADMIN_LANDING_PAGE_POPULATE = [
  {
    path: "offers.product",
    select: "_id name slug images meta_image type status price compare_at_price stock_quantity",
    populate: {
      path: "variants",
      select: "_id product sku variant price compare_at_price stock_quantity is_active",
    },
  },
  {
    path: "offers.variant",
    select: "_id product sku variant price compare_at_price stock_quantity is_active",
  },
];

const PUBLIC_LANDING_PAGE_POPULATE = [
  {
    path: "offers.product",
    select: "_id name slug description images meta_image type status price compare_at_price stock_quantity",
    populate: {
      path: "variants",
      select: "_id product sku variant price compare_at_price stock_quantity is_active",
    },
  },
  {
    path: "offers.variant",
    select: "_id product sku variant price compare_at_price stock_quantity is_active",
  },
];

const PHONE_LIMIT_WINDOW_MS = 30 * 60 * 1000;
const IP_LIMIT_WINDOW_MS = 30 * 60 * 1000;
const PHONE_LIMIT = 3;
const IP_LIMIT = 10;

const toArray = (value: unknown) => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split("\n")
      .flatMap((line) => line.split(","))
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
};

const toOptionalDate = (value: unknown) => {
  if (value === undefined || value === null || value === "" || value === "null") return null;
  const date = value instanceof Date ? value : new Date(value as string);
  return Number.isNaN(date.getTime()) ? null : date;
};

const toNumber = (value: unknown, fallback: number) => {
  if (value === undefined || value === null || value === "") return fallback;
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
};

const toOptionalNumber = (value: unknown) => {
  if (value === undefined || value === null || value === "") return null;
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? Math.max(0, Math.round(numberValue)) : null;
};

const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "")
    .slice(0, 80);

const normalizePhone = (phone: string) => phone.replace(/\D/g, "");

const hashValue = (value?: string) => {
  if (!value) return null;
  return createHash("sha256")
    .update(`${config.jwt_access_secret || "zinnia"}:${value}`)
    .digest("hex");
};

const getDeliveryCharge = (payload: LandingPagePayload) => {
  if (payload.delivery_charge_type === "FREE") return 0;
  return Math.max(0, Math.round(toNumber(payload.delivery_charge, 130)));
};

const normalizeOffers = async (offers: LandingPagePayload["offers"]) => {
  if (!offers?.length) {
    throw new AppError(400, "At least one offer is required");
  }

  let hasDefault = offers.some((offer) => Boolean(offer.is_default));

  const normalizedOffers = await Promise.all(
    offers.map(async (offer, index) => {
      if (!Types.ObjectId.isValid(offer.product)) {
        throw new AppError(400, "Invalid product");
      }

      const product = await ProductModel.findById(offer.product).select("_id type name");
      if (!product) {
        throw new AppError(404, "Product not found");
      }

      let variantId: Types.ObjectId | null = null;
      if (offer.variant) {
        if (!Types.ObjectId.isValid(offer.variant)) {
          throw new AppError(400, "Invalid variant");
        }

        const variant = await ProductVariantModel.findOne({
          _id: offer.variant,
          product: product._id,
        }).select("_id");

        if (!variant) {
          throw new AppError(400, "Selected variant is invalid");
        }

        variantId = variant._id;
      }

      return {
        product: product._id,
        variant: variantId,
        title: offer.title?.trim() || null,
        subtitle: offer.subtitle?.trim() || null,
        badge: offer.badge?.trim() || null,
        quantity: Math.max(1, Math.round(toNumber(offer.quantity, 1))),
        unit_price: toOptionalNumber(offer.unit_price),
        compare_at_price: toOptionalNumber(offer.compare_at_price),
        is_default: hasDefault ? Boolean(offer.is_default) : index === 0,
        sort_order: Math.round(toNumber(offer.sort_order, index)),
      };
    })
  );

  if (!hasDefault) {
    normalizedOffers[0].is_default = true;
    hasDefault = true;
  }

  const firstDefaultIndex = normalizedOffers.findIndex((offer) => offer.is_default);
  return normalizedOffers.map((offer, index) => ({
    ...offer,
    is_default: index === firstDefaultIndex,
  }));
};

const normalizeLandingPagePayload = async (payload: LandingPagePayload, fallback?: any) => {
  const title = payload.title?.trim() || fallback?.title;
  if (!title) {
    throw new AppError(400, "Title is required");
  }

  const startsAt = payload.starts_at === undefined ? fallback?.starts_at ?? null : toOptionalDate(payload.starts_at);
  const endsAt = payload.ends_at === undefined ? fallback?.ends_at ?? null : toOptionalDate(payload.ends_at);
  if (startsAt && endsAt && endsAt <= startsAt) {
    throw new AppError(400, "End date must be after start date");
  }

  const deliveryChargeType = payload.delivery_charge_type || fallback?.delivery_charge_type || "FIXED";
  const deliveryCharge = deliveryChargeType === "FREE" ? 0 : getDeliveryCharge({
    ...payload,
    delivery_charge: payload.delivery_charge ?? fallback?.delivery_charge ?? 130,
    delivery_charge_type: deliveryChargeType,
  });

  const normalized: Record<string, unknown> = {
    title,
    slug: slugify(payload.slug || title),
    status: payload.status || fallback?.status || "DRAFT",
    hero_title: payload.hero_title?.trim() || fallback?.hero_title || title,
    hero_subtitle: payload.hero_subtitle?.trim() || null,
    offer_badge: payload.offer_badge?.trim() || null,
    description: payload.description?.trim() || null,
    cta_label: payload.cta_label?.trim() || "Order Now",
    video_url: payload.video_url?.trim() || null,
    proof_image_url: payload.proof_image_url?.trim() || null,
    guarantee_text: payload.guarantee_text?.trim() || null,
    benefits: payload.benefits === undefined ? fallback?.benefits || [] : toArray(payload.benefits),
    warnings: payload.warnings === undefined ? fallback?.warnings || [] : toArray(payload.warnings),
    delivery_charge_type: deliveryChargeType,
    delivery_charge: deliveryCharge,
    starts_at: startsAt,
    ends_at: endsAt,
    max_orders_per_session: Math.max(1, Math.round(toNumber(payload.max_orders_per_session, fallback?.max_orders_per_session || 3))),
    min_submit_interval_seconds: Math.max(
      30,
      Math.round(toNumber(payload.min_submit_interval_seconds, fallback?.min_submit_interval_seconds || 90))
    ),
  };

  if (payload.offers) {
    normalized.offers = await normalizeOffers(payload.offers);
  }

  return normalized;
};

const assertSlugIsUnique = async (slug: string, ignoredId?: string) => {
  const existing = await LandingPageModel.findOne({
    slug,
    ...(ignoredId ? { _id: { $ne: ignoredId } } : {}),
  }).select("_id");

  if (existing) {
    throw new AppError(409, "Landing page slug already exists");
  }
};

const isCurrentlyAvailable = (landingPage: any) => {
  const now = new Date();
  return (
    landingPage.status === "ACTIVE" &&
    (!landingPage.starts_at || landingPage.starts_at <= now) &&
    (!landingPage.ends_at || landingPage.ends_at >= now)
  );
};

const getLandingPageOrFail = async (slug: string) => {
  const landingPage = await LandingPageModel.findOne({ slug: slugify(slug) }).populate(PUBLIC_LANDING_PAGE_POPULATE);

  if (!landingPage || !isCurrentlyAvailable(landingPage)) {
    throw new AppError(404, "Landing page is not available");
  }

  return landingPage;
};

const getSelectedOffer = (landingPage: any, offerId?: string) => {
  const offers = [...(landingPage.offers || [])].sort((a: any, b: any) => a.sort_order - b.sort_order);
  if (!offers.length) {
    throw new AppError(400, "No offer is available");
  }

  const selectedOffer = offerId
    ? offers.find((offer: any) => offer._id?.toString() === offerId)
    : offers.find((offer: any) => offer.is_default) || offers[0];

  if (!selectedOffer) {
    throw new AppError(400, "Selected offer is not available");
  }

  return selectedOffer;
};

const getOrderVariantForOffer = async (offer: any, requestedQuantity: number, requestedVariant?: string) => {
  const product = offer.product;
  if (!product || product.status !== "ACTIVE") {
    throw new AppError(400, "This offer is not available right now");
  }

  if (product.type === "VARIABLE") {
    if (offer.variant) {
      if (!offer.variant.is_active) {
        throw new AppError(400, "Selected offer is not available right now");
      }

      if (offer.variant.stock_quantity < requestedQuantity) {
        throw new AppError(400, "Selected offer is out of stock");
      }

      return offer.variant;
    }

    if (!requestedVariant || !Types.ObjectId.isValid(requestedVariant)) {
      throw new AppError(400, "Please select a variant");
    }

    const variant = await ProductVariantModel.findOne({
      _id: requestedVariant,
      product: product._id,
      is_active: true,
    }).select("_id product sku variant price compare_at_price stock_quantity is_active");

    if (!variant) {
      throw new AppError(400, "Selected variant is invalid");
    }

    if (variant.stock_quantity < requestedQuantity) {
      throw new AppError(400, "Selected offer is out of stock");
    }

    return variant;
  } else if (product.stock_quantity < requestedQuantity) {
    throw new AppError(400, "Selected offer is out of stock");
  }

  if (requestedVariant) {
    throw new AppError(400, "Selected variant is invalid");
  }

  return null;
};

const assertSubmissionAllowed = async ({
  landingPage,
  sessionId,
  phoneHash,
  ipHash,
}: {
  landingPage: any;
  sessionId: string;
  phoneHash: string;
  ipHash?: string | null;
}) => {
  const now = Date.now();
  const recentSessionThreshold = new Date(now - landingPage.min_submit_interval_seconds * 1000);
  const sessionCount = await LandingPageSubmissionModel.countDocuments({
    landing_page: landingPage._id,
    session_id: sessionId,
    created_at: { $gte: recentSessionThreshold },
  });

  if (sessionCount > 0) {
    throw new AppError(429, "Please wait a little before placing another order");
  }

  const sessionTotal = await LandingPageSubmissionModel.countDocuments({
    landing_page: landingPage._id,
    session_id: sessionId,
  });

  if (sessionTotal >= landingPage.max_orders_per_session) {
    throw new AppError(429, "Order limit reached for this offer");
  }

  const phoneCount = await LandingPageSubmissionModel.countDocuments({
    landing_page: landingPage._id,
    phone_hash: phoneHash,
    created_at: { $gte: new Date(now - PHONE_LIMIT_WINDOW_MS) },
  });

  if (phoneCount >= PHONE_LIMIT) {
    throw new AppError(429, "Too many orders from this phone number. Please try again later");
  }

  if (!ipHash) return;

  const ipCount = await LandingPageSubmissionModel.countDocuments({
    landing_page: landingPage._id,
    ip_hash: ipHash,
    created_at: { $gte: new Date(now - IP_LIMIT_WINDOW_MS) },
  });

  if (ipCount >= IP_LIMIT) {
    throw new AppError(429, "Too many orders from this connection. Please try again later");
  }
};

const createLandingPage = async (payload: LandingPagePayload, adminId?: string) => {
  const normalizedPayload = await normalizeLandingPagePayload(payload);
  await assertSlugIsUnique(normalizedPayload.slug as string);

  const landingPage = await LandingPageModel.create({
    ...normalizedPayload,
    created_by: adminId && Types.ObjectId.isValid(adminId) ? new Types.ObjectId(adminId) : null,
  });

  return LandingPageModel.findById(landingPage._id).populate(ADMIN_LANDING_PAGE_POPULATE);
};

const updateLandingPage = async (id: string, payload: LandingPagePayload) => {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid landing page");
  }

  const landingPage = await LandingPageModel.findById(id);
  if (!landingPage) {
    throw new AppError(404, "Landing page not found");
  }

  const normalizedPayload = await normalizeLandingPagePayload(payload, landingPage);
  await assertSlugIsUnique(normalizedPayload.slug as string, id);

  Object.assign(landingPage, normalizedPayload);
  await landingPage.save();

  return LandingPageModel.findById(landingPage._id).populate(ADMIN_LANDING_PAGE_POPULATE);
};

const deleteLandingPage = async (id: string) => {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid landing page");
  }

  const deleted = await LandingPageModel.findByIdAndDelete(id);
  if (!deleted) {
    throw new AppError(404, "Landing page not found");
  }

  return { deleted: true };
};

const getAllLandingPages = async (query: any) => {
  const { page = "1", limit = "10", status, searchTerm } = query;
  const pageNumber = Math.max(Number(page) || 1, 1);
  const limitNumber = Math.max(Number(limit) || 10, 1);
  const filter: Record<string, unknown> = {};

  if (typeof status === "string" && status && status !== "ALL") {
    filter.status = status;
  }

  if (typeof searchTerm === "string" && searchTerm.trim()) {
    const search = searchTerm.trim();
    filter.$or = [
      { title: { $regex: search, $options: "i" } },
      { slug: { $regex: search, $options: "i" } },
      { hero_title: { $regex: search, $options: "i" } },
    ];
  }

  const total = await LandingPageModel.countDocuments(filter);
  const totalPage = Math.max(Math.ceil(total / limitNumber), 1);
  const data = await LandingPageModel.find(filter)
    .populate(ADMIN_LANDING_PAGE_POPULATE)
    .sort({ created_at: -1 })
    .skip((pageNumber - 1) * limitNumber)
    .limit(limitNumber);

  return {
    data,
    meta: {
      page: pageNumber,
      limit: limitNumber,
      total,
      totalPage,
    },
  };
};

const getLandingPageById = async (id: string) => {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid landing page");
  }

  const landingPage = await LandingPageModel.findById(id).populate(ADMIN_LANDING_PAGE_POPULATE);
  if (!landingPage) {
    throw new AppError(404, "Landing page not found");
  }

  return landingPage;
};

const getPublicLandingPageBySlug = async (slug: string) => getLandingPageOrFail(slug);

const submitLandingPageOrder = async ({
  slug,
  data,
  sessionId,
  accessToken,
  ip,
  userAgent,
}: SubmitLandingPageOrderInput) => {
  if (data.website?.trim()) {
    throw new AppError(400, "Order could not be submitted");
  }

  const landingPage = await getLandingPageOrFail(slug);
  const selectedOffer = getSelectedOffer(landingPage, data.offer_id);
  const quantity = Math.max(1, Math.round(Number(data.quantity) || 1));
  const selectedVariant = await getOrderVariantForOffer(selectedOffer, quantity, data.variant);

  const phoneHash = hashValue(normalizePhone(data.customer.phone));
  if (!phoneHash) {
    throw new AppError(400, "Phone is required");
  }

  const ipHash = hashValue(ip);
  await assertSubmissionAllowed({ landingPage, sessionId, phoneHash, ipHash });

  const order = await orderServices.createOrder({
    data: {
      source: "DIRECT",
      customer: data.customer,
      items: [
        {
          product: selectedOffer.product._id.toString(),
          variant: selectedVariant?._id?.toString(),
          quantity,
          unit_price: selectedOffer.unit_price ?? undefined,
          compare_at_price: selectedOffer.compare_at_price ?? undefined,
        },
      ],
      shipping: {
        label: "Campaign order",
        district: data.shipping.district,
        city: data.shipping.city,
        area: data.shipping.area,
        address_line: data.shipping.address_line,
        customer_notes: data.shipping.customer_notes,
      },
      payment_method: "COD",
      notes: `Landing page: ${landingPage.title} (${landingPage.slug})`,
    },
    sessionId,
    accessToken,
    shippingCostOverride: landingPage.delivery_charge,
    orderSource: "LANDING_PAGE",
    landingPageId: landingPage._id.toString(),
    initialStatusNote: `Order placed from landing page: ${landingPage.title}`,
  });

  await LandingPageSubmissionModel.create({
    landing_page: landingPage._id,
    offer_id: selectedOffer._id,
    order: order._id,
    session_id: sessionId,
    phone_hash: phoneHash,
    ip_hash: ipHash,
    user_agent: userAgent?.slice(0, 500) || null,
  });

  return orderServices.getOrderById(order._id.toString());
};

export const landingPageServices = {
  createLandingPage,
  updateLandingPage,
  deleteLandingPage,
  getAllLandingPages,
  getLandingPageById,
  getPublicLandingPageBySlug,
  submitLandingPageOrder,
};
