import { BannerModel } from "./banner.model";
import { BANNER_POSITIONS, BannerPosition, IBanner } from "./banner.interface";
import AppError from "../../errors/AppError";
import { deleteImageFromR2 } from "../../utils/r2Storage";

type BannerPayload = Partial<IBanner> & {
  remove_image_desktop?: boolean;
};

type BannerRecord = IBanner & { toObject?: () => Record<string, unknown> };

const toBoolean = (value: unknown) => {
  if (value === "true") return true;
  if (value === "false") return false;
  return value as boolean | undefined;
};

const toNumber = (value: unknown) => {
  if (value === "" || value === undefined || value === null) return undefined;
  return Number(value);
};

const toDate = (value: unknown) => {
  if (value === "" || value === "null" || value === undefined || value === null) return undefined;
  return value instanceof Date ? value : new Date(value as string);
};

const normalizePosition = (position?: unknown): BannerPosition | undefined => {
  if (position === "story_book") return "lookbook_image";
  if (position === "promotion_banner") return "promotional_banner";
  return position as BannerPosition | undefined;
};

const getPositionQueryValue = (position: unknown) => {
  const normalizedPosition = normalizePosition(position);

  if (!normalizedPosition || !BANNER_POSITIONS.includes(normalizedPosition)) {
    throw new AppError(400, "Invalid banner position");
  }

  if (normalizedPosition === "lookbook_image") {
    return { $in: ["lookbook_image", "story_book"] };
  }

  if (normalizedPosition === "promotional_banner") {
    return { $in: ["promotional_banner", "promotion_banner"] };
  }

  return normalizedPosition;
};

const serializeBanner = (banner: BannerRecord) => {
  const plainBanner = typeof banner.toObject === "function" ? banner.toObject() : banner;
  return {
    ...plainBanner,
    position: normalizePosition(plainBanner.position),
  };
};

const groupBannersByPosition = (banners: BannerRecord[]) => {
  const groupedBanners = new Map<BannerPosition, ReturnType<typeof serializeBanner>[]>();

  banners.forEach((banner) => {
    const serializedBanner = serializeBanner(banner);
    const position = serializedBanner.position;
    if (!position) return;

    groupedBanners.set(position, [...(groupedBanners.get(position) || []), serializedBanner]);
  });

  return Array.from(groupedBanners.entries()).map(([position, positionBanners]) => ({
    position,
    banners: positionBanners,
  }));
};

const cleanupImage = async (imagePath?: string | null) => {
  try {
    await deleteImageFromR2(imagePath);
  } catch {
    // Image cleanup should not block the banner write/delete that already succeeded.
  }
};

const ensureValidDateRange = (startDate?: Date | null, endDate?: Date | null) => {
  if (startDate && endDate && endDate <= startDate) {
    throw new AppError(400, "End date must be after start date");
  }
};

/** Create a new Banner */
const createBanner = async (data: BannerPayload) => {
  if (!data.image) {
    throw new AppError(400, "Banner image is required");
  }

  const startDate = toDate(data.start_date);
  const effectiveStartDate = startDate || new Date();
  const endDate = toDate(data.end_date) || null;
  ensureValidDateRange(effectiveStartDate, endDate);

  const banner = await BannerModel.create({
    ...data,
    position: normalizePosition(data.position),
    display_order: toNumber(data.display_order) ?? 0,
    is_active: toBoolean(data.is_active) ?? true,
    ...(startDate ? { start_date: startDate } : {}),
    end_date: endDate,
  });

  if (!startDate) {
    banner.start_date = banner.created_at;
    await banner.save();
  }

  return serializeBanner(banner);
};

/** Get a Banner by ID */
const getBannerById = async (id: string) => {
  const banner = await BannerModel.findById(id);
  if (!banner) {
    throw new AppError(404, "Banner not found");
  }
  return serializeBanner(banner);
};

