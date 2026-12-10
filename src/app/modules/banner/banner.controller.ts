import { bannerServices } from "./banner.service";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { uploadImageToR2 } from "../../utils/r2Storage";

const getFilesByField = (files: unknown, fieldName: string): Express.Multer.File[] => {
  if (!files || Array.isArray(files)) return [];
  const filesByField = files as Record<string, Express.Multer.File[] | undefined>;
  return filesByField[fieldName] || [];
};

/** Create a new Banner */
const createBanner = catchAsync(async (req, res) => {
  const imageFiles = getFilesByField(req.files, "image");
  const desktopImageFiles = getFilesByField(req.files, "image_desktop");

  if (imageFiles[0]) {
    req.body.image = await uploadImageToR2(imageFiles[0], "banners");
  }

  if (desktopImageFiles[0]) {
    req.body.image_desktop = await uploadImageToR2(desktopImageFiles[0], "banners");
  }

  const result = await bannerServices.createBanner(req.body);
  sendResponse(res, { message: "New Banner created successfully", data: result });
});

/** Get a single Banner by ID */
const getSingleBanner = catchAsync(async (req, res) => {
  const result = await bannerServices.getBannerById(req.params.id as string);
  sendResponse(res, { message: "Banner retrieved successfully", data: result });
});

/** Get all Banners */
const getAllBanner = catchAsync(async (req, res) => {
  const result = await bannerServices.getAllBanner(req.query);
  sendResponse(res, { message: "Banners retrieved successfully", data: result });
});

/** Get all Banners for admin */
const getAllBannersForAdmin = catchAsync(async (req, res) => {
  const result = await bannerServices.getAllBannersForAdmin(req.query);
  sendResponse(res, { message: "All banners retrieved successfully", data: result });
});

/** Update Banner */
const updateBanner = catchAsync(async (req, res) => {
  const imageFiles = getFilesByField(req.files, "image");
  const desktopImageFiles = getFilesByField(req.files, "image_desktop");

  if (imageFiles[0]) {
    req.body.image = await uploadImageToR2(imageFiles[0], "banners");
  }

  if (desktopImageFiles[0]) {
    req.body.image_desktop = await uploadImageToR2(desktopImageFiles[0], "banners");
  }

  const result = await bannerServices.updateBanner(req.params.id as string, req.body);
  sendResponse(res, { message: "Banner updated successfully", data: result });
});

/** Delete Banner */
const deleteBanner = catchAsync(async (req, res) => {
  const result = await bannerServices.deleteBanner(req.params.id as string);
  sendResponse(res, { message: "Banner deleted successfully", data: result });
});

/** Toggle Banner active status */
const toggleActiveStatus = catchAsync(async (req, res) => {
  const result = await bannerServices.toggleActiveStatus(req.params.id as string);
  sendResponse(res, { message: "Banner status updated successfully", data: result });
});

export const bannerControllers = {
  createBanner,
  getSingleBanner,
  getAllBanner,
  getAllBannersForAdmin,
  updateBanner,
  deleteBanner,
  toggleActiveStatus,
};