/** Get all Banners */
const getAllBanner = async (query: any) => {
  const now = new Date();
  const buildQuery: Record<string, unknown> = {
    is_active: true,
    $and: [
      { $or: [{ start_date: null }, { start_date: { $lte: now } }] },
      { $or: [{ end_date: null }, { end_date: { $gte: now } }] },
    ],
  };

  if (query.position) {
    buildQuery.position = getPositionQueryValue(query.position);
  }

  const banners = await BannerModel.find(buildQuery).sort({ position: 1, display_order: 1, created_at: -1 });
  return groupBannersByPosition(banners);
};

/** Get all Banners for admin */
const getAllBannersForAdmin = async (query: any) => {
  const buildQuery: Record<string, unknown> = {};

  if (query.position) {
    buildQuery.position = getPositionQueryValue(query.position);
  }

  if (query.is_active !== undefined) {
    buildQuery.is_active = query.is_active === "true" || query.is_active === true;
  }

  const banners = await BannerModel.find(buildQuery).sort({ position: 1, display_order: 1, created_at: -1 });
  return banners.map((banner) => serializeBanner(banner));
};

/** Update Banner */
const updateBanner = async (id: string, payload: BannerPayload) => {
  const banner = await BannerModel.findById(id);
  if (!banner) {
    throw new AppError(404, "Banner not found");
  }

  const startDate = toDate(payload.start_date);
  const endDate = toDate(payload.end_date);
  const nextStartDate = startDate || banner.start_date;
  const nextEndDate = payload.end_date === undefined ? banner.end_date : endDate || null;
  const isActive = toBoolean(payload.is_active);
  const displayOrder = toNumber(payload.display_order);
  const removeDesktopImage = toBoolean(payload.remove_image_desktop);
  ensureValidDateRange(nextStartDate, nextEndDate);

  if (payload.title !== undefined) banner.title = payload.title;
  if (payload.link !== undefined) banner.link = payload.link || undefined;
  if (payload.position !== undefined) banner.position = normalizePosition(payload.position) as BannerPosition;
  if (displayOrder !== undefined) banner.display_order = displayOrder;
  if (isActive !== undefined) banner.is_active = isActive;
  if (payload.start_date !== undefined && startDate) banner.start_date = startDate;
  if (payload.end_date !== undefined) banner.end_date = endDate || undefined;

  if (payload.image !== undefined && payload.image !== banner.image) {
    const oldImage = banner.image;
    banner.image = payload.image;
    await cleanupImage(oldImage);
  }

  if (removeDesktopImage) {
    const oldDesktopImage = banner.image_desktop;
    banner.image_desktop = undefined;
    await cleanupImage(oldDesktopImage);
  } else if (payload.image_desktop !== undefined && payload.image_desktop !== banner.image_desktop) {
    const oldDesktopImage = banner.image_desktop;
    banner.image_desktop = payload.image_desktop || undefined;
    await cleanupImage(oldDesktopImage);
  }

  const updatedBanner = await banner.save();
  return serializeBanner(updatedBanner);
};

/** Delete Banner */
const deleteBanner = async (id: string) => {
  const banner = await BannerModel.findById(id);
  if (!banner) {
    throw new AppError(404, "Banner not found");
  }

  await BannerModel.findByIdAndDelete(id);
  await Promise.all([cleanupImage(banner.image), cleanupImage(banner.image_desktop)]);

  return { message: "Banner deleted successfully" };
};

/** Toggle Banner active status */
const toggleActiveStatus = async (id: string) => {
  const banner = await BannerModel.findById(id);
  if (!banner) {
    throw new AppError(404, "Banner not found");
  }

  banner.is_active = !banner.is_active;
  const updatedBanner = await banner.save();
  return serializeBanner(updatedBanner);
};

export const bannerServices = {
  createBanner,
  getBannerById,
  getAllBanner,
  getAllBannersForAdmin,
  updateBanner,
  deleteBanner,
  toggleActiveStatus,
};
